'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Plus, ShoppingCart, Zap } from 'lucide-react';
import { formatMoney } from '@/lib/commission-engine';
import {
  getProductAttributeSummary,
  getProductColorSwatches,
  getProductPriceSummary,
  getProductSizeValues,
  getProductTotalStock,
  getProductType,
  isLightHexColor,
} from '@/lib/product-variants';
import { useApp } from '@/lib/store';
import {
  getCardRadiusClasses,
  getImageAspectClass,
  getStockProgressMetrics,
  resolveSectionDesign,
  type ResolvedProductDesign,
} from '@/lib/storefront-theme';
import { SafeImage } from './SafeImage';
import type { Product } from '@/lib/types';

interface ProductCardProps {
  product: Product;
  designOverride?: ResolvedProductDesign;
  previewMode?: boolean;
}

function formatSizeRangeLabel(sizes: string[]): string {
  if (sizes.length === 0) return '';
  if (sizes.length === 1) return sizes[0];
  const first = sizes[0];
  const last = sizes[sizes.length - 1];
  if (first.length <= 6 && last.length <= 6) {
    return `${first}–${last}`;
  }
  return `${sizes.length} sizes`;
}

export function ProductCard({ product, designOverride, previewMode = false }: ProductCardProps) {
  const router = useRouter();
  const { state, addToCart, setCartOpen, currency } = useApp();

  const design =
    designOverride ?? resolveSectionDesign(null, state.settings.storefrontTheme);
  const radius = getCardRadiusClasses(design.cardRadius);
  const imageAspectClass = getImageAspectClass(design.imageAspect);

  const isVariable = getProductType(product) === 'variable';
  const priceSummary = getProductPriceSummary(product);
  const totalStock = getProductTotalStock(product);
  const onSale = priceSummary.hasSale;
  const primaryCategory = state.categories.find((c) => product.categoryIds.includes(c.id));
  const outOfStock = totalStock <= 0;

  const colorSwatches = isVariable ? getProductColorSwatches(product) : [];
  const sizeValues = isVariable ? getProductSizeValues(product) : [];
  const attrSummary = isVariable ? getProductAttributeSummary(product) : '';
  const sizeRangeLabel = formatSizeRangeLabel(sizeValues);
  const stockMetrics = getStockProgressMetrics(totalStock, product.lowStockThreshold || 5);

  const handleBuyNow = () => {
    if (previewMode || outOfStock) return;
    if (isVariable) {
      router.push(`/product/${product.slug}`);
      return;
    }
    addToCart(product.id, 1);
    setCartOpen(false);
    router.push('/checkout');
  };

  const handleAddToCart = () => {
    if (previewMode || outOfStock) return;
    if (isVariable) {
      router.push(`/product/${product.slug}`);
      return;
    }
    addToCart(product.id, 1);
  };

  if (design.cardStyle === 'classic_minimal') {
    return (
      <article
        data-testid={`product-card-${product.id}`}
        style={{ backgroundColor: design.cardSurfaceColor }}
        className={`group h-full flex flex-col border border-slate-200/80 ${radius.card} overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md`}
      >
        <Link
          href={previewMode ? '#' : `/product/${product.slug}`}
          onClick={previewMode ? (e) => e.preventDefault() : undefined}
          className={`block relative ${imageAspectClass} w-full bg-slate-100 overflow-hidden`}
        >
          <SafeImage
            src={product.featuredImage}
            alt={product.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        <div className="p-4 sm:p-5 flex-1 flex flex-col">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span>{primaryCategory?.name ?? 'Collection'}</span>
            {isVariable && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {attrSummary ||
                    `${(product.variations ?? []).filter((v) => v.enabled).length} options`}
                </span>
              </>
            )}
            {onSale && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold" style={{ color: design.primaryColor }}>
                  Sale
                </span>
              </>
            )}
            {outOfStock && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-red-700 font-medium">Sold out</span>
              </>
            )}
          </div>

          <Link
            href={previewMode ? '#' : `/product/${product.slug}`}
            onClick={previewMode ? (e) => e.preventDefault() : undefined}
            className="mt-1.5 text-sm sm:text-base font-semibold text-slate-900 transition-colors leading-snug line-clamp-2"
          >
            {product.title}
          </Link>

          <p className="mt-1.5 text-xs sm:text-sm text-slate-600 line-clamp-2 flex-1">
            {product.shortDescription}
          </p>

          {isVariable && (colorSwatches.length > 0 || sizeRangeLabel) && (
            <div className="mt-3 flex items-center justify-between gap-2">
              {colorSwatches.length > 0 ? (
                <div
                  className="flex items-center gap-1.5"
                  aria-label={`Available colors for ${product.title}`}
                >
                  {colorSwatches.slice(0, 5).map((swatch) => {
                    const light = isLightHexColor(swatch.hex);
                    return (
                      <span
                        key={swatch.value}
                        title={swatch.value}
                        className={`w-3.5 h-3.5 rounded-full ${
                          light ? 'border border-slate-300' : 'border border-black/15'
                        } ${!swatch.inStock ? 'opacity-40' : ''}`}
                        style={{ backgroundColor: swatch.hex }}
                      />
                    );
                  })}
                </div>
              ) : (
                <span />
              )}
              {sizeRangeLabel && (
                <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap">
                  {sizeRangeLabel}
                </span>
              )}
            </div>
          )}

          <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
            <div className="flex items-baseline gap-2 font-mono tabular-nums min-w-0">
              {isVariable && priceSummary.isRange ? (
                <span className="text-sm font-semibold text-slate-900 truncate">
                  {formatMoney(priceSummary.minPrice, currency)} –{' '}
                  {formatMoney(priceSummary.maxPrice, currency)}
                </span>
              ) : (
                <>
                  <span className="text-[15px] font-semibold text-slate-900">
                    {formatMoney(priceSummary.minPrice, currency)}
                  </span>
                  {onSale && !isVariable && (
                    <span className="text-xs text-slate-400 line-through">
                      {formatMoney(product.regularPrice, currency)}
                    </span>
                  )}
                </>
              )}
            </div>

            {isVariable ? (
              <Link
                href={previewMode ? '#' : `/product/${product.slug}`}
                onClick={previewMode ? (e) => e.preventDefault() : undefined}
                style={{ borderColor: design.primaryColor, color: design.primaryColor }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border ${radius.button} transition-opacity hover:opacity-85 whitespace-nowrap shrink-0`}
              >
                Options
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <button
                type="button"
                disabled={outOfStock}
                onClick={handleAddToCart}
                aria-label={`Add ${product.title} to bag`}
                style={{
                  backgroundColor: design.primaryColor,
                  color: design.primaryTextColor,
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold ${radius.button} transition-opacity hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer`}
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }

  // Default: Commerce Dual-CTA Card (Green Reference Design)
  return (
    <article
      data-testid={`product-card-${product.id}`}
      style={{ backgroundColor: design.cardSurfaceColor }}
      className={`group h-full flex flex-col border border-slate-200/90 ${radius.card} overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md`}
    >
      {/* Clean Framed Product Photo */}
      <div className="p-2.5 pb-0">
        <Link
          href={previewMode ? '#' : `/product/${product.slug}`}
          onClick={previewMode ? (e) => e.preventDefault() : undefined}
          className={`block relative ${imageAspectClass} w-full bg-slate-100 ${radius.image} overflow-hidden`}
        >
          <SafeImage
            src={product.featuredImage}
            alt={product.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          />
        </Link>
      </div>

      {/* Product Body */}
      <div className="p-3 pt-2.5 flex-1 flex flex-col">
        {design.showCategoryBadge && primaryCategory && (
          <p
            className="text-[11px] font-medium truncate mb-0.5"
            style={{ color: design.primaryColor }}
          >
            {primaryCategory.name}
          </p>
        )}

        <Link
          href={previewMode ? '#' : `/product/${product.slug}`}
          onClick={previewMode ? (e) => e.preventDefault() : undefined}
          className="text-[13px] sm:text-[13.5px] font-medium text-slate-900 leading-[1.35] line-clamp-2 min-h-[2.35rem] hover:underline decoration-slate-400 underline-offset-2"
        >
          {product.title}
        </Link>

        {design.showDescription && product.shortDescription && (
          <p className="mt-1 text-xs text-slate-500 line-clamp-2 leading-relaxed">
            {product.shortDescription}
          </p>
        )}

        {/* Compact Color Swatches for Variable Products */}
        {isVariable && colorSwatches.length > 0 && (
          <div
            className="mt-2 flex items-center justify-between gap-2"
            aria-label={`Available colors for ${product.title}`}
          >
            <div className="flex items-center gap-1">
              {colorSwatches.slice(0, 5).map((swatch) => {
                const light = isLightHexColor(swatch.hex);
                return (
                  <Link
                    key={swatch.value}
                    href={
                      previewMode
                        ? '#'
                        : `/product/${product.slug}?color=${encodeURIComponent(swatch.value)}`
                    }
                    onClick={previewMode ? (e) => e.preventDefault() : undefined}
                    title={swatch.value}
                    aria-label={`View ${product.title} in ${swatch.value}`}
                    className={`w-3.5 h-3.5 rounded-full transition-transform hover:scale-125 ${
                      light ? 'border border-slate-300' : 'border border-black/15'
                    } ${!swatch.inStock ? 'opacity-40' : ''}`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                );
              })}
              {colorSwatches.length > 5 && (
                <span className="text-[10px] font-mono text-slate-500">
                  +{colorSwatches.length - 5}
                </span>
              )}
            </div>
            {sizeRangeLabel && (
              <span className="text-[10px] font-mono text-slate-500 whitespace-nowrap">
                {sizeRangeLabel}
              </span>
            )}
          </div>
        )}

        {/* Prominent Bold Price Row */}
        <div className="mt-2.5 flex items-baseline gap-1.5 flex-wrap tabular-nums">
          {isVariable && priceSummary.isRange ? (
            <span className="text-[15px] font-bold text-slate-950 tracking-tight">
              {formatMoney(priceSummary.minPrice, currency)}
              <span className="text-xs font-medium text-slate-500 ml-1">
                – {formatMoney(priceSummary.maxPrice, currency)}
              </span>
            </span>
          ) : (
            <>
              <span className="text-[15px] sm:text-base font-bold text-slate-950 tracking-tight">
                {formatMoney(priceSummary.minPrice, currency)}
              </span>
              {onSale && !isVariable && (
                <span className="text-[11px] font-mono text-slate-400 line-through">
                  {formatMoney(product.regularPrice, currency)}
                </span>
              )}
            </>
          )}
        </div>

        {/* Stock Availability & Demand Bar */}
        {design.showStockBar && (
          <div className="mt-2" data-testid={`product-stock-bar-${product.id}`}>
            <div className="flex items-center justify-between gap-1 text-[10px] font-semibold tracking-tight uppercase">
              <span className="text-slate-500 tabular-nums">
                AVAILABLE: {stockMetrics.available}
              </span>
              <span
                className="whitespace-nowrap"
                style={{
                  color: stockMetrics.tone === 'out' ? '#dc2626' : design.primaryColor,
                }}
              >
                {stockMetrics.demandLabel}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${stockMetrics.percent}%`,
                  backgroundColor: stockMetrics.tone === 'out' ? '#ef4444' : design.primaryColor,
                }}
              />
            </div>
          </div>
        )}

        {/* Dual Full-Width Action Buttons */}
        <div className="mt-auto pt-3 flex flex-col gap-1.5">
          {design.showBuyNow && (
            <button
              type="button"
              disabled={outOfStock}
              onClick={handleBuyNow}
              aria-label={`${design.buyNowLabel} ${product.title}`}
              style={{
                backgroundColor: design.primaryColor,
                color: design.primaryTextColor,
              }}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold ${radius.button} transition-all hover:brightness-95 active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer`}
            >
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>{design.buyNowLabel}</span>
            </button>
          )}

          <button
            type="button"
            disabled={outOfStock}
            onClick={handleAddToCart}
            aria-label={`${design.addToCartLabel} ${product.title}`}
            style={{
              borderColor: design.primaryColor,
              color: design.primaryColor,
              backgroundColor: design.cardSurfaceColor,
            }}
            className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold border ${radius.button} transition-colors hover:bg-emerald-50/60 active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer`}
          >
            <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
            <span>{isVariable ? 'Select Options' : design.addToCartLabel}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
