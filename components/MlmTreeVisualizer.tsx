'use client';

import React, { useMemo, useState } from 'react';
import { Download, RotateCcw, Search } from 'lucide-react';
import { TablePagination } from '@/components/ui/TablePagination';
import { queryNetworkTableNodes } from '@/lib/account-table-query';
import { formatMoney } from '@/lib/commission-engine';
import {
  buildMemberUplineChain,
  extractUsersFromTree,
} from '@/lib/referral-upline';
import type { CurrencyCode, MlmTreeNode, User } from '@/lib/types';

interface MlmTreeVisualizerProps {
  tree: MlmTreeNode | null;
  currency: CurrencyCode;
  title?: string;
  allUsers?: User[];
}

function flattenTree(node: MlmTreeNode | null): MlmTreeNode[] {
  if (!node) return [];
  const rows: MlmTreeNode[] = [];
  const walk = (n: MlmTreeNode) => {
    rows.push(n);
    n.children.forEach(walk);
  };
  walk(node);
  return rows;
}

export function MlmTreeVisualizer({
  tree,
  currency,
  title,
  allUsers,
}: MlmTreeVisualizerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [affiliateFilter, setAffiliateFilter] = useState<string>('all');
  const [tablePage, setTablePage] = useState(1);
  const [tablePageSize, setTablePageSize] = useState(10);

  const flatNodes = useMemo(() => flattenTree(tree), [tree]);

  const userPool = useMemo(
    () => (allUsers && allUsers.length > 0 ? allUsers : extractUsersFromTree(tree)),
    [allUsers, tree]
  );

  const directUplineByUserId = useMemo(() => {
    const map = new Map<string, User | null>();
    for (const node of flatNodes) {
      const chain = buildMemberUplineChain(node.user.id, userPool, 1);
      map.set(node.user.id, chain[0]?.user ?? null);
    }
    return map;
  }, [flatNodes, userPool]);

  const filteredFlat = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return flatNodes.filter((n) => {
      if (levelFilter !== 'all' && n.level !== Number(levelFilter)) return false;
      if (affiliateFilter !== 'all' && n.user.affiliateStatus !== affiliateFilter) return false;
      if (!q) return true;
      const upline = directUplineByUserId.get(n.user.id);
      const matchesUpline = Boolean(
        upline &&
          (upline.name.toLowerCase().includes(q) ||
            upline.email.toLowerCase().includes(q) ||
            upline.referralCode.toLowerCase().includes(q))
      );
      return (
        n.user.name.toLowerCase().includes(q) ||
        n.user.email.toLowerCase().includes(q) ||
        n.user.referralCode.toLowerCase().includes(q) ||
        matchesUpline
      );
    });
  }, [flatNodes, searchQuery, levelFilter, affiliateFilter, directUplineByUserId]);

  const tablePageResult = useMemo(() => {
    return queryNetworkTableNodes(filteredFlat, {
      search: '',
      level: 'all',
      affiliateStatus: 'all',
      page: tablePage,
      pageSize: tablePageSize,
    });
  }, [filteredFlat, tablePage, tablePageSize]);

  const handleExportCsv = () => {
    const header = [
      'Tier',
      'Name',
      'Email',
      'Upline Name',
      'Upline Email',
      'Referral Code',
      'Affiliate Status',
      'Direct Referrals',
      'Total Downline',
      'Personal Sales (MAD)',
      'Team Sales (MAD)',
      'Joined',
    ];
    const lines = filteredFlat.map((n) => {
      const upline = directUplineByUserId.get(n.user.id);
      return [
        n.level === 0 ? 'Root' : `Tier ${n.level}`,
        `"${n.user.name}"`,
        n.user.email,
        upline ? `"${upline.name}"` : '',
        upline ? upline.email : '',
        n.user.referralCode,
        n.user.affiliateStatus,
        String(n.directCount),
        String(n.totalDownlineCount),
        n.personalSales.toFixed(2),
        n.teamSales.toFixed(2),
        n.user.createdAt.slice(0, 10),
      ];
    });
    const csv = [header.join(','), ...lines.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ecoblueher-referral-program.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!tree) {
    return (
      <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-8 text-center text-sm text-slate-500">
        No referral program members found for this account yet.
      </div>
    );
  }

  const maxLevelInTree = Math.max(0, ...flatNodes.map((n) => n.level));

  return (
    <div
      data-testid="referral-network-table"
      className="border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 overflow-hidden"
    >
      {/* Toolbar */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          {title && (
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          )}
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {tree.totalDownlineCount} members in downline · Team volume{' '}
            {formatMoney(tree.teamSales, currency)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setTablePage(1);
              }}
              placeholder="Search member, upline, or code..."
              aria-label="Search network member or upline"
              className="pl-9 pr-3 py-1.5 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-60"
            />
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto">
          <span className="text-xs text-slate-500 mr-1 whitespace-nowrap">Filter tier:</span>
          <button
            type="button"
            onClick={() => {
              setLevelFilter('all');
              setTablePage(1);
            }}
            className={`px-2.5 py-1 text-xs rounded cursor-pointer whitespace-nowrap ${
              levelFilter === 'all'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            All ({flatNodes.length})
          </button>
          {Array.from({ length: maxLevelInTree + 1 }, (_, lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => {
                setLevelFilter(String(lvl));
                setTablePage(1);
              }}
              className={`px-2.5 py-1 text-xs rounded cursor-pointer whitespace-nowrap ${
                levelFilter === String(lvl)
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {lvl === 0 ? 'Root' : `Tier ${lvl}`}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={affiliateFilter}
            onChange={(e) => {
              setAffiliateFilter(e.target.value);
              setTablePage(1);
            }}
            aria-label="Filter by affiliate status"
            data-testid="network-affiliate-filter"
            className="px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="all">All Affiliate Statuses</option>
            <option value="approved">Approved</option>
            <option value="pending">Pending</option>
            <option value="suspended">Suspended</option>
            <option value="none">None</option>
          </select>

          {(searchQuery.trim() !== '' || levelFilter !== 'all' || affiliateFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setLevelFilter('all');
                setAffiliateFilter('all');
                setTablePage(1);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700 rounded-md cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-3 px-4 font-medium">Member</th>
              <th className="py-3 px-4 font-medium">Tier</th>
              <th className="py-3 px-4 font-medium">Upline</th>
              <th className="py-3 px-4 font-medium">Referral Code</th>
              <th className="py-3 px-4 font-medium">Affiliate</th>
              <th className="py-3 px-4 font-medium text-right">Downline</th>
              <th className="py-3 px-4 font-medium text-right">Personal Sales</th>
              <th className="py-3 px-4 font-medium text-right">Team Sales</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {tablePageResult.items.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                  No referral program members match your current filters.
                </td>
              </tr>
            ) : (
              tablePageResult.items.map((n) => {
                const directSponsor = directUplineByUserId.get(n.user.id) ?? null;

                return (
                  <tr
                    key={n.user.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {n.user.name}
                      </p>
                      <p className="text-xs text-slate-500">{n.user.email}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {n.level === 0 ? 'Root' : `Tier ${n.level}`}
                    </td>
                    <td className="py-3 px-4">
                      {directSponsor ? (
                        <>
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {directSponsor.name}
                          </p>
                          <p className="text-xs text-slate-500">{directSponsor.email}</p>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {n.user.referralCode}
                    </td>
                    <td className="py-3 px-4 text-xs capitalize text-slate-600 dark:text-slate-300">
                      {n.user.affiliateStatus}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {n.directCount} direct · {n.totalDownlineCount} total
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatMoney(n.personalSales, currency)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-teal-800 dark:text-teal-400 whitespace-nowrap">
                      {formatMoney(n.teamSales, currency)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <TablePagination
        meta={tablePageResult}
        onPageChange={setTablePage}
        onPageSizeChange={(size) => {
          setTablePageSize(size);
          setTablePage(1);
        }}
        testId="network-table-pagination"
      />
    </div>
  );
}
