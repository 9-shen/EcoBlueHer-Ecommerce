'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import Markdown from 'react-markdown';
import { ArrowLeft, Check, Copy, Minus, Plus, Share2 } from 'lucide-react';
import { StorefrontShell } from '@/components/StorefrontShell';
import { ProductCard } from '@/components/ProductCard';
import { SafeImage } from '@/components/SafeImage';
import { BreadcrumbTrail } from '@/components/storefront/BreadcrumbTrail';
import {
  buildProductPageBreadcrumbs,
  formatCategoryPathLabel,
  getPrimaryProductCategory,
} from '@/lib/category-breadcrumbs';
import { formatMoney, getEffectiveProductPrice } from '@/lib/commission-engine';
import {
  findMatchingVariation,
  getDefaultVariationSelection,
  getEffectiveVariationPrice,
  getProductPriceSummary,
  getProductType,
} from '@/lib/product-variants';
import { useApp } from '@/lib/store';

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const { state, currentUser, addToCart, currency, showToast } = useApp();
  const [qty, setQty] = useState(1);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<'description' | 'specs'>('description');
  const [copiedLink, setCopiedLink] = useState(false);
  const [selectedAttrsOverride, setSelectedAttrsOverride] = useState<Record<string, string> | null>(
    null
  );

  const product = state.products.find((p) => p.slug === params.slug);

  const isVariable = product ? getProductType(product) === 'variable' : false;
  const variationAttributes = useMemo(
    () =>
      (product?.attributes ?? []).filter(
        (a) => a.usedForVariations && a.name.trim() && a.values.length > 0
      ),
    [product]
  );

  const defaultSelection = useMemo(
    () => (product ? getDefaultVariationSelection(product) : {}),
    [product]
  );

  const selectedAttributes = useMemo(
    () => ({ ...defaultSelection, ...(selectedAttrsOverride ?? {}) }),
    [defaultSelection, selectedAttrsOverride]
  );

  const matchedVariation = useMemo(() => {
    if (!product || !isVariable) return null;
    return findMatchingVariation(product, selectedAttributes);
  }, [product, isVariable, selectedAttributes]);

  if (!product) {
    return (
      <StorefrontShell>
        <div className="max-w-3xl mx-auto px-6 py-24 text-center">
          <h1 className="font-display text-2xl font-medium text-slate-900">Product not found</h1>
          <p className="mt-2 text-sm text-slate-600">
            This item may have been archived or moved.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-md"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Collection
          </Link>
        </div>
      </StorefrontShell>
    );
  }

  const gallery =
    product.galleryImages.length > 0 ? product.galleryImages : [product.featuredImage];
  const priceSummary = getProductPriceSummary(product);
  const displaySku = matchedVariation?.sku ?? product.sku;
  const displayStock = isVariable
    ? (matchedVariation?.stockQty ?? 0)
    : product.stockQty;
  const effectivePrice = matchedVariation
    ? getEffectiveVariationPrice(matchedVariation)
    : getEffectiveProductPrice(product);
  const compareAtPrice = matchedVariation ? matchedVariation.regularPrice : product.regularPrice;
  const onSale = matchedVariation
    ? matchedVariation.salePrice !== null &&
      matchedVariation.salePrice > 0 &&
      matchedVariation.salePrice < matchedVariation.regularPrice
    : product.salePrice !== null && product.salePrice < product.regularPrice;

  const primaryCat = getPrimaryProductCategory(state.categories, product);
  const primaryCatPath = primaryCat
    ? formatCategoryPathLabel(state.categories, primaryCat)
    : 'Studio Edition';
  const breadcrumbs = buildProductPageBreadcrumbs(state.categories, product);
  const related = state.products
    .filter((p) => p.id !== product.id && p.status === 'published')
    .slice(0, 3);

  const handleCopyAffiliateLink = () => {
    const code = currentUser?.referralCode ?? 'ATLAS-HQ';
    const url = `${window.location.origin}/product/${product.slug}?ref=${code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    showToast('Referral link copied to clipboard');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const canAddToBag = isVariable
    ? Boolean(matchedVariation && matchedVariation.enabled && matchedVariation.stockQty > 0)
    : product.stockQty > 0;

  return (
    <StorefrontShell>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <BreadcrumbTrail items={breadcrumbs} className="mb-8" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Gallery */}
          <div className="lg:col-span-7 space-y-4">
            <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
              <SafeImage
                src={matchedVariation?.image || gallery[activeImgIdx] || product.featuredImage}
                alt={product.title}
                className="w-full h-full object-cover"
              />
            </div>

            {gallery.length > 1 && (
              <div className="flex gap-3">
                {gallery.map((img, i) => (
                  <button
                    key={img + i}
                    type="button"
                    onClick={() => setActiveImgIdx(i)}
                    aria-label={`View image ${i + 1}`}
                    className={`w-24 aspect-[4/3] rounded-md overflow-hidden border cursor-pointer ${
                      activeImgIdx === i ? 'border-teal-800 ring-1 ring-teal-800' : 'border-slate-200'
                    }`}
                  >
                    <SafeImage src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Contiguous Purchase Module */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-slate-200 rounded-xl p-7">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{primaryCatPath}</span>
              <span aria-hidden="true">·</span>
              <span data-testid="product-detail-sku" className="font-mono">
                {displaySku}
              </span>
              <span aria-hidden="true">·</span>
              <span className={displayStock > 0 ? 'text-teal-800 font-medium' : 'text-red-700'}>
                {isVariable && !matchedVariation
                  ? 'Combination unavailable'
                  : displayStock > 0
                    ? `${displayStock} in stock`
                    : 'Out of stock'}
              </span>
            </div>

            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-medium text-slate-900 tracking-tight">
              {product.title}
            </h1>

            <div className="mt-4 flex items-baseline gap-3 font-mono tabular-nums">
              {isVariable && !matchedVariation && priceSummary.isRange ? (
                <span data-testid="product-detail-price" className="text-2xl font-semibold text-slate-900">
                  {formatMoney(priceSummary.minPrice, currency)} –{' '}
                  {formatMoney(priceSummary.maxPrice, currency)}
                </span>
              ) : (
                <>
                  <span data-testid="product-detail-price" className="text-2xl font-semibold text-slate-900">
                    {formatMoney(effectivePrice, currency)}
                  </span>
                  {onSale && (
                    <span className="text-sm text-slate-400 line-through">
                      {formatMoney(compareAtPrice, currency)}
                    </span>
                  )}
                </>
              )}
            </div>

            <p className="mt-4 text-sm text-slate-600 leading-relaxed">{product.shortDescription}</p>

            {/* Variable Product Attribute Selectors */}
            {isVariable && variationAttributes.length > 0 && (
              <div className="mt-6 pt-5 border-t border-slate-100 space-y-4">
                {variationAttributes.map((attr) => {
                  const activeValue = selectedAttributes[attr.name] ?? '';
                  return (
                    <div key={attr.id} className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{attr.name}</span>
                        <span className="font-mono text-slate-500">{activeValue}</span>
                      </div>
                      <div
                        role="group"
                        aria-label={`Select ${attr.name}`}
                        className="flex flex-wrap gap-2"
                      >
                        {attr.values.map((val) => {
                          const isSelected = activeValue === val;
                          return (
                            <button
                              key={val}
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => {
                                setSelectedAttrsOverride({
                                  ...selectedAttributes,
                                  [attr.name]: val,
                                });
                                setQty(1);
                              }}
                              className={`px-3.5 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                                isSelected
                                  ? 'border-teal-800 bg-teal-800 text-white'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                              }`}
                            >
                              {val}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Quantity + Add to Bag */}
            <div className="mt-6 flex items-center gap-3">
              <div className="inline-flex items-center border border-slate-200 rounded-md">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-3 text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 text-sm font-mono tabular-nums text-slate-900">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(Math.max(1, displayStock), q + 1))}
                  aria-label="Increase quantity"
                  className="p-3 text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={!canAddToBag}
                onClick={() => addToCart(product.id, qty, matchedVariation?.id)}
                className="flex-1 px-6 py-3 text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-50 rounded-md transition-colors cursor-pointer"
              >
                {canAddToBag
                  ? 'Add to Shopping Bag'
                  : isVariable && !matchedVariation
                    ? 'Option Unavailable'
                    : 'Out of Stock'}
              </button>
            </div>

            {/* Affiliate Partner Share */}
            {currentUser?.affiliateStatus === 'approved' && (
              <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between gap-3">
                <div className="text-xs text-slate-600">
                  <p className="font-medium text-slate-900">Affiliate Partner Link</p>
                  <p className="mt-0.5">
                    Earn{' '}
                    <span className="font-mono font-semibold text-teal-800">
                      {product.affiliateCommissionOverride != null &&
                      product.affiliateCommissionType === 'fixed'
                        ? formatMoney(product.affiliateCommissionOverride, currency)
                        : `${
                            product.affiliateCommissionOverride ??
                            currentUser.affiliateCommissionOverride ??
                            state.settings.affiliateDefaultRate
                          }%`}
                    </span>{' '}
                    on verified referrals
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyAffiliateLink}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer whitespace-nowrap"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-teal-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedLink ? 'Copied' : 'Copy Link'}
                </button>
              </div>
            )}

            {/* Tabs */}
            <div className="mt-7 pt-5 border-t border-slate-100">
              <div className="flex items-center gap-6 border-b border-slate-100 text-sm">
                <button
                  type="button"
                  onClick={() => setActiveTab('description')}
                  className={`pb-2.5 font-medium transition-colors cursor-pointer ${
                    activeTab === 'description'
                      ? 'text-slate-900 border-b-2 border-teal-800'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Story & Craft
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('specs')}
                  className={`pb-2.5 font-medium transition-colors cursor-pointer ${
                    activeTab === 'specs'
                      ? 'text-slate-900 border-b-2 border-teal-800'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Dimensions & Shipping
                </button>
              </div>

              {activeTab === 'description' ? (
                <div className="mt-4 text-sm text-slate-600 leading-relaxed prose prose-sm max-w-none">
                  <Markdown>{product.longDescription}</Markdown>
                </div>
              ) : (
                <dl className="mt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Dimensions</dt>
                    <dd className="font-mono text-slate-900">{product.dimensions}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Weight</dt>
                    <dd className="font-mono text-slate-900">{product.weightKg} kg</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Payment Methods</dt>
                    <dd className="text-slate-900">COD, Wire, YouCan Pay, PayPal</dd>
                  </div>
                </dl>
              )}
            </div>
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="mt-20 pt-12 border-t border-slate-200">
            <div className="flex items-center justify-between mb-8">
              <h2 className="font-display text-2xl font-medium text-slate-900">Related Objects</h2>
              <button
                type="button"
                onClick={handleCopyAffiliateLink}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                Share page
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>
    </StorefrontShell>
  );
}
