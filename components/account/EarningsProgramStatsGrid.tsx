'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Gift, GitBranch, Link2 } from 'lucide-react';
import { formatCashbackRuleLabel, type CashbackSettingsSlice } from '@/lib/cashback';
import { formatMoney } from '@/lib/commission-engine';
import type { CustomerEarningsStats } from '@/lib/customer-earnings-stats';
import type { CustomerPayoutBalances } from '@/lib/payout-balances';
import type { CurrencyCode, PayoutSource } from '@/lib/types';

interface EarningsProgramStatsGridProps {
  stats: CustomerEarningsStats;
  currency: CurrencyCode;
  cashbackSettings: CashbackSettingsSlice;
  payoutBalances?: CustomerPayoutBalances;
  activeWithdrawSource?: PayoutSource;
  onSelectProgramWithdraw?: (source: PayoutSource) => void;
}

export function EarningsProgramStatsGrid({
  stats,
  currency,
  cashbackSettings,
  payoutBalances,
  activeWithdrawSource,
  onSelectProgramWithdraw,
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

  const affBal = payoutBalances?.affiliate;
  const mlmBal = payoutBalances?.mlm;
  const cbBal = payoutBalances?.cashback;

  return (
    <section
      aria-label="Affiliate, Referral, and Cashback independent program balances"
      data-testid="earnings-program-stats-grid"
      className="grid grid-cols-1 xl:grid-cols-3 gap-4"
    >
      {/* 1. Affiliate Stats & Independent Balance */}
      <article
        data-testid="earnings-affiliate-stats"
        className={`bg-white border rounded-xl p-5 flex flex-col justify-between transition-colors ${
          activeWithdrawSource === 'affiliate'
            ? 'border-teal-700 ring-1 ring-teal-700/15'
            : 'border-slate-200'
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Link2 className="w-4 h-4 text-teal-800 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900 truncate">Affiliate Program</h2>
            </div>
            <Link
              href="/account/affiliate-payouts"
              className="inline-flex items-center gap-0.5 text-xs font-medium text-teal-800 hover:underline whitespace-nowrap shrink-0"
            >
              Payouts
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-4">
            <p className="text-xs text-slate-500">Available Affiliate Balance</p>
            <p
              data-testid="affiliate-available-balance"
              className="mt-1 font-mono tabular-nums text-2xl font-semibold text-teal-800 whitespace-nowrap"
            >
              {formatMoney(affBal ? affBal.availableToWithdraw : affiliate.approvedEarnings, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {affBal ? `Min payout ${formatMoney(affBal.minPayout, currency)} · ` : ''}
              {affiliateStatusLabel} · {affiliate.linkCount}{' '}
              {affiliate.linkCount === 1 ? 'link' : 'links'}
            </p>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 space-y-4">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
            <div>
              <dt className="text-slate-500">Total Earned</dt>
              <dd
                data-testid="affiliate-stat-total"
                className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap"
              >
                {formatMoney(affiliate.totalEarned, currency)}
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
              <dt className="text-slate-500">In Review / Paid</dt>
              <dd
                data-testid="affiliate-stat-paid"
                className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap"
              >
                {formatMoney(
                  (affBal?.inReviewPayouts ?? 0) + affiliate.paidPayouts,
                  currency
                )}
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

          {onSelectProgramWithdraw && (
            <button
              type="button"
              data-testid="select-withdraw-affiliate"
              onClick={() => onSelectProgramWithdraw('affiliate')}
              className={`w-full py-2 px-3 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                activeWithdrawSource === 'affiliate'
                  ? 'bg-teal-800 text-white border-teal-800'
                  : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-teal-700 hover:text-teal-800'
              }`}
            >
              {activeWithdrawSource === 'affiliate'
                ? 'Selected for Affiliate Withdrawal'
                : 'Withdraw Affiliate Balance'}
            </button>
          )}
        </div>
      </article>

      {/* 2. Referral Stats & Independent Balance */}
      <article
        data-testid="earnings-referral-stats"
        className={`bg-white border rounded-xl p-5 flex flex-col justify-between transition-colors ${
          activeWithdrawSource === 'mlm'
            ? 'border-teal-700 ring-1 ring-teal-700/15'
            : 'border-slate-200'
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <GitBranch className="w-4 h-4 text-teal-800 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900 truncate">Referral Program</h2>
            </div>
            <Link
              href="/account/mlm-payouts"
              className="inline-flex items-center gap-0.5 text-xs font-medium text-teal-800 hover:underline whitespace-nowrap shrink-0"
            >
              Payouts
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-4">
            <p className="text-xs text-slate-500">Available Referral Balance</p>
            <p
              data-testid="referral-available-balance"
              className="mt-1 font-mono tabular-nums text-2xl font-semibold text-teal-800 whitespace-nowrap"
            >
              {formatMoney(mlmBal ? mlmBal.availableToWithdraw : referral.approvedEarnings, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {mlmBal ? `Min payout ${formatMoney(mlmBal.minPayout, currency)} · ` : ''}
              {referral.activeTiersCount} active {referral.activeTiersCount === 1 ? 'tier' : 'tiers'}{' '}
              · {referral.totalDownlineMembers} members
            </p>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 space-y-4">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
            <div>
              <dt className="text-slate-500">Total Earned</dt>
              <dd
                data-testid="referral-stat-total"
                className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap"
              >
                {formatMoney(referral.totalEarned, currency)}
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
              <dt className="text-slate-500">In Review / Paid</dt>
              <dd
                data-testid="referral-stat-paid"
                className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap"
              >
                {formatMoney(
                  (mlmBal?.inReviewPayouts ?? 0) + referral.paidPayouts,
                  currency
                )}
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

          {onSelectProgramWithdraw && (
            <button
              type="button"
              data-testid="select-withdraw-mlm"
              onClick={() => onSelectProgramWithdraw('mlm')}
              className={`w-full py-2 px-3 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                activeWithdrawSource === 'mlm'
                  ? 'bg-teal-800 text-white border-teal-800'
                  : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-teal-700 hover:text-teal-800'
              }`}
            >
              {activeWithdrawSource === 'mlm'
                ? 'Selected for Referral Withdrawal'
                : 'Withdraw Referral Balance'}
            </button>
          )}
        </div>
      </article>

      {/* 3. Cashback Stats & Independent Balance */}
      <article
        data-testid="earnings-cashback-stats"
        className={`bg-white border rounded-xl p-5 flex flex-col justify-between transition-colors ${
          activeWithdrawSource === 'cashback'
            ? 'border-teal-700 ring-1 ring-teal-700/15'
            : 'border-slate-200'
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Gift className="w-4 h-4 text-teal-800 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900 truncate">Cashback Rewards</h2>
            </div>
            <Link
              href="/account/cashback-payouts"
              className="inline-flex items-center gap-0.5 text-xs font-medium text-teal-800 hover:underline whitespace-nowrap shrink-0"
            >
              Payouts
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-4">
            <p className="text-xs text-slate-500">Available Cashback Balance</p>
            <p
              data-testid="cashback-available-balance"
              className="mt-1 font-mono tabular-nums text-2xl font-semibold text-teal-800 whitespace-nowrap"
            >
              {formatMoney(cbBal ? cbBal.availableToWithdraw : cashback.creditedTotal, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {cbBal ? `Min payout ${formatMoney(cbBal.minPayout, currency)} · ` : ''}
              {!cashbackSettings.cashbackEnabled
                ? 'Program paused'
                : cashback.isUnlocked
                  ? `Active on Order #${cashback.nextOrderNumber}`
                  : 'Unlocks on 2nd order'}
            </p>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 space-y-4">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
            <div>
              <dt className="text-slate-500">Credited Cashback</dt>
              <dd
                data-testid="cashback-stat-credited"
                className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap"
              >
                {formatMoney(cashback.creditedTotal, currency)}
              </dd>
            </div>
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
              <dt className="text-slate-500">Current Rate</dt>
              <dd
                data-testid="cashback-stat-rate"
                className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap"
              >
                {cashbackRateLabel}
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
          </dl>

          {onSelectProgramWithdraw && (
            <button
              type="button"
              data-testid="select-withdraw-cashback"
              onClick={() => onSelectProgramWithdraw('cashback')}
              className={`w-full py-2 px-3 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                activeWithdrawSource === 'cashback'
                  ? 'bg-teal-800 text-white border-teal-800'
                  : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-teal-700 hover:text-teal-800'
              }`}
            >
              {activeWithdrawSource === 'cashback'
                ? 'Selected for Cashback Withdrawal'
                : 'Withdraw Cashback Balance'}
            </button>
          )}
        </div>
      </article>
    </section>
  );
}

