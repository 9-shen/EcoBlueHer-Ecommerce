'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Clock, Zap } from 'lucide-react';
import { ProductCollectionLayout } from '@/components/storefront/ProductCollectionLayout';
import { getCountdownParts, getFlashSaleProducts } from '@/lib/homepage-sections';
import { useApp } from '@/lib/store';
import { hexToRgba, resolveSectionDesign } from '@/lib/storefront-theme';
import type { HomepageBlock } from '@/lib/types';

interface FlashSalesSectionProps {
  block: HomepageBlock;
}

export function FlashSalesSection({ block }: FlashSalesSectionProps) {
  const { state } = useApp();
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

  const design = useMemo(
    () => resolveSectionDesign(block, state.settings.storefrontTheme),
    [block, state.settings.storefrontTheme]
  );

  const countdown = useMemo(
    () => (nowMs === null ? null : getCountdownParts(block.flashEndsAt, nowMs)),
    [block.flashEndsAt, nowMs]
  );

  const pad = (n: number) => String(n).padStart(2, '0');
  const surfaceBg =
    design.sectionBackgroundColor !== 'transparent'
      ? design.sectionBackgroundColor
      : hexToRgba(design.primaryColor, 0.06);

  return (
    <section
      data-testid={`homepage-section-${block.id}`}
      className="max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 py-8 sm:py-10"
    >
      <div
        style={{
          backgroundColor: surfaceBg,
          borderColor: hexToRgba(design.primaryColor, 0.22),
        }}
        className="rounded-2xl border px-5 py-7 sm:px-8 sm:py-9"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-slate-200/80">
          <div>
            <div
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide"
              style={{ color: design.primaryColor }}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{block.flashBadgeText || 'Limited-Time Offers'}</span>
            </div>
            <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-medium text-slate-900 tracking-tight">
              {block.title}
            </h2>
            {block.subtitle && (
              <p className="mt-1.5 text-sm text-slate-600 max-w-xl leading-relaxed">
                {block.subtitle}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            {block.flashEndsAt && (
              <div
                style={{ borderColor: hexToRgba(design.primaryColor, 0.28) }}
                className="flex items-center gap-2 text-xs text-slate-700 border bg-white rounded-lg px-3.5 py-2 shadow-xs"
              >
                <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: design.primaryColor }} />
                {countdown === null ? (
                  <span className="font-mono tabular-nums text-slate-500">Loading timer...</span>
                ) : countdown.expired ? (
                  <span className="font-mono text-slate-500">Flash window ended</span>
                ) : (
                  <span className="font-mono tabular-nums font-semibold text-slate-900 tracking-tight">
                    Ends in {countdown.days > 0 ? `${countdown.days}d : ` : ''}
                    {pad(countdown.hours)}h : {pad(countdown.minutes)}m : {pad(countdown.seconds)}s
                  </span>
                )}
              </div>
            )}

            <Link
              href={block.ctaHref || '/shop'}
              style={{ color: design.primaryColor }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold hover:opacity-80 transition-opacity whitespace-nowrap"
            >
              {block.ctaLabel || 'View all offers'}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="mt-6 py-12 text-center border border-slate-200 rounded-xl bg-white">
            <p className="text-sm font-medium text-slate-800">
              No active flash sale products configured yet.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Set a sale price on products or pick curated Flash Sale items in Admin CMS.
            </p>
          </div>
        ) : (
          <ProductCollectionLayout
            products={items}
            design={design}
            sectionLabel={block.title}
            testId={`section-collection-${block.id}`}
          />
        )}
      </div>
    </section>
  );
}
