'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Clock, Plus, Zap } from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { formatMoney, getEffectiveProductPrice } from '@/lib/commission-engine';
import {
  calculateDiscountPercent,
  getCountdownParts,
  getFlashSaleProducts,
} from '@/lib/homepage-sections';
import { useApp } from '@/lib/store';
import type { HomepageBlock } from '@/lib/types';

interface FlashSalesSectionProps {
  block: HomepageBlock;
}

export function FlashSalesSection({ block }: FlashSalesSectionProps) {
  const { state, addToCart, currency } = useApp();
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNowMs(Date.now());
    const initTimer = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, []);

  const items = useMemo(
    () => getFlashSaleProducts(state.products, block),
    [state.products, block]
  );

  const countdown = useMemo(
    () => (nowMs === null ? null : getCountdownParts(block.flashEndsAt, nowMs)),
    [block.flashEndsAt, nowMs]
  );

  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <section
      data-testid={`homepage-section-${block.id}`}
      className="max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 py-12"
    >
      <div className="rounded-xl bg-slate-950 text-white px-6 py-10 sm:px-10 sm:py-12 border border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-slate-800">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-teal-400">
              <Zap className="w-3.5 h-3.5" />
              <span>{block.flashBadgeText || 'Limited-Time Offers'}</span>
            </div>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-medium text-white tracking-tight">
              {block.title}
            </h2>
            {block.subtitle && (
              <p className="mt-2 text-sm text-slate-300 max-w-xl leading-relaxed">
                {block.subtitle}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-5 shrink-0">
            {block.flashEndsAt && (
              <div className="flex items-center gap-2.5 text-xs text-slate-300 border border-slate-800 bg-slate-900/90 rounded-lg px-4 py-2.5">
                <Clock className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                {countdown === null ? (
                  <span className="font-mono tabular-nums text-slate-300">Loading timer...</span>
                ) : countdown.expired ? (
                  <span className="font-mono text-slate-300">Flash window ended</span>
                ) : (
                  <span className="font-mono tabular-nums text-white tracking-tight">
                    Ends in {countdown.days > 0 ? `${countdown.days}d : ` : ''}
                    {pad(countdown.hours)}h : {pad(countdown.minutes)}m : {pad(countdown.seconds)}s
                  </span>
                )}
              </div>
            )}

            <Link
              href={block.ctaHref || '/shop'}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-300 hover:text-white transition-colors whitespace-nowrap"
            >
              {block.ctaLabel || 'View all offers'}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="mt-8 py-12 text-center border border-slate-800 rounded-lg bg-slate-900/40">
            <p className="text-sm font-medium text-slate-200">
              No active flash sale products configured yet.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Set a sale price on products or pick curated Flash Sale items in Admin CMS.
            </p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {items.map((product) => {
              const effectivePrice = getEffectiveProductPrice(product);
              const discountPct = calculateDiscountPercent(
                product.regularPrice,
                product.salePrice
              );
              const primaryCategory = state.categories.find((c) =>
                product.categoryIds.includes(c.id)
              );
              const outOfStock = product.stockQty <= 0;

              return (
                <article
                  key={product.id}
                  className="group flex flex-col bg-slate-900 border border-slate-800 rounded-lg overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-700/70"
                >
                  <Link
                    href={`/product/${product.slug}`}
                    className="block relative aspect-[4/3] w-full bg-slate-800 overflow-hidden"
                  >
                    <SafeImage
                      src={product.featuredImage}
                      alt={product.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                  </Link>

                  <div className="p-4 flex-1 flex flex-col">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="truncate">{primaryCategory?.name ?? 'Collection'}</span>
                      {discountPct > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-teal-400 font-mono tabular-nums font-medium whitespace-nowrap">
                            Save {discountPct}%
                          </span>
                        </>
                      )}
                    </div>

                    <Link
                      href={`/product/${product.slug}`}
                      className="mt-1.5 text-sm font-semibold text-white group-hover:text-teal-300 transition-colors leading-snug line-clamp-2"
                    >
                      {product.title}
                    </Link>

                    <p className="mt-1 text-xs text-slate-400 font-mono tabular-nums">
                      {outOfStock ? 'Sold out' : `${product.stockQty} in stock`}
                    </p>

                    <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-slate-800/90">
                      <div className="flex flex-col font-mono tabular-nums">
                        <span className="text-sm font-semibold text-white">
                          {formatMoney(effectivePrice, currency)}
                        </span>
                        {discountPct > 0 && (
                          <span className="text-[11px] text-slate-500 line-through">
                            {formatMoney(product.regularPrice, currency)}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => addToCart(product.id, 1)}
                        aria-label={`Add ${product.title} to bag`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-white hover:bg-teal-300 disabled:opacity-40 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
