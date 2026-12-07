'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Lock,
  Minus,
  PackageCheck,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { formatMoney } from '@/lib/commission-engine';
import { useApp } from '@/lib/store';
import type { WholesaleCartSummary } from '@/lib/wholesale-pricing';

interface WholesaleCartAsideProps {
  summary: WholesaleCartSummary;
}

export function WholesaleCartAside({ summary }: WholesaleCartAsideProps) {
  const { currency, updateWholesaleCartQty, removeFromWholesaleCart, clearWholesaleCart } =
    useApp();

  return (
    <aside
      aria-label="Wholesale shopping cart"
      className="w-full xl:w-[360px] 2xl:w-[390px] shrink-0 xl:sticky xl:top-6 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
    >
      {/* Aside Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ShoppingBag className="w-4 h-4 text-slate-900 shrink-0" />
          <h2 className="text-sm font-semibold text-slate-900 truncate">Wholesale Cart</h2>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {summary.totalUnits} {summary.totalUnits === 1 ? 'unit' : 'units'}
          </span>
          {summary.lines.length > 0 && (
            <button
              type="button"
              onClick={clearWholesaleCart}
              className="text-xs text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Minimum-5 Rule Progress */}
      <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-100 space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-slate-900 flex items-center gap-1.5 min-w-0">
            <PackageCheck
              className={`w-3.5 h-3.5 shrink-0 ${
                summary.meetsMinimum ? 'text-teal-700' : 'text-amber-600'
              }`}
            />
            <span className="truncate">
              {summary.meetsMinimum
                ? `Minimum met (${summary.totalUnits} units)`
                : `${summary.totalUnits} / ${summary.minTotalUnits} units selected`}
            </span>
          </span>
          <span
            className={`text-[11px] font-mono tabular-nums shrink-0 ${
              summary.meetsMinimum ? 'text-teal-800 font-semibold' : 'text-amber-700'
            }`}
          >
            {summary.meetsMinimum ? 'Unlocked' : `+${summary.remainingToUnlock} needed`}
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Wholesale minimum 5 units progress"
          aria-valuemin={0}
          aria-valuemax={summary.minTotalUnits}
          aria-valuenow={Math.min(summary.totalUnits, summary.minTotalUnits)}
          className="w-full h-1.5 bg-slate-200/80 rounded-full overflow-hidden"
        >
          <div
            className={`h-full transition-all duration-200 ${
              summary.meetsMinimum ? 'bg-teal-700' : 'bg-amber-500'
            }`}
            style={{ width: `${summary.progressPercent}%` }}
          />
        </div>

        <p className="text-[11px] text-slate-500 leading-relaxed">
          {summary.meetsMinimum
            ? 'Wholesale checkout is unlocked. Proceed to single-page checkout anytime.'
            : `Mix & match any ${summary.remainingToUnlock} more ${
                summary.remainingToUnlock === 1 ? 'product' : 'products'
              } to reach the ${summary.minTotalUnits}-unit wholesale minimum.`}
        </p>
      </div>

      {/* Cart Items List */}
      <div className="px-5 py-4 flex-1 max-h-[420px] overflow-y-auto">
        {summary.lines.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-800">Your wholesale cart is empty</p>
            <p className="text-xs text-slate-500 leading-relaxed max-w-[240px] mx-auto">
              Add at least {summary.minTotalUnits} products total from any category to unlock
              wholesale checkout.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {summary.lines.map((line) => (
              <li key={line.lineKey} className="py-3 first:pt-0 last:pb-0 flex gap-3">
                <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                  <SafeImage
                    src={line.displayImage}
                    alt={line.product.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 leading-snug line-clamp-1">
                        {line.product.title}
                      </p>
                      {line.variationLabel && (
                        <p className="text-[11px] text-teal-800 truncate">{line.variationLabel}</p>
                      )}
                      <p className="text-[11px] font-mono tabular-nums text-slate-500">
                        {formatMoney(line.wholesaleUnitPrice, currency)} / unit
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${line.product.title} from wholesale order`}
                      onClick={() => removeFromWholesaleCart(line.productId, line.variationId)}
                      className="p-1 text-slate-400 hover:text-red-600 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center border border-slate-200 rounded-md bg-white">
                      <button
                        type="button"
                        aria-label={`Decrease wholesale quantity for ${line.product.title}`}
                        onClick={() =>
                          updateWholesaleCartQty(
                            line.productId,
                            line.quantity - 1,
                            line.variationId
                          )
                        }
                        className="px-2 py-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-2 text-xs font-mono tabular-nums font-semibold text-slate-900">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase wholesale quantity for ${line.product.title}`}
                        disabled={line.quantity >= line.availableStock}
                        onClick={() =>
                          updateWholesaleCartQty(
                            line.productId,
                            Math.min(line.availableStock, line.quantity + 1),
                            line.variationId
                          )
                        }
                        className="px-2 py-1 text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="text-xs font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatMoney(line.lineTotal, currency)}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Totals & Single-Page Checkout CTA */}
      <div className="px-5 py-4 border-t border-slate-100 bg-slate-50/50 space-y-3">
        <div className="space-y-1.5 text-xs">
          {summary.totalSavings > 0 && (
            <div className="flex items-center justify-between text-teal-800">
              <span>Wholesale Savings</span>
              <span className="font-mono tabular-nums font-medium">
                -{formatMoney(summary.totalSavings, currency)}
              </span>
            </div>
          )}
          <div className="flex items-baseline justify-between pt-1">
            <span className="text-xs font-medium text-slate-600">Wholesale Subtotal</span>
            <span className="font-mono tabular-nums text-lg font-semibold text-slate-900">
              {formatMoney(summary.wholesaleSubtotal, currency)}
            </span>
          </div>
        </div>

        {summary.meetsMinimum ? (
          <Link
            href="/account/wholesale/checkout"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg transition-colors whitespace-nowrap"
          >
            <span>Proceed to Checkout</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </Link>
        ) : (
          <button
            type="button"
            disabled
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-semibold text-slate-500 bg-slate-200/80 rounded-lg cursor-not-allowed whitespace-nowrap"
          >
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>
              Add {summary.remainingToUnlock} more{' '}
              {summary.remainingToUnlock === 1 ? 'unit' : 'units'} to checkout
            </span>
          </button>
        )}
      </div>
    </aside>
  );
}
