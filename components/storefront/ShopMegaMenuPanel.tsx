'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Grid2X2 } from 'lucide-react';
import { getMegaMenuGridClass, type ResolvedMegaMenuCategory } from '@/lib/mega-menu';
import type { ShopMegaMenuConfig } from '@/lib/types';
import { SafeImage } from '../SafeImage';

interface ShopMegaMenuPanelProps {
  config: ShopMegaMenuConfig;
  categories: ResolvedMegaMenuCategory[];
  primaryColor: string;
  onNavigate?: () => void;
  previewMode?: boolean;
}

export function ShopMegaMenuPanel({
  config,
  categories,
  primaryColor,
  onNavigate,
  previewMode = false,
}: ShopMegaMenuPanelProps) {
  const activePromos = config.showPromoCards
    ? config.promoCards.filter((card) => card.active).slice(0, 2)
    : [];
  const hasPromos = activePromos.length > 0;
  const gridClass = getMegaMenuGridClass(config.columns);

  const handleLinkClick = (e: React.MouseEvent) => {
    if (previewMode) {
      e.preventDefault();
      return;
    }
    onNavigate?.();
  };

  return (
    <div
      data-testid={previewMode ? 'cms-mega-menu-preview' : 'shop-mega-menu-panel'}
      className={
        previewMode
          ? 'w-full bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden'
          : 'w-full bg-white border-b border-slate-200 shadow-xl'
      }
    >
      <div className={previewMode ? 'p-5' : 'max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 py-7'}>
        {/* Top Row: Heading + Quick Links */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-5 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <Grid2X2 className="w-4 h-4 shrink-0" style={{ color: primaryColor }} />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              {config.heading}
            </h2>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              ({categories.length})
            </span>
          </div>

          <div className="flex items-center gap-5 text-xs font-semibold">
            <Link
              href="/categories"
              onClick={handleLinkClick}
              className="text-slate-600 hover:text-slate-900 transition-colors"
            >
              All Categories
            </Link>
            <Link
              href="/shop"
              onClick={handleLinkClick}
              style={{ color: primaryColor }}
              className="inline-flex items-center gap-1 hover:opacity-80 transition-opacity"
            >
              <span>{config.viewAllLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Main Content Grid: Categories + Optional Visual Featured Cards */}
        <div
          className={`grid grid-cols-1 gap-7 ${
            hasPromos ? 'lg:grid-cols-12' : ''
          }`}
        >
          {/* Categories Columns */}
          <div className={hasPromos ? 'lg:col-span-8' : 'w-full'}>
            {categories.length === 0 ? (
              <p className="text-sm text-slate-500 py-6">
                No visible categories configured yet.
              </p>
            ) : (
              <div className={`grid ${gridClass} gap-3.5`}>
                {categories.map(({ category, subcategories, productCount, thumbnail }) => (
                  <div
                    key={category.id}
                    className="group rounded-xl border border-slate-100 hover:border-slate-200 bg-slate-50/60 hover:bg-white p-3 transition-all flex items-start gap-3"
                  >
                    {config.showCategoryThumbnails && (
                      <Link
                        href={`/shop?category=${encodeURIComponent(category.slug)}`}
                        onClick={handleLinkClick}
                        className="w-12 h-12 rounded-lg overflow-hidden bg-slate-200 shrink-0 block"
                      >
                        {thumbnail ? (
                          <SafeImage
                            src={thumbnail}
                            alt={category.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-slate-500">
                            {category.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                      </Link>
                    )}

                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/shop?category=${encodeURIComponent(category.slug)}`}
                        onClick={handleLinkClick}
                        className="flex items-baseline justify-between gap-2 text-sm font-semibold text-slate-900 hover:text-emerald-700 transition-colors"
                      >
                        <span className="truncate">{category.name}</span>
                        {config.showProductCounts && (
                          <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                            {productCount}
                          </span>
                        )}
                      </Link>

                      {category.description && !config.showSubcategories && (
                        <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">
                          {category.description}
                        </p>
                      )}

                      {config.showSubcategories && subcategories.length > 0 ? (
                        <ul className="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-1 text-xs text-slate-500">
                          {subcategories.map((sub) => (
                            <li key={sub.id}>
                              <Link
                                href={`/shop?category=${encodeURIComponent(sub.slug)}`}
                                onClick={handleLinkClick}
                                className="hover:text-slate-900 hover:underline transition-colors"
                              >
                                {sub.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : category.description ? (
                        <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">
                          {category.description}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Visual Featured Promo Cards */}
          {hasPromos && (
            <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3.5 self-start">
              {activePromos.map((card) => (
                <Link
                  key={card.id}
                  href={card.href}
                  onClick={handleLinkClick}
                  className="group relative block rounded-xl overflow-hidden bg-slate-900 h-40"
                >
                  <SafeImage
                    src={card.image}
                    alt={card.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  {/* Scrim overlay for crisp text legibility */}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-slate-950/10" />
                  <div className="absolute inset-0 p-4 flex flex-col justify-end">
                    <p className="text-sm font-semibold text-white leading-snug">
                      {card.title}
                    </p>
                    {card.subtitle && (
                      <p className="mt-0.5 text-xs text-slate-200 line-clamp-2">
                        {card.subtitle}
                      </p>
                    )}
                    <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 group-hover:text-emerald-200 transition-colors">
                      <span>{card.ctaLabel || 'Explore'}</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
