'use client';

import React, { useMemo, useRef } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight, Layers } from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { getCarouselCategories } from '@/lib/homepage-sections';
import { useApp } from '@/lib/store';
import type { HomepageBlock } from '@/lib/types';

interface CategoriesCarouselSectionProps {
  block: HomepageBlock;
}

export function CategoriesCarouselSection({ block }: CategoriesCarouselSectionProps) {
  const { state } = useApp();
  const trackRef = useRef<HTMLDivElement | null>(null);

  const items = useMemo(
    () => getCarouselCategories(state.categories, state.products, block),
    [state.categories, state.products, block]
  );

  if (items.length === 0) return null;

  const scrollTrack = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(260, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return (
    <section
      data-testid={`homepage-section-${block.id}`}
      className="max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 py-12"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-medium text-slate-900 tracking-tight">
            {block.title}
          </h2>
          {block.subtitle && (
            <p className="mt-1.5 text-sm text-slate-600 max-w-xl">{block.subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="inline-flex items-center border border-slate-200 rounded-md bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => scrollTrack(-1)}
              aria-label="Scroll categories left"
              className="p-2 text-slate-600 hover:text-slate-950 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollTrack(1)}
              aria-label="Scroll categories right"
              className="p-2 text-slate-600 hover:text-slate-950 hover:bg-slate-50 border-l border-slate-200 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <Link
            href={block.ctaHref || '/categories'}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            {block.ctaLabel || 'View all categories'}
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <div
        ref={trackRef}
        className="mt-6 flex gap-5 overflow-x-auto pb-3 scroll-smooth snap-x snap-mandatory [scrollbar-width:thin]"
      >
        {items.map(({ category, productCount, previewImage }, idx) => (
          <Link
            key={category.id}
            href={`/shop?category=${encodeURIComponent(category.slug)}`}
            className="group snap-start shrink-0 w-[235px] sm:w-[250px] bg-white border border-slate-200/90 rounded-lg overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-700/60 hover:shadow-md"
          >
            {previewImage ? (
              <div className="relative aspect-[16/10] w-full bg-slate-100 overflow-hidden">
                <SafeImage
                  src={previewImage}
                  alt={category.name}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
            ) : (
              <div className="aspect-[16/10] w-full bg-gradient-to-br from-slate-50 via-slate-100/80 to-teal-50/40 px-4 py-4 flex flex-col justify-between border-b border-slate-100">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="font-mono tabular-nums text-[11px]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <Layers className="w-4 h-4 text-teal-800/60" />
                </div>
                <p className="font-display text-2xl font-medium text-slate-700/85 tracking-tight">
                  {category.name
                    .split(/[\s&-]+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase() ?? '')
                    .join('')}
                </p>
              </div>
            )}

            <div className="p-4 flex-1 flex flex-col justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 group-hover:text-teal-800 transition-colors truncate">
                  {category.name}
                </h3>
                <p className="mt-1 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                  {category.description || `Explore the ${category.name} collection.`}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="font-mono tabular-nums">
                  {productCount} {productCount === 1 ? 'item' : 'items'}
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-teal-800 group-hover:translate-x-0.5 transition-transform">
                  Shop
                  <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
