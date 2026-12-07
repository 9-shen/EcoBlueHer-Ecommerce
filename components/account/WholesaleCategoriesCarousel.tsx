'use client';

import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Grid2x2, Layers, Search, X } from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import {
  WHOLESALE_CAROUSEL_VISIBLE,
  type WholesaleCategoryCardItem,
} from '@/lib/wholesale-pricing';

interface WholesaleCategoriesCarouselProps {
  carouselItems: WholesaleCategoryCardItem[];
  allCategoryItems: WholesaleCategoryCardItem[];
  totalWholesaleCount: number;
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
}

export function WholesaleCategoriesCarousel({
  carouselItems,
  allCategoryItems,
  totalWholesaleCount,
  selectedCategoryId,
  onSelectCategory,
}: WholesaleCategoriesCarouselProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [slideIndex, setSlideIndex] = useState(0); // 0 = items 1-5, 1 = items 6-10
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [directoryFilter, setDirectoryFilter] = useState('');

  const totalSlides = Math.max(1, Math.ceil(carouselItems.length / WHOLESALE_CAROUSEL_VISIBLE));

  const selectedCategoryEntry = useMemo(
    () => allCategoryItems.find((item) => item.category.id === selectedCategoryId) ?? null,
    [allCategoryItems, selectedCategoryId]
  );

  const filteredDirectory = useMemo(() => {
    const q = directoryFilter.trim().toLowerCase();
    if (!q) return allCategoryItems;
    return allCategoryItems.filter(
      ({ category }) =>
        category.name.toLowerCase().includes(q) || category.slug.toLowerCase().includes(q)
    );
  }, [allCategoryItems, directoryFilter]);

  const scrollToSlide = (nextSlide: number) => {
    const clamped = Math.max(0, Math.min(totalSlides - 1, nextSlide));
    setSlideIndex(clamped);
    const el = trackRef.current;
    if (!el) return;
    const targetLeft = clamped === 0 ? 0 : el.scrollWidth - el.clientWidth;
    el.scrollTo({ left: targetLeft, behavior: 'smooth' });
  };

  const handleTrackScroll = () => {
    const el = trackRef.current;
    if (!el || totalSlides <= 1) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) return;
    setSlideIndex(el.scrollLeft > maxScroll * 0.45 ? 1 : 0);
  };

  const handlePickCategory = (categoryId: string) => {
    const nextId = selectedCategoryId === categoryId ? 'all' : categoryId;
    onSelectCategory(nextId);
    if (showAllCategories) {
      setShowAllCategories(false);
      setDirectoryFilter('');
    }
  };

  return (
    <section
      aria-label="Wholesale categories carousel"
      className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3.5"
    >
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-xs font-semibold text-slate-900 whitespace-nowrap">
            Categories
          </h2>
          <button
            type="button"
            onClick={() => {
              onSelectCategory('all');
              setShowAllCategories(false);
            }}
            className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
              selectedCategoryId === 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-400 hover:text-slate-900'
            }`}
          >
            All ({totalWholesaleCount})
          </button>
          {selectedCategoryEntry && (
            <span className="inline-flex items-center gap-1 text-xs text-teal-800 font-medium truncate">
              <span className="truncate">Selected: {selectedCategoryEntry.category.name}</span>
              <button
                type="button"
                aria-label="Clear category filter"
                onClick={() => onSelectCategory('all')}
                className="p-0.5 text-slate-400 hover:text-slate-900 cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!showAllCategories && totalSlides > 1 && (
            <div className="flex items-center gap-1.5">
              <span className="hidden sm:inline text-[11px] font-mono tabular-nums text-slate-400 mr-0.5">
                {slideIndex === 0
                  ? `1–${Math.min(WHOLESALE_CAROUSEL_VISIBLE, carouselItems.length)}`
                  : `${WHOLESALE_CAROUSEL_VISIBLE + 1}–${carouselItems.length}`}{' '}
                / {carouselItems.length}
              </span>
              <div className="inline-flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => scrollToSlide(slideIndex - 1)}
                  disabled={slideIndex === 0}
                  aria-label="Previous wholesale categories"
                  className="p-1.5 text-slate-600 hover:text-slate-950 hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSlide(slideIndex + 1)}
                  disabled={slideIndex >= totalSlides - 1}
                  aria-label="Next wholesale categories"
                  className="p-1.5 text-slate-600 hover:text-slate-950 hover:bg-slate-50 border-l border-slate-200 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowAllCategories((prev) => !prev)}
            aria-expanded={showAllCategories}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              showAllCategories
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400 hover:text-slate-900'
            }`}
          >
            <Grid2x2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              {showAllCategories
                ? 'Back to carousel'
                : `View all categories (${allCategoryItems.length})`}
            </span>
          </button>
        </div>
      </div>

      {/* Mode A: 5-Visible Horizontal Carousel (Scrollable up to 10 Categories) */}
      {!showAllCategories ? (
        <div
          ref={trackRef}
          onScroll={handleTrackScroll}
          data-testid="wholesale-categories-carousel-track"
          className="flex gap-2.5 overflow-x-auto pb-1.5 scroll-smooth snap-x snap-mandatory [scrollbar-width:thin]"
        >
          {carouselItems.map(({ category, productCount, previewImage }) => {
            const active = selectedCategoryId === category.id;
            const initials = category.name
              .split(/[\s&-]+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() ?? '')
              .join('');

            return (
              <button
                key={category.id}
                type="button"
                data-testid="wholesale-category-slide"
                aria-pressed={active}
                onClick={() => handlePickCategory(category.id)}
                className={`group snap-start shrink-0 w-[calc((100%-10px)/2)] sm:w-[calc((100%-20px)/3)] md:w-[calc((100%-40px)/5)] text-left rounded-xl border overflow-hidden transition-all duration-200 cursor-pointer flex flex-col ${
                  active
                    ? 'border-teal-800 ring-1 ring-teal-800 bg-teal-50/30'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="relative aspect-[16/10] w-full bg-slate-100 overflow-hidden">
                  {previewImage ? (
                    <SafeImage
                      src={previewImage}
                      alt={category.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-50 via-slate-100 to-teal-50/40 flex items-center justify-between px-2.5 py-2">
                      <span className="font-display text-sm font-medium text-slate-600">
                        {initials || 'CAT'}
                      </span>
                      <Layers className="w-3.5 h-3.5 text-teal-800/50" />
                    </div>
                  )}
                </div>
                <div className="p-2.5 space-y-0.5">
                  <p
                    className={`text-xs font-semibold truncate ${
                      active ? 'text-teal-900' : 'text-slate-900 group-hover:text-teal-800'
                    }`}
                  >
                    {category.name}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500">
                    {productCount} {productCount === 1 ? 'item' : 'items'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        /* Mode B: View All Categories Inline Directory */
        <div
          data-testid="wholesale-all-categories-panel"
          className="pt-1 space-y-3 border-t border-slate-100"
        >
          <div className="relative max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={directoryFilter}
              onChange={(e) => setDirectoryFilter(e.target.value)}
              placeholder={`Filter all ${allCategoryItems.length} categories...`}
              aria-label="Filter all wholesale categories"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-700"
            />
          </div>

          {filteredDirectory.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              No categories match &ldquo;{directoryFilter}&rdquo;.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
              {filteredDirectory.map(({ category, productCount, previewImage }) => {
                const active = selectedCategoryId === category.id;
                return (
                  <button
                    key={category.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handlePickCategory(category.id)}
                    className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-teal-800 bg-teal-50/40'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-100 shrink-0 flex items-center justify-center">
                      {previewImage ? (
                        <SafeImage
                          src={previewImage}
                          alt={category.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Layers className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {category.name}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500">
                        {productCount} {productCount === 1 ? 'item' : 'items'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
