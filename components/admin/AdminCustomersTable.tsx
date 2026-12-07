'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Ban,
  ChevronLeft,
  ChevronRight,
  Eye,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { canDeleteCustomer, canSuspendCustomer } from '@/lib/admin-customer';
import { formatMoney } from '@/lib/commission-engine';
import type {
  AdminCustomerListRow,
  AdminCustomersQueryParams,
  PaginatedResult,
} from '@/lib/customer-table-query';
import { useApp } from '@/lib/store';
import type { UserRole } from '@/lib/types';

interface AdminCustomersTableProps {
  initialParams: AdminCustomersQueryParams;
  initialSsrResult: PaginatedResult<AdminCustomerListRow>;
}

export function AdminCustomersTable({
  initialParams,
  initialSsrResult,
}: AdminCustomersTableProps) {
  const { state, hydrated, currentUser, currency, toggleCustomerStatus, deleteCustomer } = useApp();

  const [search, setSearch] = useState(initialParams.search ?? '');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>(
    (initialParams.role as 'all' | UserRole) || 'all'
  );
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>(
    (initialParams.status as 'all' | 'active' | 'suspended') || 'all'
  );
  const [page, setPage] = useState(initialParams.page ?? 1);
  const [pageSize, setPageSize] = useState(initialParams.pageSize ?? 5);

  const [result, setResult] = useState<PaginatedResult<AdminCustomerListRow>>(initialSsrResult);
  const [loading, setLoading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Fingerprint so edits, deletions, suspensions, creations, or new orders trigger a fresh server query
  const usersDigest = state.users
    .map((u) => `${u.id}:${u.name}:${u.role}:${u.status}:${u.affiliateStatus}:${u.walletBalance}`)
    .join('|');
  const stateFingerprint = `${hydrated ? 1 : 0}:${state.users.length}:${state.orders.length}:${usersDigest}`;

  // Sync URL query params cleanly without full page reload
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams();
    if (page > 1) sp.set('page', String(page));
    if (pageSize !== 5) sp.set('pageSize', String(pageSize));
    if (search.trim()) sp.set('search', search.trim());
    if (roleFilter !== 'all') sp.set('role', roleFilter);
    if (statusFilter !== 'all') sp.set('status', statusFilter);

    const qs = sp.toString();
    const nextUrl = qs ? `/admin/customers?${qs}` : '/admin/customers';
    if (window.location.pathname + window.location.search !== nextUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [page, pageSize, search, roleFilter, statusFilter]);

  // Execute server-side filtered & paginated query
  useEffect(() => {
    if (!hydrated) return;
    const controller = new AbortController();
    let active = true;

    async function fetchCustomersPage() {
      setLoading(true);
      try {
        const res = await fetch('/api/admin/customers/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            query: {
              page,
              pageSize,
              search,
              role: roleFilter,
              status: statusFilter,
            },
            dataset: {
              users: stateRef.current.users,
              orders: stateRef.current.orders,
            },
          }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as { result: PaginatedResult<AdminCustomerListRow> };
        if (!active) return;
        setResult(json.result);
        if (json.result.page !== page) {
          setPage(json.result.page);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchCustomersPage();
    return () => {
      active = false;
      controller.abort();
    };
  }, [hydrated, page, pageSize, search, roleFilter, statusFilter, stateFingerprint]);

  const hasActiveFilters =
    search.trim().length > 0 || roleFilter !== 'all' || statusFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setRoleFilter('all');
    setStatusFilter('all');
    setPage(1);
  };

  const pageNumbers: number[] = [];
  for (let p = 1; p <= result.totalPages; p += 1) {
    pageNumbers.push(p);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
            Customers & Roles
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Manage registered buyers, referral sponsor bindings, affiliate statuses, wallet balances, and
            account access.
          </p>
        </div>

        <Link
          href="/admin/customers/new"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Customer
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, email, phone, code..."
            aria-label="Search customers"
            className="pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md w-64"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value as 'all' | UserRole);
            setPage(1);
          }}
          aria-label="Filter by role"
          className="px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
        >
          <option value="all">All Roles</option>
          <option value="customer">Customer</option>
          <option value="support">Support</option>
          <option value="manager">Manager</option>
          <option value="super_admin">Super Admin</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'all' | 'active' | 'suspended');
            setPage(1);
          }}
          aria-label="Filter by status"
          className="px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-5 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Sponsor</th>
                <th className="py-3 px-4 font-medium">Affiliate</th>
                <th className="py-3 px-4 font-medium text-right">Orders</th>
                <th className="py-3 px-4 font-medium text-right">Wallet</th>
                <th className="py-3 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {result.items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-5 text-center text-sm text-slate-500">
                    No customers match your current filters.
                  </td>
                </tr>
              ) : (
                result.items.map(({ user, sponsorName, sponsorId, orderCount }) => {
                  const deleteCheck = canDeleteCustomer(user, currentUser, state.users);
                  const suspendCheck = canSuspendCustomer(user, currentUser, state.users);
                  const confirmingDelete = confirmDeleteId === user.id;

                  return (
                    <tr
                      key={user.id}
                      data-testid={`customer-row-${user.id}`}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                    >
                      <td className="py-3 px-5">
                        <Link
                          href={`/admin/customers/${user.id}`}
                          className="font-medium text-slate-900 dark:text-slate-100 hover:text-teal-800 dark:hover:text-teal-400 hover:underline"
                        >
                          {user.name}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {user.email} · <span className="font-mono">{user.referralCode}</span>
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs capitalize text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {user.role.replace('_', ' ')}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 capitalize">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              user.status === 'active' ? 'bg-teal-600' : 'bg-amber-600'
                            }`}
                          />
                          <span
                            className={
                              user.status === 'active'
                                ? 'text-slate-700 dark:text-slate-200'
                                : 'text-amber-700 dark:text-amber-400 font-medium'
                            }
                          >
                            {user.status}
                          </span>
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {sponsorId && sponsorName ? (
                          <Link
                            href={`/admin/customers/${sponsorId}`}
                            className="hover:text-teal-800 dark:hover:text-teal-400 hover:underline"
                          >
                            {sponsorName}
                          </Link>
                        ) : (
                          'Root'
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs capitalize text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {user.affiliateStatus}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-900 dark:text-slate-100">
                        {orderCount}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-right font-semibold text-teal-800 dark:text-teal-400 whitespace-nowrap">
                        {formatMoney(user.walletBalance, currency)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        {confirmingDelete ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                deleteCustomer(user.id);
                                setConfirmDeleteId(null);
                              }}
                              aria-label={`Confirm delete ${user.name}`}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              aria-label={`Cancel delete ${user.name}`}
                              className="px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <Link
                              href={`/admin/customers/${user.id}`}
                              title="View full profile"
                              aria-label={`View customer ${user.name}`}
                              className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded"
                            >
                              <Eye className="w-4 h-4" />
                            </Link>
                            <Link
                              href={`/admin/customers/${user.id}/edit`}
                              title="Edit customer"
                              aria-label={`Edit customer ${user.name}`}
                              className="p-1.5 text-slate-500 hover:text-teal-800 dark:hover:text-teal-400 rounded"
                            >
                              <Pencil className="w-4 h-4" />
                            </Link>
                            {user.role === 'customer' && user.status === 'active' && (
                              <Link
                                href={`/admin/orders/new?clientId=${user.id}`}
                                title="Create order for client"
                                aria-label={`Create order for ${user.name}`}
                                className="p-1.5 text-slate-500 hover:text-teal-800 dark:hover:text-teal-400 rounded"
                              >
                                <ShoppingBag className="w-4 h-4" />
                              </Link>
                            )}
                            {suspendCheck.allowed && (
                              <button
                                type="button"
                                onClick={() => toggleCustomerStatus(user.id)}
                                title={
                                  user.status === 'active'
                                    ? 'Suspend account'
                                    : 'Reactivate account'
                                }
                                aria-label={
                                  user.status === 'active'
                                    ? `Suspend ${user.name}`
                                    : `Reactivate ${user.name}`
                                }
                                className={`p-1.5 rounded cursor-pointer ${
                                  user.status === 'active'
                                    ? 'text-slate-500 hover:text-amber-700 dark:hover:text-amber-400'
                                    : 'text-amber-700 hover:text-teal-800 dark:text-amber-400'
                                }`}
                              >
                                {user.status === 'active' ? (
                                  <Ban className="w-4 h-4" />
                                ) : (
                                  <UserCheck className="w-4 h-4" />
                                )}
                              </button>
                            )}
                            {deleteCheck.allowed ? (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(user.id)}
                                title="Delete customer"
                                aria-label={`Delete customer ${user.name}`}
                                className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            ) : (
                              <span
                                title={deleteCheck.reason ?? 'Protected account'}
                                className="p-1.5 text-slate-300 dark:text-slate-600 inline-flex items-center"
                              >
                                <Lock className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div
          data-testid="customers-pagination-bar"
          className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-3 text-slate-600 dark:text-slate-400">
            <span data-testid="customers-pagination-summary" className="font-mono tabular-nums">
              {result.totalItems === 0
                ? 'Showing 0 customers'
                : `Showing ${result.startIndex}–${result.endIndex} of ${result.totalItems} customers`}
            </span>
            {loading && <span className="text-teal-800 dark:text-teal-400">Updating...</span>}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-slate-500">
              <span>Rows</span>
              <select
                aria-label="Rows per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="px-2 py-1 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </label>

            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                disabled={result.page <= 1 || loading}
                onClick={() => setPage(result.page - 1)}
                aria-label="Previous page"
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>

              {result.totalPages <= 5 ? (
                <div className="inline-flex items-center gap-1 px-1">
                  {pageNumbers.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPage(p)}
                      disabled={loading}
                      aria-label={`Page ${p}`}
                      aria-current={p === result.page ? 'page' : undefined}
                      className={`min-w-[28px] px-2 py-1 text-xs font-mono tabular-nums rounded border cursor-pointer transition-colors ${
                        p === result.page
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-teal-700 dark:border-teal-700'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              ) : (
                <span
                  data-testid="customers-pagination-indicator"
                  className="px-2 font-mono tabular-nums text-slate-700 dark:text-slate-300"
                >
                  Page {result.page} / {result.totalPages}
                </span>
              )}

              <button
                type="button"
                disabled={result.page >= result.totalPages || loading}
                onClick={() => setPage(result.page + 1)}
                aria-label="Next page"
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
