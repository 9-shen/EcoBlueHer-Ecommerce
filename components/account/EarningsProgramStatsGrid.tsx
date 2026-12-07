'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Gift, GitBranch, Link2 } from 'lucide-react';
import { formatCashbackRuleLabel, type CashbackSettingsSlice } from '@/lib/cashback';
import { formatMoney } from '@/lib/commission-engine';
import type { CustomerEarningsStats } from '@/lib/customer-earnings-stats';
import type { CurrencyCode } from '@/lib/types';

interface EarningsProgramStatsGridProps {
  stats: CustomerEarningsStats;
  currency: CurrencyCode;
  cashbackSettings: CashbackSettingsSlice;
}

export function EarningsProgramStatsGrid({
  stats,
  currency,
  cashbackSettings,
}: EarningsProgramStatsGridProps) {
  const { cashback, referral, affiliate } = stats;

  const cashbackRateLabel = cashbackSettings.cashbackEnabled
    ? formatCashbackRuleLabel(cashbackSettings, currency)
    : 'Disabled';

  const affiliateStatusLabel =
    affiliate.status === 'approved'
      ? `${affiliate.effectiveRatePercent}% rate`
      : affiliate.status === 'pending'
        ? 'Pending review'
        : affiliate.status === 'suspended'
          ? 'Suspended'
          : 'Not enrolled';

  return (
    <section
      aria-label="Cashback, Referral, and Affiliate statistics"
      data-testid="earnings-program-stats-grid"
      className="grid grid-cols-1 xl:grid-cols-3 gap-4"
    >
      {/* 1. Cashback Stats */}
      <article
        data-testid="earnings-cashback-stats"
        className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Gift className="w-4 h-4 text-teal-800 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900 truncate">Cashback Stats</h2>
            </div>
            <Link
              href="/account/cashback"
              className="inline-flex items-center gap-0.5 text-xs font-medium text-teal-800 hover:underline whitespace-nowrap shrink-0"
            >
              Program
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-4">
            <p className="text-xs text-slate-500">Cashback Earned</p>
            <p
              data-testid="cashback-stat-credited"
              className="mt-1 font-mono tabular-nums text-2xl font-semibold text-teal-800 whitespace-nowrap"
            >
              {formatMoney(cashback.creditedTotal, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {!cashbackSettings.cashbackEnabled
                ? 'Cashback program is currently paused'
                : cashback.isUnlocked
                  ? `Credited to wallet · Active on Order #${cashback.nextOrderNumber}`
                  : 'Unlocks automatically from your 2nd order'}
            </p>
          </div>
        </div>

        <dl className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
          <div>
            <dt className="text-slate-500">Pending Cashback</dt>
            <dd
              data-testid="cashback-stat-pending"
              className="mt-0.5 font-mono tabular-nums font-semibold text-amber-700 whitespace-nowrap"
            >
              {formatMoney(cashback.pendingTotal, currency)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Cashback Orders</dt>
            <dd
              data-testid="cashback-stat-orders"
              className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap"
            >
              {cashback.rewardedOrderCount} / {cashback.qualifyingOrderCount}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Current Rate</dt>
            <dd
              data-testid="cashback-stat-rate"
              className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap"
            >
              {cashbackRateLabel}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Eligibility</dt>
            <dd className="mt-0.5 font-medium text-slate-800 whitespace-nowrap">
              {!cashbackSettings.cashbackEnabled
                ? 'Paused'
                : cashback.isUnlocked
                  ? `Order #${cashback.nextOrderNumber} ready`
                  : 'From 2nd order'}
            </dd>
          </div>
        </dl>
      </article>

      {/* 2. Referral Stats */}
      <article
        data-testid="earnings-referral-stats"
        className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <GitBranch className="w-4 h-4 text-teal-800 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900 truncate">Referral Stats</h2>
            </div>
            <Link
              href="/account/network"
              className="inline-flex items-center gap-0.5 text-xs font-medium text-teal-800 hover:underline whitespace-nowrap shrink-0"
            >
              Network
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-4">
            <p className="text-xs text-slate-500">Total Referral Earned</p>
            <p
              data-testid="referral-stat-total"
              className="mt-1 font-mono tabular-nums text-2xl font-semibold text-teal-800 whitespace-nowrap"
            >
              {formatMoney(referral.totalEarned, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {referral.activeTiersCount} active {referral.activeTiersCount === 1 ? 'tier' : 'tiers'}{' '}
              · Team volume{' '}
              <span className="font-mono tabular-nums text-slate-700">
                {formatMoney(referral.teamSales, currency)}
              </span>
            </p>
          </div>
        </div>

        <dl className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
          <div>
            <dt className="text-slate-500">Approved</dt>
            <dd
              data-testid="referral-stat-approved"
              className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap"
            >
              {formatMoney(referral.approvedEarnings, currency)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Pending Hold</dt>
            <dd
              data-testid="referral-stat-pending"
              className="mt-0.5 font-mono tabular-nums font-semibold text-amber-700 whitespace-nowrap"
            >
              {formatMoney(referral.pendingHold, currency)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Paid Out</dt>
            <dd
              data-testid="referral-stat-paid"
              className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap"
            >
              {formatMoney(referral.paidPayouts, currency)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Downline Members</dt>
            <dd
              data-testid="referral-stat-members"
              className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap"
            >
              {referral.totalDownlineMembers} total · {referral.directMembers} direct
            </dd>
          </div>
        </dl>
      </article>

      {/* 3. Affiliate Stats */}
      <article
        data-testid="earnings-affiliate-stats"
        className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Link2 className="w-4 h-4 text-teal-800 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900 truncate">Affiliate Stats</h2>
            </div>
            <Link
              href="/account/affiliate"
              className="inline-flex items-center gap-0.5 text-xs font-medium text-teal-800 hover:underline whitespace-nowrap shrink-0"
            >
              Program
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-4">
            <p className="text-xs text-slate-500">Total Affiliate Earned</p>
            <p
              data-testid="affiliate-stat-total"
              className="mt-1 font-mono tabular-nums text-2xl font-semibold text-teal-800 whitespace-nowrap"
            >
              {formatMoney(affiliate.totalEarned, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {affiliateStatusLabel} · {affiliate.linkCount}{' '}
              {affiliate.linkCount === 1 ? 'tracking link' : 'tracking links'}
            </p>
          </div>
        </div>

        <dl className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
          <div>
            <dt className="text-slate-500">Approved</dt>
            <dd
              data-testid="affiliate-stat-approved"
              className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap"
            >
              {formatMoney(affiliate.approvedEarnings, currency)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Pending Hold</dt>
            <dd
              data-testid="affiliate-stat-pending"
              className="mt-0.5 font-mono tabular-nums font-semibold text-amber-700 whitespace-nowrap"
            >
              {formatMoney(affiliate.pendingHold, currency)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Paid Out</dt>
            <dd
              data-testid="affiliate-stat-paid"
              className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap"
            >
              {formatMoney(affiliate.paidPayouts, currency)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Clicks &amp; Conv.</dt>
            <dd
              data-testid="affiliate-stat-conversions"
              className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap"
            >
              {affiliate.totalClicks} · {affiliate.totalConversions} ({affiliate.conversionRate.toFixed(1)}%)
            </dd>
          </div>
        </dl>
      </article>
    </section>
  );
}
