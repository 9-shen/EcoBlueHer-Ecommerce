'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Banknote,
  Boxes,
  Coins,
  Gift,
  GitBranch,
  LayoutDashboard,
  Link2,
  LogOut,
  Package,
  PiggyBank,
  Wallet,
} from 'lucide-react';
import { StorefrontShell } from '@/components/StorefrontShell';
import { detectOrderStatusChanges, readSeenOrderSnapshot } from '@/lib/order-status';
import { useApp } from '@/lib/store';

const PORTAL_NAV = [
  { href: '/account', label: 'Overview', icon: LayoutDashboard },
  { href: '/account/wholesale', label: 'Wholesale', icon: Boxes },
  { href: '/account/orders', label: 'Orders', icon: Package },
  { href: '/account/affiliate', label: 'Affiliate Program', icon: Link2 },
  { href: '/account/affiliate-payouts', label: 'Affiliate Payouts', icon: Banknote },
  { href: '/account/network', label: 'Referral Program', icon: GitBranch },
  { href: '/account/mlm-payouts', label: 'Referral Payouts', icon: Coins },
  { href: '/account/cashback', label: 'Cashback Program', icon: Gift },
  { href: '/account/cashback-payouts', label: 'Cashback Payouts', icon: PiggyBank },
  { href: '/account/earnings', label: 'Earnings & Wallet', icon: Wallet },
];

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { hydrated, state, currentUser, wholesaleCart, loginAsDemoUser, logout } = useApp();

  const wholesaleUnitsCount = useMemo(
    () => wholesaleCart.reduce((sum, item) => sum + item.quantity, 0),
    [wholesaleCart]
  );

  const unseenOrderUpdatesCount = useMemo(() => {
    if (!hydrated || !currentUser || pathname.startsWith('/account/orders')) return 0;
    const myOrders = state.orders.filter(
      (o) =>
        o.userId === currentUser.id ||
        o.customerEmail.toLowerCase() === currentUser.email.toLowerCase()
    );
    const seen = readSeenOrderSnapshot(currentUser.id);
    return detectOrderStatusChanges(seen, myOrders).length;
  }, [hydrated, currentUser, pathname, state.orders]);

  return (
    <StorefrontShell fullWidth>
      <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
        {!hydrated ? (
          <div className="py-20 text-center text-sm text-slate-500">Loading portal session...</div>
        ) : !currentUser ? (
          <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center">
            <h1 className="font-display text-2xl font-medium text-slate-900">Customer Portal</h1>
            <p className="mt-2 text-sm text-slate-600">
              Sign in to view your orders, generate affiliate links, inspect your Referral
              network, and request wallet payouts.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href="/login"
                className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md"
              >
                Sign In
              </Link>
              <button
                type="button"
                onClick={() => loginAsDemoUser('u-nadia')}
                className="px-5 py-2.5 text-sm font-medium text-slate-800 border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer"
              >
                Continue as Demo Partner (Nadia)
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row gap-7 items-start">
            {/* Portal Sidebar */}
            <aside className="w-full lg:w-[228px] shrink-0 bg-white border border-slate-200 rounded-xl p-4">
              <div className="pb-4 border-b border-slate-100">
                <p className="text-sm font-semibold text-slate-900">{currentUser.name}</p>
                <p className="text-xs text-slate-500 truncate">{currentUser.email}</p>
                <p className="mt-2 text-xs font-mono text-teal-800">
                  Code: {currentUser.referralCode}
                </p>
              </div>

              <nav aria-label="Customer portal navigation" className="mt-4 space-y-1">
                {PORTAL_NAV.map((item) => {
                  const Icon = item.icon;
                  const active =
                    pathname === item.href ||
                    (item.href === '/account/wholesale' &&
                      pathname.startsWith('/account/wholesale')) ||
                    (item.href === '/account/orders' &&
                      pathname.startsWith('/account/orders'));
                  const showOrderBadge =
                    item.href === '/account/orders' && unseenOrderUpdatesCount > 0;
                  const showWholesaleCount =
                    item.href === '/account/wholesale' && wholesaleUnitsCount > 0;
                  const minWholesaleQty = Math.max(
                    1,
                    Math.floor(state.settings.wholesaleMinOrderQty || 5)
                  );
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center justify-between gap-2.5 px-3 py-2 text-sm rounded-md transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-slate-900 text-white font-medium'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {showOrderBadge && (
                        <span
                          aria-label={`${unseenOrderUpdatesCount} order status ${
                            unseenOrderUpdatesCount === 1 ? 'update' : 'updates'
                          }`}
                          className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 text-[11px] font-mono font-semibold text-white bg-teal-800 rounded-full shrink-0"
                        >
                          {unseenOrderUpdatesCount}
                        </span>
                      )}
                      {showWholesaleCount && (
                        <span
                          aria-label={`${wholesaleUnitsCount} wholesale units selected`}
                          className={`text-xs font-mono tabular-nums shrink-0 ${
                            active ? 'text-teal-300' : 'text-teal-800 font-semibold'
                          }`}
                        >
                          {wholesaleUnitsCount}/{minWholesaleQty}+
                        </span>
                      )}
                    </Link>
                  );
                })}
              </nav>

              <div className="mt-6 pt-4 border-t border-slate-100 space-y-2">
                {currentUser.role === 'super_admin' && (
                  <Link
                    href="/admin"
                    className="block w-full text-center px-3 py-2 text-xs font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-md"
                  >
                    Switch to Admin Dashboard
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    router.push('/');
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </aside>

            {/* Main Portal Content */}
            <div className="flex-1 min-w-0 w-full space-y-6">{children}</div>
          </div>
        )}
      </div>
    </StorefrontShell>
  );
}
