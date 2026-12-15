'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUpRight,
  Ban,
  Banknote,
  ChevronLeft,
  ChevronRight,
  Coins,
  GitBranch,
  Link2,
  Lock,
  MapPin,
  Pencil,
  RotateCcw,
  Search,
  ShoppingBag,
  Trash2,
  User as UserIcon,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { PayoutPreferenceCard } from '@/components/account/PayoutPreferenceCard';
import {
  canDeleteCustomer,
  canSuspendCustomer,
  type CustomerDossier,
} from '@/lib/admin-customer';
import { formatAffiliateCommissionLabel, formatMoney } from '@/lib/commission-engine';
import type {
  CustomerProfileTab,
  CustomerTabQueryResponse,
  MlmSubView,
  PaginatedResult,
  TableQueryParams,
} from '@/lib/customer-table-query';
import {
  formatPayoutMethodLabel,
  formatPayoutPreferenceSummary,
  formatPayoutStatusLabel,
  getPayoutStatusTone,
  isDeclinedPayoutStatus,
  isPendingPayoutStatus,
} from '@/lib/payout-preferences';
import { useApp } from '@/lib/store';

interface AdminCustomerDetailViewProps {
  customerId: string;
  initialTab: CustomerProfileTab;
  initialParams: TableQueryParams;
  initialSsrDossier: CustomerDossier | null;
  initialSsrQuery: CustomerTabQueryResponse | null;
}

function TablePaginationBar({
  meta,
  loading,
  onPageChange,
  onPageSizeChange,
}: {
  meta: PaginatedResult<unknown>;
  loading: boolean;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
}) {
  return (
    <div
      data-testid="table-pagination-bar"
      className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 flex flex-wrap items-center justify-between gap-3 text-xs"
    >
      <div className="flex items-center gap-3 text-slate-600 dark:text-slate-400">
        <span className="font-mono tabular-nums">
          {meta.totalItems === 0
            ? 'Showing 0 results'
            : `Showing ${meta.startIndex}–${meta.endIndex} of ${meta.totalItems}`}
        </span>
        {loading && <span className="text-teal-800 dark:text-teal-400">Updating...</span>}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-1.5 text-slate-500">
          <span>Rows</span>
          <select
            aria-label="Rows per page"
            value={meta.pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="px-2 py-1 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
          >
            <option value={2}>2</option>
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={25}>25</option>
          </select>
        </label>

        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            disabled={meta.page <= 1 || loading}
            onClick={() => onPageChange(meta.page - 1)}
            aria-label="Previous page"
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Prev
          </button>
          <span
            data-testid="pagination-page-indicator"
            className="px-2 font-mono tabular-nums text-slate-700 dark:text-slate-300"
          >
            Page {meta.page} / {meta.totalPages}
          </span>
          <button
            type="button"
            disabled={meta.page >= meta.totalPages || loading}
            onClick={() => onPageChange(meta.page + 1)}
            aria-label="Next page"
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            Next
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminCustomerDetailView({
  customerId,
  initialTab,
  initialParams,
  initialSsrDossier,
  initialSsrQuery,
}: AdminCustomerDetailViewProps) {
  const router = useRouter();
  const {
    hydrated,
    state,
    currentUser,
    currency,
    toggleCustomerStatus,
    deleteCustomer,
    updatePayoutStatus,
  } = useApp();

  // Active tab & server-side query parameters
  const [activeTab, setActiveTab] = useState<CustomerProfileTab>(initialTab);
  const [page, setPage] = useState<number>(initialParams.page ?? 1);
  const [pageSize, setPageSize] = useState<number>(initialParams.pageSize ?? 5);
  const [search, setSearch] = useState<string>(initialParams.search ?? '');
  const [statusFilter, setStatusFilter] = useState<string>(initialParams.status ?? 'all');
  const [paymentMethod, setPaymentMethod] = useState<string>(initialParams.paymentMethod ?? 'all');
  const [rateType, setRateType] = useState<string>(initialParams.rateType ?? 'all');
  const [levelFilter, setLevelFilter] = useState<string>(initialParams.level ?? 'all');
  const [txType, setTxType] = useState<string>(initialParams.txType ?? 'all');
  const [payoutSource, setPayoutSource] = useState<string>(initialParams.payoutSource ?? 'all');
  const [mlmSubView, setMlmSubView] = useState<MlmSubView>(initialParams.mlmSubView ?? 'downline');

  const [dossier, setDossier] = useState<CustomerDossier | null>(initialSsrDossier);
  const [queryData, setQueryData] = useState<CustomerTabQueryResponse | null>(initialSsrQuery);
  const [isLoadingTable, setIsLoadingTable] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Keep latest localStorage-backed state in a ref so our server-query effect triggers only on meaningful changes
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Lightweight state version fingerprint so mutations (e.g. suspend, payout status, preferred payout method) trigger a fresh server query
  const targetUserRecord = state.users.find((u) => u.id === customerId);
  const payoutStatusDigest = state.payoutRequests
    .filter((p) => p.userId === customerId)
    .map((p) => `${p.id}=${p.status}`)
    .join(',');
  const payoutPrefDigest = targetUserRecord?.payoutPreference
    ? `${targetUserRecord.payoutPreference.method}:${targetUserRecord.payoutPreference.updatedAt ?? ''}:${targetUserRecord.payoutPreference.paypalEmail ?? ''}:${targetUserRecord.payoutPreference.ibanOrRib ?? ''}:${targetUserRecord.payoutPreference.customDetails ?? ''}`
    : '';
  const stateFingerprint = `${state.users.length}:${state.orders.length}:${state.commissions.length}:${state.walletTransactions.length}:${state.payoutRequests.length}:${
    targetUserRecord?.status ?? ''
  }:${targetUserRecord?.walletBalance ?? ''}:${payoutStatusDigest}:${payoutPrefDigest}`;

  // Sync URL query params for bookmarkable SSR refreshes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams();
    if (activeTab !== 'overview') sp.set('tab', activeTab);
    if (page > 1) sp.set('page', String(page));
    if (pageSize !== 5) sp.set('pageSize', String(pageSize));
    if (search.trim()) sp.set('search', search.trim());
    if (statusFilter !== 'all') sp.set('status', statusFilter);
    if (paymentMethod !== 'all') sp.set('paymentMethod', paymentMethod);
    if (rateType !== 'all') sp.set('rateType', rateType);
    if (levelFilter !== 'all') sp.set('level', levelFilter);
    if (txType !== 'all') sp.set('txType', txType);
    if (payoutSource !== 'all') sp.set('payoutSource', payoutSource);
    if (activeTab === 'mlm' && mlmSubView !== 'downline') sp.set('mlmSubView', mlmSubView);

    const qs = sp.toString();
    const nextUrl = qs
      ? `/admin/customers/${customerId}?${qs}`
      : `/admin/customers/${customerId}`;
    window.history.replaceState(null, '', nextUrl);
  }, [
    customerId,
    activeTab,
    page,
    pageSize,
    search,
    statusFilter,
    paymentMethod,
    rateType,
    levelFilter,
    txType,
    payoutSource,
    mlmSubView,
  ]);

  // Execute server-side filtering & pagination via Next.js API route
  useEffect(() => {
    if (!hydrated) return;
    const controller = new AbortController();
    let active = true;

    const run = async () => {
      setIsLoadingTable(true);
      try {
        const s = stateRef.current;
        const res = await fetch(`/api/admin/customers/${encodeURIComponent(customerId)}/query`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            tab: activeTab,
            query: {
              page,
              pageSize,
              search,
              status: statusFilter,
              paymentMethod,
              rateType,
              level: levelFilter,
              txType,
              payoutSource,
              mlmSubView,
            },
            dataset: {
              users: s.users,
              orders: s.orders,
              commissions: s.commissions,
              affiliateLinks: s.affiliateLinks,
              walletTransactions: s.walletTransactions,
              payoutRequests: s.payoutRequests,
              mlmLevels: s.mlmLevels,
              settings: s.settings,
            },
          }),
        });
        if (!active) return;
        if (res.status === 404) {
          setDossier(null);
          setQueryData(null);
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as {
            dossier: CustomerDossier;
            result: CustomerTabQueryResponse;
          };
          if (!active) return;
          setDossier(data.dossier);
          setQueryData(data.result);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          // Ignore transient abort
        }
      } finally {
        if (active) setIsLoadingTable(false);
      }
    };

    void run();

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    hydrated,
    customerId,
    activeTab,
    page,
    pageSize,
    search,
    statusFilter,
    paymentMethod,
    rateType,
    levelFilter,
    txType,
    payoutSource,
    mlmSubView,
    stateFingerprint,
  ]);

  const handleSelectTab = (nextTab: CustomerProfileTab) => {
    setActiveTab(nextTab);
    setPage(1);
    setSearch('');
    setStatusFilter('all');
    setPaymentMethod('all');
    setRateType('all');
    setLevelFilter('all');
    setTxType('all');
    setPayoutSource('all');
  };

  const resetCurrentFilters = () => {
    setPage(1);
    setSearch('');
    setStatusFilter('all');
    setPaymentMethod('all');
    setRateType('all');
    setLevelFilter('all');
    setTxType('all');
    setPayoutSource('all');
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    statusFilter !== 'all' ||
    paymentMethod !== 'all' ||
    rateType !== 'all' ||
    levelFilter !== 'all' ||
    txType !== 'all' ||
    payoutSource !== 'all';

  if (!dossier || !queryData) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-8 text-center space-y-3">
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
          Customer account not found.
        </p>
        <Link
          href="/admin/customers"
          className="inline-flex px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md"
        >
          Return to Customers
        </Link>
      </div>
    );
  }

  const {
    user,
    orders,
    totalSpent,
    effectiveAffiliateRate,
    effectiveAffiliateCommissionType,
    affiliateSummary,
    mlmSummary,
    combinedCommissionsEarned,
    affiliateLinks,
    affiliateClicks,
    affiliateConversions,
    affiliateRevenue,
    affiliateCommissions,
    upline,
    mlmLevelBreakdown,
    directDownlineCount,
    totalDownlineCount,
    teamSalesVolume,
    walletTransactions,
    payoutRequests,
  } = dossier;

  const deleteCheck = canDeleteCustomer(user, currentUser, state.users);
  const suspendCheck = canSuspendCustomer(user, currentUser, state.users);

  const asideTabs: {
    id: CustomerProfileTab;
    label: string;
    subtitle?: string;
    count?: number;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'overview',
      label: 'Overview & Personal Info',
      icon: UserIcon,
    },
    {
      id: 'orders',
      label: 'Order History',
      count: orders.length,
      icon: ShoppingBag,
    },
    {
      id: 'affiliate',
      label: 'Affiliate Program & Commissions',
      count: affiliateCommissions.length,
      icon: Link2,
    },
    {
      id: 'mlm',
      label: 'Referral Program',
      subtitle: 'Upline, Downline & Commissions',
      count: totalDownlineCount,
      icon: GitBranch,
    },
    {
      id: 'wallet',
      label: 'Wallet Activity Ledger',
      count: walletTransactions.length,
      icon: Wallet,
    },
    {
      id: 'payouts',
      label: 'Payout Requests',
      count: payoutRequests.length,
      icon: Banknote,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Customer Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-2 border-b border-slate-200/80 dark:border-slate-800">
        <div>
          <Link
            href="/admin/customers"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Customers
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl sm:text-3xl font-medium text-slate-900 dark:text-slate-100">
              {user.name}
            </h1>
            <span className="inline-flex items-center gap-1.5 text-xs capitalize text-slate-700 dark:text-slate-200">
              <span
                className={`w-2 h-2 rounded-full ${
                  user.status === 'active' ? 'bg-teal-600' : 'bg-amber-600'
                }`}
              />
              {user.status}
            </span>
            <span className="text-xs font-mono text-slate-500 capitalize">
              · {user.role.replace('_', ' ')} · {user.referralCode}
            </span>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {user.email}
            {user.phone ? ` · ${user.phone}` : ''} · Joined {user.createdAt.slice(0, 10)}
          </p>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href={`/admin/customers/${user.id}/edit`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit Customer
          </Link>

          {user.role === 'customer' && user.status === 'active' && (
            <Link
              href={`/admin/orders/new?clientId=${user.id}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Create Order
            </Link>
          )}

          {suspendCheck.allowed && (
            <button
              type="button"
              onClick={() => toggleCustomerStatus(user.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer"
            >
              {user.status === 'active' ? (
                <>
                  <Ban className="w-3.5 h-3.5" />
                  Suspend
                </>
              ) : (
                <>
                  <UserCheck className="w-3.5 h-3.5" />
                  Reactivate
                </>
              )}
            </button>
          )}

          {deleteCheck.allowed ? (
            confirmingDelete ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const res = deleteCustomer(user.id);
                    if (res.ok) router.push('/admin/customers');
                  }}
                  className="px-3 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-md cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/70 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-md cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )
          ) : (
            <span
              title={deleteCheck.reason ?? 'Protected account'}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-800 rounded-md"
            >
              <Lock className="w-3.5 h-3.5" />
              Protected
            </span>
          )}
        </div>
      </div>

      {/* 2-Column Workspace: Customer Aside Navigation + Focused Tab Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Inner Customer Profile Aside */}
        <aside
          aria-label="Customer sections"
          className="lg:col-span-3 lg:sticky lg:top-24 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
              Customer Workspace
            </p>
          </div>

          <nav className="p-2 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible">
            {asideTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`customer-tab-${tab.id}`}
                  onClick={() => handleSelectTab(tab.id)}
                  className={`flex items-start justify-between gap-2.5 px-3 py-2.5 rounded-md text-left transition-colors cursor-pointer shrink-0 lg:shrink lg:w-full ${
                    isActive
                      ? 'bg-slate-900 text-white dark:bg-teal-800 dark:text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        isActive ? 'text-teal-300 dark:text-white' : 'text-slate-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <span className="block text-xs font-medium leading-snug whitespace-nowrap lg:whitespace-normal">
                        {tab.label}
                      </span>
                      {tab.subtitle && (
                        <span
                          className={`hidden lg:block text-[11px] mt-0.5 leading-tight ${
                            isActive ? 'text-slate-300 dark:text-teal-100' : 'text-slate-500'
                          }`}
                        >
                          {tab.subtitle}
                        </span>
                      )}
                    </div>
                  </div>

                  {tab.count !== undefined && (
                    <span
                      className={`font-mono text-[11px] tabular-nums shrink-0 mt-0.5 ${
                        isActive ? 'text-teal-300 dark:text-teal-100' : 'text-slate-400'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Compact Financial Snapshot inside Aside */}
          <dl className="hidden lg:block px-4 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">Affiliate Comm.</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                {formatMoney(affiliateSummary.totalEarned, currency)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">Referral Comm.</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                {formatMoney(mlmSummary.totalEarned, currency)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
              <dt className="text-slate-500">Wallet Balance</dt>
              <dd className="font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-400">
                {formatMoney(user.walletBalance, currency)}
              </dd>
            </div>
          </dl>
        </aside>

        {/* Right Main Content Area */}
        <div className="lg:col-span-9 min-w-0 space-y-6">
          {/* TAB 1: OVERVIEW & PERSONAL INFO */}
          {activeTab === 'overview' && (
            <>
              {/* 4 Financial & Commission KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div
                  data-testid="kpi-affiliate-commission"
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Total Commission from Affiliate</span>
                    <Link2 className="w-4 h-4 text-teal-800 dark:text-teal-400" />
                  </div>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
                    {formatMoney(affiliateSummary.totalEarned, currency)}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500 font-mono">
                    Approved {formatMoney(affiliateSummary.approvedEarnings, currency)} · Pending{' '}
                    {formatMoney(affiliateSummary.pendingHold, currency)}
                  </p>
                </div>

                <div
                  data-testid="kpi-mlm-commission"
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Total Referral Commission</span>
                    <Coins className="w-4 h-4 text-teal-800 dark:text-teal-400" />
                  </div>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
                    {formatMoney(mlmSummary.totalEarned, currency)}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500 font-mono">
                    Approved {formatMoney(mlmSummary.approvedEarnings, currency)} · Pending{' '}
                    {formatMoney(mlmSummary.pendingHold, currency)}
                  </p>
                </div>

                <div
                  data-testid="kpi-wallet-balance"
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Wallet Balance</span>
                    <Wallet className="w-4 h-4 text-teal-800 dark:text-teal-400" />
                  </div>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-teal-800 dark:text-teal-400">
                    {formatMoney(user.walletBalance, currency)}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500 font-mono">
                    Combined Earned: {formatMoney(combinedCommissionsEarned, currency)}
                  </p>
                </div>

                <div
                  data-testid="kpi-total-spent"
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Order History & Spend</span>
                    <ShoppingBag className="w-4 h-4 text-slate-500" />
                  </div>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
                    {formatMoney(totalSpent, currency)}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500 font-mono">
                    {orders.length} order{orders.length === 1 ? '' : 's'} placed
                  </p>
                </div>
              </div>

              {/* Personal Information + Saved Addresses */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <section className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Personal Information
                  </h2>
                  <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500">Full Name</dt>
                      <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">
                        {user.name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Email Address</dt>
                      <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">
                        {user.email}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Phone Number</dt>
                      <dd className="mt-0.5 font-mono text-slate-800 dark:text-slate-200">
                        {user.phone || 'Not provided'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Referral Code</dt>
                      <dd className="mt-0.5 font-mono text-slate-800 dark:text-slate-200">
                        {user.referralCode}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Account Role</dt>
                      <dd className="mt-0.5 capitalize text-slate-800 dark:text-slate-200">
                        {user.role.replace('_', ' ')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Account Status</dt>
                      <dd className="mt-0.5 capitalize text-slate-800 dark:text-slate-200">
                        {user.status}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Direct Sponsor</dt>
                      <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                        {upline[0] ? (
                          <Link
                            href={`/admin/customers/${upline[0].user.id}`}
                            className="text-teal-800 dark:text-teal-400 hover:underline font-medium"
                          >
                            {upline[0].user.name}
                          </Link>
                        ) : (
                          'Root Account'
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Joined Date</dt>
                      <dd className="mt-0.5 font-mono text-slate-800 dark:text-slate-200">
                        {user.createdAt.slice(0, 10)}
                      </dd>
                    </div>
                    <div className="sm:col-span-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <dt className="text-xs text-slate-500">Preferred Payout Method</dt>
                      <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                        {(() => {
                          const prefSummary = formatPayoutPreferenceSummary(user.payoutPreference);
                          return (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs">
                                <span className="font-medium text-slate-900 dark:text-white">
                                  {prefSummary.methodLabel}
                                </span>
                                {prefSummary.configured && (
                                  <span className="font-mono text-slate-500">
                                    {' '}
                                    · {prefSummary.destinationSummary}
                                  </span>
                                )}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleSelectTab('payouts')}
                                className="text-xs font-medium text-teal-800 dark:text-teal-400 hover:underline cursor-pointer"
                              >
                                Manage Payouts
                              </button>
                            </div>
                          );
                        })()}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Saved Shipping Addresses
                    </h2>
                    <MapPin className="w-4 h-4 text-slate-400" />
                  </div>
                  {user.addresses.length === 0 ? (
                    <p className="mt-4 text-sm text-slate-500">
                      No saved shipping addresses on file for this customer.
                    </p>
                  ) : (
                    <ul className="mt-4 space-y-3">
                      {user.addresses.map((addr) => (
                        <li
                          key={addr.id}
                          className="p-3.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs space-y-0.5"
                        >
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {addr.label} · {addr.fullName}
                          </p>
                          <p className="text-slate-600 dark:text-slate-300">{addr.line1}</p>
                          {addr.line2 && (
                            <p className="text-slate-600 dark:text-slate-300">{addr.line2}</p>
                          )}
                          <p className="text-slate-600 dark:text-slate-300">
                            {addr.city}, {addr.postalCode} {addr.country}
                          </p>
                          <p className="font-mono text-slate-500 pt-0.5">{addr.phone}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </>
          )}

          {/* TAB 2: ORDER HISTORY (Server-Paginated & Filtered) */}
          {activeTab === 'orders' && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Order History ({orders.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Server-filtered & paginated orders placed by or assigned to {user.name}.
                  </p>
                </div>
                {user.role === 'customer' && user.status === 'active' && (
                  <Link
                    href={`/admin/orders/new?clientId=${user.id}`}
                    className="text-xs font-medium text-teal-800 dark:text-teal-400 hover:underline"
                  >
                    + Assign New Order
                  </Link>
                )}
              </div>

              {/* Filters */}
              <div className="px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search order # or item..."
                    aria-label="Search customer orders"
                    className="pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md w-56"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter orders by status"
                  className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
                >
                  <option value="all">All Statuses</option>
                  <option value="processing">Processing</option>
                  <option value="pending_payment">Pending Payment</option>
                  <option value="awaiting_wire">Awaiting Wire</option>
                  <option value="on_hold">On Hold</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="refunded">Refunded</option>
                </select>

                <select
                  value={paymentMethod}
                  onChange={(e) => {
                    setPaymentMethod(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter orders by payment method"
                  className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
                >
                  <option value="all">All Payment Methods</option>
                  <option value="wallet">Wallet Balance</option>
                  <option value="youcan_pay">YouCan Pay</option>
                  <option value="cod">Cash on Delivery</option>
                  <option value="wire">Bank Wire</option>
                  <option value="paypal">PayPal</option>
                </select>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetCurrentFilters}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-5 font-medium">Order</th>
                      <th className="py-3 px-4 font-medium">Items</th>
                      <th className="py-3 px-4 font-medium">Payment</th>
                      <th className="py-3 px-4 font-medium">Attribution</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-5 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {queryData.orders.items.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 px-5 text-center text-xs text-slate-500">
                          No orders match your selected filters.
                        </td>
                      </tr>
                    ) : (
                      queryData.orders.items.map((ord) => (
                        <tr key={ord.id}>
                          <td className="py-3 px-5 whitespace-nowrap">
                            <p className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                              {ord.number}
                            </p>
                            <p className="font-mono text-xs text-slate-500">
                              {ord.createdAt.slice(0, 10)}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                            {ord.items.map((it) => `${it.title} ×${it.quantity}`).join(', ')}
                          </td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">
                            <span className="uppercase font-mono text-slate-800 dark:text-slate-200">
                              {ord.paymentMethod.replace('_', ' ')}
                            </span>
                            <span className="block text-slate-500 capitalize">
                              {ord.paymentStatus.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {ord.affiliateCode ?? 'Direct'}
                            {ord.sponsorChainSnapshot.length > 0 &&
                              ` · Referral ${ord.sponsorChainSnapshot.length}T`}
                          </td>
                          <td className="py-3 px-4 text-xs capitalize text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            {ord.status.replace('_', ' ')}
                          </td>
                          <td className="py-3 px-5 font-mono tabular-nums text-right font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {formatMoney(ord.total, currency)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <TablePaginationBar
                meta={queryData.orders}
                loading={isLoadingTable}
                onPageChange={setPage}
                onPageSizeChange={(n) => {
                  setPageSize(n);
                  setPage(1);
                }}
              />
            </section>
          )}

          {/* TAB 3: AFFILIATE PROGRAM & COMMISSIONS */}
          {activeTab === 'affiliate' && (
            <div className="space-y-6">
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Affiliate Program & Commissions
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Affiliate tier status, tracking link metrics, and paginated commission ledger.
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Total Affiliate Commission</p>
                    <p className="font-mono tabular-nums text-lg font-semibold text-teal-800 dark:text-teal-400">
                      {formatMoney(affiliateSummary.totalEarned, currency)}
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-slate-800 text-xs">
                  <div className="p-4">
                    <dt className="text-slate-500">Affiliate Status</dt>
                    <dd className="mt-1 font-semibold capitalize text-slate-900 dark:text-white">
                      {user.affiliateStatus}
                    </dd>
                  </div>
                  <div className="p-4">
                    <dt className="text-slate-500">Commission Rate</dt>
                    <dd className="mt-1 font-mono font-semibold text-slate-900 dark:text-white">
                      {formatAffiliateCommissionLabel(
                        effectiveAffiliateRate,
                        effectiveAffiliateCommissionType,
                        currency
                      )}
                      {user.affiliateCommissionOverride != null ? ' (Override)' : ''}
                    </dd>
                  </div>
                  <div className="p-4">
                    <dt className="text-slate-500">Link Clicks</dt>
                    <dd className="mt-1 font-mono font-semibold text-slate-900 dark:text-white">
                      {affiliateClicks}
                    </dd>
                  </div>
                  <div className="p-4">
                    <dt className="text-slate-500">Conversions</dt>
                    <dd className="mt-1 font-mono font-semibold text-slate-900 dark:text-white">
                      {affiliateConversions}
                    </dd>
                  </div>
                  <div className="p-4">
                    <dt className="text-slate-500">Attributed Sales</dt>
                    <dd className="mt-1 font-mono font-semibold text-slate-900 dark:text-white">
                      {formatMoney(affiliateRevenue, currency)}
                    </dd>
                  </div>
                  <div className="p-4">
                    <dt className="text-slate-500">Paid Out</dt>
                    <dd className="mt-1 font-mono font-semibold text-slate-900 dark:text-white">
                      {formatMoney(affiliateSummary.paidPayouts, currency)}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Tracking Links */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                  Tracking Links ({affiliateLinks.length})
                </h3>
                {affiliateLinks.length === 0 ? (
                  <p className="text-xs text-slate-500">No affiliate tracking links created yet.</p>
                ) : (
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {affiliateLinks.map((link) => (
                      <li
                        key={link.id}
                        className="p-3.5 rounded-md border border-slate-200 dark:border-slate-800 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-900 dark:text-white truncate">
                            {link.targetLabel}
                          </span>
                          <span className="font-mono text-teal-800 dark:text-teal-400 shrink-0">
                            {link.shortCode}
                          </span>
                        </div>
                        <p className="text-slate-500 font-mono">
                          {link.clicks} clicks · {link.conversions} sales ·{' '}
                          {formatMoney(link.commissionEarned, currency)} earned
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Paginated Affiliate Commission Ledger */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Affiliate Commission Ledger ({affiliateCommissions.length})
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={search}
                        onChange={(e) => {
                          setSearch(e.target.value);
                          setPage(1);
                        }}
                        placeholder="Search order #..."
                        aria-label="Search affiliate commissions"
                        className="pl-8 pr-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md w-44"
                      />
                    </div>
                    <select
                      value={statusFilter}
                      onChange={(e) => {
                        setStatusFilter(e.target.value);
                        setPage(1);
                      }}
                      aria-label="Filter affiliate commissions by status"
                      className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
                    >
                      <option value="all">All Statuses</option>
                      <option value="pending">Pending</option>
                      <option value="approved">Approved</option>
                      <option value="paid">Paid</option>
                      <option value="reversed">Reversed</option>
                    </select>
                    <select
                      value={rateType}
                      onChange={(e) => {
                        setRateType(e.target.value);
                        setPage(1);
                      }}
                      aria-label="Filter affiliate commissions by type"
                      className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
                    >
                      <option value="all">All Types</option>
                      <option value="percentage">Percentage</option>
                      <option value="fixed">Fixed Amount</option>
                    </select>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetCurrentFilters}
                        className="inline-flex items-center gap-1 px-2 py-1.5 text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-3 px-5 font-medium">Order</th>
                        <th className="py-3 px-4 font-medium">Date</th>
                        <th className="py-3 px-4 font-medium">Rate</th>
                        <th className="py-3 px-4 font-medium text-right">Base Amount</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-5 font-medium text-right">Commission</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {queryData.affiliateCommissions.items.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 px-5 text-center text-slate-500">
                            No affiliate commissions match your current filters.
                          </td>
                        </tr>
                      ) : (
                        queryData.affiliateCommissions.items.map((c) => (
                          <tr key={c.id}>
                            <td className="py-3 px-5 font-mono font-semibold text-slate-900 dark:text-white">
                              {c.orderNumber}
                            </td>
                            <td className="py-3 px-4 font-mono text-slate-500">
                              {c.createdAt.slice(0, 10)}
                            </td>
                            <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                              {c.type === 'percentage'
                                ? `${c.rateOrAmount}%`
                                : `${c.rateOrAmount} MAD`}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-600 dark:text-slate-300">
                              {formatMoney(c.baseAmount, currency)}
                            </td>
                            <td className="py-3 px-4 capitalize text-slate-700 dark:text-slate-200">
                              {c.status}
                            </td>
                            <td className="py-3 px-5 font-mono tabular-nums text-right font-semibold text-teal-800 dark:text-teal-400">
                              {formatMoney(c.amount, currency)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <TablePaginationBar
                  meta={queryData.affiliateCommissions}
                  loading={isLoadingTable}
                  onPageChange={setPage}
                  onPageSizeChange={(n) => {
                    setPageSize(n);
                    setPage(1);
                  }}
                />
              </section>
            </div>
          )}

          {/* TAB 4: REFERRAL NETWORK — SPONSOR UPLINE, DOWNLINE & COMMISSIONS */}
          {activeTab === 'mlm' && (
            <div className="space-y-6">
              {/* Referral Summary Header + Sponsor Upline & Tier Breakdown */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Referral Program — Sponsor Upline, Downline & Commissions
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Sponsor hierarchy, downline product-purchase volume, and Referral Tier rewards.
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Total Referral Commission</p>
                    <p className="font-mono tabular-nums text-lg font-semibold text-teal-800 dark:text-teal-400">
                      {formatMoney(mlmSummary.totalEarned, currency)}
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800 text-xs">
                  <div className="p-4">
                    <dt className="text-slate-500">Direct Sponsor (Tier 1)</dt>
                    <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                      {upline[0] ? (
                        <Link
                          href={`/admin/customers/${upline[0].user.id}`}
                          className="text-teal-800 dark:text-teal-400 hover:underline"
                        >
                          {upline[0].user.name}
                        </Link>
                      ) : (
                        'Root Account'
                      )}
                    </dd>
                  </div>
                  <div className="p-4">
                    <dt className="text-slate-500">Direct Downline (Tier 1)</dt>
                    <dd className="mt-1 font-mono font-semibold text-slate-900 dark:text-white">
                      {directDownlineCount} member{directDownlineCount === 1 ? '' : 's'}
                    </dd>
                  </div>
                  <div className="p-4">
                    <dt className="text-slate-500">Total Network</dt>
                    <dd className="mt-1 font-mono font-semibold text-slate-900 dark:text-white">
                      {totalDownlineCount} member{totalDownlineCount === 1 ? '' : 's'}
                    </dd>
                  </div>
                  <div className="p-4">
                    <dt className="text-slate-500">Team Sales Volume</dt>
                    <dd className="mt-1 font-mono font-semibold text-slate-900 dark:text-white">
                      {formatMoney(teamSalesVolume, currency)}
                    </dd>
                  </div>
                </dl>

                {/* Upline Chain & Level Breakdown */}
                <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-slate-200 dark:divide-slate-800">
                  <div className="xl:col-span-5 p-5">
                    <h3 className="text-xs font-semibold text-slate-500 mb-3">
                      Sponsor Upline Chain ({upline.length})
                    </h3>
                    {upline.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Root account — no upline sponsor above this customer.
                      </p>
                    ) : (
                      <ol className="space-y-2">
                        {upline.map((entry) => (
                          <li
                            key={entry.user.id}
                            className="p-3 rounded-md border border-slate-200 dark:border-slate-800"
                          >
                            <p className="text-[11px] font-mono text-teal-800 dark:text-teal-400">
                              Tier {entry.level} Upline
                              {entry.level === 1 ? ' (Direct Sponsor)' : ''}
                            </p>
                            <Link
                              href={`/admin/customers/${entry.user.id}`}
                              className="inline-flex items-center gap-1 text-sm font-medium text-slate-900 dark:text-white hover:text-teal-800 dark:hover:text-teal-400"
                            >
                              {entry.user.name}
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </Link>
                            <p className="text-xs text-slate-500">
                              {entry.user.email} · {entry.user.referralCode}
                            </p>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>

                  <div className="xl:col-span-7 p-5">
                    <h3 className="text-xs font-semibold text-slate-500 mb-3">
                      Downline Performance by Tier
                    </h3>
                    {mlmLevelBreakdown.length === 0 ? (
                      <p className="text-xs text-slate-500">No downline members yet.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="text-slate-500 border-b border-slate-200 dark:border-slate-800">
                            <tr>
                              <th className="py-2 pr-3 font-medium">Tier</th>
                              <th className="py-2 px-3 font-medium text-right">Members</th>
                              <th className="py-2 px-3 font-medium text-right">Sales Volume</th>
                              <th className="py-2 pl-3 font-medium text-right">Referral Earned</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {mlmLevelBreakdown.map((row) => (
                              <tr key={row.level}>
                                <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900 dark:text-white">
                                  Tier {row.level}
                                </td>
                                <td className="py-2.5 px-3 font-mono tabular-nums text-right">
                                  {row.memberCount}
                                </td>
                                <td className="py-2.5 px-3 font-mono tabular-nums text-right">
                                  {formatMoney(row.salesVolume, currency)}
                                </td>
                                <td className="py-2.5 pl-3 font-mono tabular-nums text-right font-semibold text-teal-800 dark:text-teal-400">
                                  {formatMoney(row.commissionsEarned, currency)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Server-Paginated MLM Sub-Tables: Downline Members | MLM Commission Ledger */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
                    <button
                      type="button"
                      data-testid="mlm-subtab-downline"
                      onClick={() => {
                        setMlmSubView('downline');
                        setPage(1);
                        setSearch('');
                        setStatusFilter('all');
                        setLevelFilter('all');
                      }}
                      className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                        mlmSubView === 'downline'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Downline Members ({dossier.downlineMembers.length})
                    </button>
                    <button
                      type="button"
                      data-testid="mlm-subtab-commissions"
                      onClick={() => {
                        setMlmSubView('commissions');
                        setPage(1);
                        setSearch('');
                        setStatusFilter('all');
                        setLevelFilter('all');
                      }}
                      className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                        mlmSubView === 'commissions'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Referral Commission Ledger ({dossier.mlmCommissions.length})
                    </button>
                  </div>

                  {/* Filters for Active Referral Sub-View */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={search}
                        onChange={(e) => {
                          setSearch(e.target.value);
                          setPage(1);
                        }}
                        placeholder={
                          mlmSubView === 'downline'
                            ? 'Search member, code, sponsor...'
                            : 'Search order #...'
                        }
                        aria-label={
                          mlmSubView === 'downline'
                            ? 'Search downline members'
                            : 'Search referral commissions'
                        }
                        className="pl-8 pr-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md w-52"
                      />
                    </div>

                    <select
                      value={levelFilter}
                      onChange={(e) => {
                        setLevelFilter(e.target.value);
                        setPage(1);
                      }}
                      aria-label="Filter by referral tier"
                      className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
                    >
                      <option value="all">All Tiers</option>
                      <option value="1">Tier 1</option>
                      <option value="2">Tier 2</option>
                      <option value="3+">Tier 3+</option>
                    </select>

                    {mlmSubView === 'commissions' && (
                      <select
                        value={statusFilter}
                        onChange={(e) => {
                          setStatusFilter(e.target.value);
                          setPage(1);
                        }}
                        aria-label="Filter referral commissions by status"
                        className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
                      >
                        <option value="all">All Statuses</option>
                        <option value="pending">Pending</option>
                        <option value="approved">Approved</option>
                        <option value="paid">Paid</option>
                        <option value="reversed">Reversed</option>
                      </select>
                    )}

                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetCurrentFilters}
                        className="inline-flex items-center gap-1 px-2 py-1.5 text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {mlmSubView === 'downline' ? (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                          <tr>
                            <th className="py-3 px-5 font-medium">Tier</th>
                            <th className="py-3 px-4 font-medium">Member</th>
                            <th className="py-3 px-4 font-medium">Direct Sponsor</th>
                            <th className="py-3 px-4 font-medium text-right">Personal Sales</th>
                            <th className="py-3 px-5 font-medium text-right">Referral Generated</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {queryData.downlineMembers.items.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-8 px-5 text-center text-slate-500">
                                No downline members match your filters.
                              </td>
                            </tr>
                          ) : (
                            queryData.downlineMembers.items.map((member) => (
                              <tr key={member.user.id}>
                                <td className="py-3 px-5 font-mono font-semibold text-teal-800 dark:text-teal-400 whitespace-nowrap">
                                  Tier {member.level}
                                </td>
                                <td className="py-3 px-4">
                                  <Link
                                    href={`/admin/customers/${member.user.id}`}
                                    className="font-medium text-slate-900 dark:text-white hover:text-teal-800 dark:hover:text-teal-400 hover:underline"
                                  >
                                    {member.user.name}
                                  </Link>
                                  <span className="block text-[11px] text-slate-500">
                                    {member.user.email} · {member.user.referralCode}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                                  {member.sponsorName}
                                </td>
                                <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-900 dark:text-white">
                                  {formatMoney(member.personalSales, currency)}
                                </td>
                                <td className="py-3 px-5 font-mono tabular-nums text-right font-semibold text-teal-800 dark:text-teal-400">
                                  {formatMoney(member.commissionsGenerated, currency)}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    <TablePaginationBar
                      meta={queryData.downlineMembers}
                      loading={isLoadingTable}
                      onPageChange={setPage}
                      onPageSizeChange={(n) => {
                        setPageSize(n);
                        setPage(1);
                      }}
                    />
                  </>
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                          <tr>
                            <th className="py-3 px-5 font-medium">Order</th>
                            <th className="py-3 px-4 font-medium">Date</th>
                            <th className="py-3 px-4 font-medium">Tier & Rate</th>
                            <th className="py-3 px-4 font-medium text-right">Base Amount</th>
                            <th className="py-3 px-4 font-medium">Status</th>
                            <th className="py-3 px-5 font-medium text-right">Commission</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {queryData.mlmCommissions.items.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="py-8 px-5 text-center text-slate-500">
                                No referral commissions match your filters.
                              </td>
                            </tr>
                          ) : (
                            queryData.mlmCommissions.items.map((c) => (
                              <tr key={c.id}>
                                <td className="py-3 px-5 font-mono font-semibold text-slate-900 dark:text-white">
                                  {c.orderNumber}
                                </td>
                                <td className="py-3 px-4 font-mono text-slate-500">
                                  {c.createdAt.slice(0, 10)}
                                </td>
                                <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                                  Tier {c.level} ·{' '}
                                  {c.type === 'percentage'
                                    ? `${c.rateOrAmount}%`
                                    : `${c.rateOrAmount} MAD`}
                                </td>
                                <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-600 dark:text-slate-300">
                                  {formatMoney(c.baseAmount, currency)}
                                </td>
                                <td className="py-3 px-4 capitalize text-slate-700 dark:text-slate-200">
                                  {c.status}
                                </td>
                                <td className="py-3 px-5 font-mono tabular-nums text-right font-semibold text-teal-800 dark:text-teal-400">
                                  {formatMoney(c.amount, currency)}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    <TablePaginationBar
                      meta={queryData.mlmCommissions}
                      loading={isLoadingTable}
                      onPageChange={setPage}
                      onPageSizeChange={(n) => {
                        setPageSize(n);
                        setPage(1);
                      }}
                    />
                  </>
                )}
              </section>
            </div>
          )}

          {/* TAB 5: WALLET ACTIVITY LEDGER */}
          {activeTab === 'wallet' && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Wallet Activity Ledger ({walletTransactions.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Server-paginated credits, debits, commission approvals, reversals, and payouts.
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Current Balance</p>
                  <p className="font-mono tabular-nums text-lg font-semibold text-teal-800 dark:text-teal-400">
                    {formatMoney(user.walletBalance, currency)}
                  </p>
                </div>
              </div>

              <div className="px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search description or reference..."
                    aria-label="Search wallet activity"
                    className="pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md w-60"
                  />
                </div>

                <select
                  value={txType}
                  onChange={(e) => {
                    setTxType(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter wallet by transaction type"
                  className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
                >
                  <option value="all">All Types</option>
                  <option value="credit">Credit</option>
                  <option value="debit">Debit</option>
                  <option value="reversal">Reversal</option>
                  <option value="payout">Payout</option>
                </select>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetCurrentFilters}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-5 font-medium">Description</th>
                      <th className="py-3 px-4 font-medium">Type</th>
                      <th className="py-3 px-4 font-medium">Date</th>
                      <th className="py-3 px-4 font-medium text-right">Amount</th>
                      <th className="py-3 px-5 font-medium text-right">Balance After</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {queryData.walletTransactions.items.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 px-5 text-center text-slate-500">
                          No wallet transactions match your filters.
                        </td>
                      </tr>
                    ) : (
                      queryData.walletTransactions.items.map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-3 px-5 text-slate-700 dark:text-slate-200">
                            {tx.description}
                          </td>
                          <td className="py-3 px-4 capitalize font-mono text-slate-500">
                            {tx.type}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                            {tx.createdAt.slice(0, 10)}
                          </td>
                          <td
                            className={`py-3 px-4 font-mono tabular-nums text-right font-semibold whitespace-nowrap ${
                              tx.amount >= 0
                                ? 'text-teal-800 dark:text-teal-400'
                                : 'text-red-700 dark:text-red-400'
                            }`}
                          >
                            {tx.amount >= 0 ? '+' : ''}
                            {formatMoney(tx.amount, currency)}
                          </td>
                          <td className="py-3 px-5 font-mono tabular-nums text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {formatMoney(tx.balanceAfter, currency)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <TablePaginationBar
                meta={queryData.walletTransactions}
                loading={isLoadingTable}
                onPageChange={setPage}
                onPageSizeChange={(n) => {
                  setPageSize(n);
                  setPage(1);
                }}
              />
            </section>
          )}

          {/* TAB 6: PAYOUT REQUESTS */}
          {activeTab === 'payouts' && (
            <div className="space-y-5">
              {/* Customer Preferred Payout Method Card (PayPal, Wire Transfer, Custom) */}
              <PayoutPreferenceCard
                userId={user.id}
                userName={user.name}
                preference={user.payoutPreference}
                compact
              />

              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Payout Requests ({payoutRequests.length})
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Review, approve, decline, mark paid, or return Affiliate & Referral payout requests to pending.
                    </p>
                  </div>
                  <div className="flex items-center gap-5 text-right text-xs">
                    <div>
                      <p className="text-slate-500">Affiliate Paid</p>
                      <p className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {formatMoney(affiliateSummary.paidPayouts, currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Referral Paid</p>
                      <p className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {formatMoney(mlmSummary.paidPayouts, currency)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 flex flex-wrap items-center gap-2.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder="Search account details or method..."
                      aria-label="Search payout requests"
                      className="pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md w-56"
                    />
                  </div>

                  <select
                    value={payoutSource}
                    onChange={(e) => {
                      setPayoutSource(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Filter payouts by program source"
                    className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
                  >
                    <option value="all">All Programs</option>
                    <option value="affiliate">Affiliate Payouts</option>
                    <option value="mlm">Referral Payouts</option>
                    <option value="cashback">Cashback Payouts</option>
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Filter payouts by status"
                    className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
                  >
                    <option value="all">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="paid">Paid</option>
                    <option value="declined">Declined</option>
                  </select>

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetCurrentFilters}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-3 px-4 font-medium">Program & Date</th>
                        <th className="py-3 px-3 font-medium">Method & Account</th>
                        <th className="py-3 px-3 font-medium">Status</th>
                        <th className="py-3 px-3 font-medium text-right">Amount</th>
                        <th className="py-3 px-4 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {queryData.payoutRequests.items.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 px-4 text-center text-slate-500">
                            No payout requests match your filters.
                          </td>
                        </tr>
                      ) : (
                        queryData.payoutRequests.items.map((p) => {
                          const pending = isPendingPayoutStatus(p.status);
                          const declined = isDeclinedPayoutStatus(p.status);
                          return (
                            <tr key={p.id} data-testid={`payout-row-${p.id}`}>
                              <td className="py-3 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                                <span>
                                  {p.source === 'mlm'
                                    ? 'Referral'
                                    : p.source === 'cashback'
                                      ? 'Cashback'
                                      : 'Affiliate'}
                                </span>
                                <span className="block font-mono text-[11px] font-normal text-slate-400">
                                  {p.createdAt.slice(0, 10)} · {p.id}
                                </span>
                              </td>
                              <td className="py-3 px-3 max-w-[210px]">
                                <span className="font-medium text-slate-800 dark:text-slate-200 block">
                                  {formatPayoutMethodLabel(p.method)}
                                </span>
                                <span
                                  title={p.accountDetails}
                                  className="block font-mono text-[11px] text-slate-500 truncate"
                                >
                                  {p.accountDetails}
                                </span>
                              </td>
                              <td
                                className={`py-3 px-3 font-medium whitespace-nowrap ${getPayoutStatusTone(
                                  p.status
                                )}`}
                              >
                                {formatPayoutStatusLabel(p.status)}
                              </td>
                              <td className="py-3 px-3 font-mono tabular-nums text-right font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                                {formatMoney(p.amount, currency)}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1">
                                  {(pending || declined) && (
                                    <button
                                      type="button"
                                      onClick={() => updatePayoutStatus(p.id, 'approved')}
                                      aria-label={`Approve payout ${p.id}`}
                                      className="px-2 py-1 text-[11px] font-medium text-teal-900 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 border border-teal-200/80 dark:border-teal-800 rounded cursor-pointer whitespace-nowrap"
                                    >
                                      Approve
                                    </button>
                                  )}
                                  {p.status === 'approved' && (
                                    <button
                                      type="button"
                                      onClick={() => updatePayoutStatus(p.id, 'paid')}
                                      aria-label={`Mark payout ${p.id} paid`}
                                      className="px-2 py-1 text-[11px] font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded cursor-pointer whitespace-nowrap"
                                    >
                                      Mark Paid
                                    </button>
                                  )}
                                  {!pending && (
                                    <button
                                      type="button"
                                      onClick={() => updatePayoutStatus(p.id, 'pending')}
                                      aria-label={`Set payout ${p.id} pending`}
                                      className="px-2 py-1 text-[11px] font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-200/80 dark:border-amber-800 rounded cursor-pointer whitespace-nowrap"
                                    >
                                      Pending
                                    </button>
                                  )}
                                  {!declined && p.status !== 'paid' && (
                                    <button
                                      type="button"
                                      onClick={() => updatePayoutStatus(p.id, 'declined')}
                                      aria-label={`Decline payout ${p.id}`}
                                      className="px-2 py-1 text-[11px] font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/50 border border-red-200/80 dark:border-red-900 rounded cursor-pointer whitespace-nowrap"
                                    >
                                      Decline
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <TablePaginationBar
                  meta={queryData.payoutRequests}
                  loading={isLoadingTable}
                  onPageChange={setPage}
                  onPageSizeChange={(n) => {
                    setPageSize(n);
                    setPage(1);
                  }}
                />
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
