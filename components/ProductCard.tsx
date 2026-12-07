'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Plus } from 'lucide-react';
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
import { SafeImage } from './SafeImage';
import type { Product } from '@/lib/types';

interface ProductCardProps {
  product: Product;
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

export function ProductCard({ product }: ProductCardProps) {
  const { state, addToCart, currency } = useApp();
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

  return (
    <article className="group flex flex-col bg-white border border-slate-200/80 rounded-lg overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <Link
        href={`/product/${product.slug}`}
        className="block relative aspect-[4/3] w-full bg-slate-100 overflow-hidden"
      >
        <SafeImage
          src={product.featuredImage}
          alt={product.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </Link>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
          <span>{primaryCategory?.name ?? 'Collection'}</span>
          {isVariable && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {attrSummary || `${(product.variations ?? []).filter((v) => v.enabled).length} options`}
              </span>
            </>
          )}
          {onSale && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-teal-800 font-medium">Sale</span>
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
          href={`/product/${product.slug}`}
          className="mt-1.5 text-base font-semibold text-slate-900 group-hover:text-teal-800 transition-colors leading-snug"
        >
          {product.title}
        </Link>

        <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 flex-1">
          {product.shortDescription}
        </p>

        {/* Variable Swatch & Size Preview Strip */}
        {isVariable && (colorSwatches.length > 0 || sizeRangeLabel) && (
          <div className="mt-3 flex items-center justify-between gap-2">
            {colorSwatches.length > 0 ? (
              <div className="flex items-center gap-1.5" aria-label={`Available colors for ${product.title}`}>
                {colorSwatches.slice(0, 5).map((swatch) => {
                  const light = isLightHexColor(swatch.hex);
                  return (
                    <Link
                      key={swatch.value}
                      href={`/product/${product.slug}?color=${encodeURIComponent(swatch.value)}`}
                      title={`${swatch.value}${swatch.inStock ? '' : ' (Out of stock)'}`}
                      aria-label={`View ${product.title} in ${swatch.value}`}
                      className={`w-4 h-4 rounded-full transition-transform hover:scale-125 ${
                        light ? 'border border-slate-300' : 'border border-black/15'
                      } ${!swatch.inStock ? 'opacity-40' : ''}`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  );
                })}
                {colorSwatches.length > 5 && (
                  <span className="text-[11px] font-mono text-slate-500">
                    +{colorSwatches.length - 5}
                  </span>
                )}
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

        <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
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
              href={`/product/${product.slug}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 border border-slate-200 hover:border-teal-800 hover:bg-teal-800 hover:text-white rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Options
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : (
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => addToCart(product.id, 1)}
              aria-label={`Add ${product.title} to bag`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 border border-slate-200 hover:border-teal-800 hover:bg-teal-800 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
