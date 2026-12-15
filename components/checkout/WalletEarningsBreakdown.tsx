'use client';

import React from 'react';
import { formatMoney } from '@/lib/commission-engine';
import type { CustomerPayoutBalances } from '@/lib/payout-balances';
import type { CurrencyCode } from '@/lib/types';

interface WalletEarningsBreakdownProps {
  balances: CustomerPayoutBalances;
  currency: CurrencyCode;
}

export function WalletEarningsBreakdown({
  balances,
  currency,
}: WalletEarningsBreakdownProps) {
  return (
    <div
      data-testid="checkout-wallet-earnings-breakdown"
      className="mt-2.5 pt-2.5 border-t border-slate-200/70 space-y-1.5"
    >
      <p className="text-[11px] font-medium text-teal-800">
        Shop with Wallet accepts all earnings combined:
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
        <span className="whitespace-nowrap">
          Affiliate:{' '}
          <strong className="font-mono tabular-nums text-slate-900">
            {formatMoney(balances.affiliate.availableToWithdraw, currency)}
          </strong>
        </span>
        <span className="whitespace-nowrap">
          Referral:{' '}
          <strong className="font-mono tabular-nums text-slate-900">
            {formatMoney(balances.mlm.availableToWithdraw, currency)}
          </strong>
        </span>
        <span className="whitespace-nowrap">
          Cashback:{' '}
          <strong className="font-mono tabular-nums text-slate-900">
            {formatMoney(balances.cashback.availableToWithdraw, currency)}
          </strong>
        </span>
        {balances.storeCredit > 0 && (
          <span className="whitespace-nowrap">
            Store Credit:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {formatMoney(balances.storeCredit, currency)}
            </strong>
          </span>
        )}
      </div>
    </div>
  );
}
