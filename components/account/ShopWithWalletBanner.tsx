'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, ShoppingBag, Wallet } from 'lucide-react';
import { formatMoney } from '@/lib/commission-engine';
import type { CustomerPayoutBalances } from '@/lib/payout-balances';
import type { CurrencyCode } from '@/lib/types';

interface ShopWithWalletBannerProps {
  balances: CustomerPayoutBalances;
  currency: CurrencyCode;
  cartItemCount?: number;
  compact?: boolean;
}

export function ShopWithWalletBanner({
  balances,
  currency,
  cartItemCount = 0,
  compact = false,
}: ShopWithWalletBannerProps) {
  const hasBalance = balances.combinedShopWallet > 0;

  if (compact) {
    return (
      <div
        data-testid="shop-with-wallet-compact"
        className="mt-4 pt-4 border-t border-slate-100 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <Wallet className="w-3.5 h-3.5 text-teal-800 shrink-0" />
            Shop with Wallet (All Earnings Combined)
          </span>
          <span
            data-testid="combined-shop-wallet-balance"
            className="font-mono tabular-nums font-semibold text-teal-800 whitespace-nowrap"
          >
            {formatMoney(balances.combinedShopWallet, currency)}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2">
          <div>
            <span className="block text-slate-500">Affiliate</span>
            <span className="font-mono tabular-nums font-semibold text-slate-800">
              {formatMoney(balances.affiliate.availableToWithdraw, currency)}
            </span>
          </div>
          <div>
            <span className="block text-slate-500">Referral</span>
            <span className="font-mono tabular-nums font-semibold text-slate-800">
              {formatMoney(balances.mlm.availableToWithdraw, currency)}
            </span>
          </div>
          <div>
            <span className="block text-slate-500">Cashback</span>
            <span className="font-mono tabular-nums font-semibold text-slate-800">
              {formatMoney(balances.cashback.availableToWithdraw, currency)}
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-slate-500">
            Checkout accepts Affiliate, Referral, and Cashback earnings together.
          </p>
          {hasBalance && (
            <Link
              href={cartItemCount > 0 ? '/checkout' : '/shop'}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:underline whitespace-nowrap shrink-0"
            >
              {cartItemCount > 0 ? 'Use at Checkout' : 'Shop Now'}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Shop with combined wallet earnings"
      data-testid="shop-with-wallet-banner"
      className="bg-white border border-teal-200/90 rounded-xl p-5 lg:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
    >
      <div className="space-y-2.5 min-w-0">
        <div className="flex items-start gap-3">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 shrink-0">
            <Wallet className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-teal-800">
              Shop with Wallet · All Earnings Accepted Together
            </p>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p
                data-testid="earnings-combined-wallet-balance"
                className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-slate-900 whitespace-nowrap"
              >
                {formatMoney(balances.combinedShopWallet, currency)}
              </p>
              <span className="text-xs text-slate-500">
                Available to spend across storefront &amp; wholesale checkout
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pl-0 sm:pl-13 text-xs text-slate-600">
          <span className="whitespace-nowrap">
            Affiliate:{' '}
            <strong
              data-testid="combined-wallet-affiliate"
              className="font-mono tabular-nums text-slate-900"
            >
              {formatMoney(balances.affiliate.availableToWithdraw, currency)}
            </strong>
          </span>
          <span className="text-slate-300" aria-hidden="true">
            +
          </span>
          <span className="whitespace-nowrap">
            Referral:{' '}
            <strong
              data-testid="combined-wallet-referral"
              className="font-mono tabular-nums text-slate-900"
            >
              {formatMoney(balances.mlm.availableToWithdraw, currency)}
            </strong>
          </span>
          <span className="text-slate-300" aria-hidden="true">
            +
          </span>
          <span className="whitespace-nowrap">
            Cashback:{' '}
            <strong
              data-testid="combined-wallet-cashback"
              className="font-mono tabular-nums text-slate-900"
            >
              {formatMoney(balances.cashback.availableToWithdraw, currency)}
            </strong>
          </span>
          {balances.storeCredit > 0 && (
            <>
              <span className="text-slate-300" aria-hidden="true">
                +
              </span>
              <span className="whitespace-nowrap">
                Store Credit:{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {formatMoney(balances.storeCredit, currency)}
                </strong>
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        {cartItemCount > 0 && hasBalance && (
          <Link
            href="/checkout"
            data-testid="earnings-checkout-with-wallet"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md whitespace-nowrap transition-colors"
          >
            <Wallet className="w-3.5 h-3.5 shrink-0" />
            Pay Cart with Wallet ({cartItemCount})
          </Link>
        )}
        <Link
          href="/shop"
          data-testid="earnings-shop-with-wallet"
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
            cartItemCount > 0 && hasBalance
              ? 'text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200'
              : 'text-white bg-teal-800 hover:bg-teal-900'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
          Shop with Wallet
        </Link>
      </div>
    </section>
  );
}
