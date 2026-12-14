'use client';

import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import {
  getCarouselItemWidthClass,
  getGridColsClass,
  type ResolvedProductDesign,
} from '@/lib/storefront-theme';
import type { Product } from '@/lib/types';

interface ProductCollectionLayoutProps {
  products: Product[];
  design: ResolvedProductDesign;
  sectionLabel: string;
  testId?: string;
}

export function ProductCollectionLayout({
  products,
  design,
  sectionLabel,
  testId,
}: ProductCollectionLayoutProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollTrack = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(260, Math.floor(el.clientWidth * 0.78));
    el.scrollBy({ left: dir * distance, behavior: 'smooth' });
  };

  if (design.displayMode === 'carousel') {
    const cardWidthClass = getCarouselItemWidthClass(design.columns);

    return (
      <div className="relative mt-6" data-testid={testId} data-layout-mode="carousel">
        <div className="flex items-center justify-end gap-2 mb-3">
          <button
            type="button"
            onClick={() => scrollTrack(-1)}
            aria-label={`Scroll ${sectionLabel} left`}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-slate-400 hover:text-slate-950 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollTrack(1)}
            aria-label={`Scroll ${sectionLabel} right`}
            style={{ borderColor: design.primaryColor, color: design.primaryColor }}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white border hover:opacity-80 transition-opacity cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div
          ref={trackRef}
          className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth"
        >
          {products.map((product) => (
            <div key={product.id} className={`shrink-0 snap-start ${cardWidthClass}`}>
              <ProductCard product={product} designOverride={design} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid={testId}
      data-layout-mode="grid"
      className={`mt-6 grid ${getGridColsClass(design.columns)}`}
    >
      {products.map((product) => (
        <ProductCard key={product.id} product={product} designOverride={design} />
      ))}
    </div>
  );
}
