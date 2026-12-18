'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ImagePlus,
  Settings,
  Trash2,
  Upload,
} from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { type MediaLibraryItem } from '@/components/admin/DescriptionImageModal';
import { RichTextEditor } from '@/components/admin/RichTextEditor';
import { SearchableCategorySelect } from '@/components/admin/SearchableCategorySelect';
import { VariableProductPanel } from '@/components/admin/VariableProductPanel';
import {
  DEFAULT_MAX_UPLOAD_MB,
  MAX_GALLERY_PHOTOS,
  validateGallerySelection,
  validateImageFile,
} from '@/lib/product-media';
import {
  formatAffiliateCommissionLabel,
  formatMoney,
  getAffiliateDefaultCommissionType,
} from '@/lib/commission-engine';
import { getProductPriceSummary, getProductType } from '@/lib/product-variants';
import {
  calculateAffiliatePayoutPreview,
  DEFAULT_WHOLESALE_MIN_ORDER_QTY,
} from '@/lib/wholesale-pricing';
import { useApp } from '@/lib/store';
import type {
  CommissionValueType,
  Product,
  ProductAttribute,
  ProductType,
  ProductVariation,
} from '@/lib/types';

interface ProductFormProps {
  existingProduct?: Product | null;
}

type AffiliateMode = 'default' | CommissionValueType;

const STUDIO_FALLBACK_IMAGES = [
  { label: 'Brass Table Lamp', url: '/images/product_brass_lantern_1796159224595.jpg' },
  { label: 'Botanical Serum', url: '/images/product_argan_elixir_1796159224674.jpg' },
  { label: 'Mineral Ceramic Vase', url: '/images/product_zellige_vase_1796159225605.jpg' },
  { label: 'Atlas Wool Throw', url: '/images/product_atlas_rug_1796159225924.jpg' },
  { label: 'Cedar & Saffron Candle', url: '/images/product_oud_candle_1796159227161.jpg' },
];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export function ProductForm({ existingProduct = null }: ProductFormProps) {
  const router = useRouter();
  const { state, currency, saveProduct } = useApp();

  const maxUploadMb = state.settings.maxImageUploadSizeMb || DEFAULT_MAX_UPLOAD_MB;

  const [productType, setProductType] = useState<ProductType>(() =>
    existingProduct ? getProductType(existingProduct) : 'simple'
  );
  const [attributes, setAttributes] = useState<ProductAttribute[]>(
    () => existingProduct?.attributes ?? []
  );
  const [variations, setVariations] = useState<ProductVariation[]>(
    () => existingProduct?.variations ?? []
  );

  const [title, setTitle] = useState(existingProduct?.title ?? '');
  const [sku, setSku] = useState(
    () => existingProduct?.sku ?? `DA-${String(101 + state.products.length).padStart(3, '0')}`
  );
  const [regularPrice, setRegularPrice] = useState(
    existingProduct ? String(existingProduct.regularPrice) : '650'
  );
  const [salePrice, setSalePrice] = useState(
    existingProduct?.salePrice != null ? String(existingProduct.salePrice) : ''
  );
  const [stockQty, setStockQty] = useState(
    existingProduct ? String(existingProduct.stockQty) : '15'
  );
  const [wholesalePrice, setWholesalePrice] = useState(
    existingProduct?.wholesalePrice != null ? String(existingProduct.wholesalePrice) : ''
  );
  const defaultWsMinQty = Math.max(
    1,
    Math.floor(state.settings.wholesaleMinOrderQty || DEFAULT_WHOLESALE_MIN_ORDER_QTY)
  );
  const [wholesaleMinQty, setWholesaleMinQty] = useState(
    String(existingProduct?.wholesaleMinQty ?? defaultWsMinQty)
  );
  const [categoryId, setCategoryId] = useState(
    existingProduct?.categoryIds[0] ?? state.categories[0]?.id ?? ''
  );
  const [status, setStatus] = useState<Product['status']>(
    existingProduct?.status ?? 'published'
  );
  const [shortDescription, setShortDescription] = useState(
    existingProduct?.shortDescription ?? ''
  );
  const [longDescription, setLongDescription] = useState(
    existingProduct?.longDescription ?? ''
  );

  // Affiliate commission / price (store default, percentage, or fixed MAD)
  const initialAffMode: AffiliateMode =
    existingProduct?.affiliateCommissionOverride != null
      ? (existingProduct.affiliateCommissionType ?? 'percentage')
      : 'default';
  const [affiliateMode, setAffiliateMode] = useState<AffiliateMode>(initialAffMode);
  const [affiliateValue, setAffiliateValue] = useState(
    existingProduct?.affiliateCommissionOverride != null
      ? String(existingProduct.affiliateCommissionOverride)
      : ''
  );
  const [mlmExcluded, setMlmExcluded] = useState(Boolean(existingProduct?.mlmExcluded));

  // Media: Featured image + up to 3 gallery photos
  const [featuredImage, setFeaturedImage] = useState(
    existingProduct?.featuredImage ?? ''
  );
  const [featuredError, setFeaturedError] = useState('');
  const [galleryImages, setGalleryImages] = useState<string[]>(() => {
    if (!existingProduct) return [];
    const extras = existingProduct.galleryImages.filter(
      (img) => img && img !== existingProduct.featuredImage
    );
    return extras.slice(0, MAX_GALLERY_PHOTOS);
  });
  const [galleryErrors, setGalleryErrors] = useState<string[]>([]);
  const [formError, setFormError] = useState('');

  const featuredInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const descriptionMediaLibrary = useMemo<MediaLibraryItem[]>(() => {
    const items: MediaLibraryItem[] = [];
    if (featuredImage) {
      items.push({ label: 'Featured Image', url: featuredImage, group: 'Product' });
    }
    galleryImages.forEach((url, idx) => {
      if (url) {
        items.push({ label: `Gallery Photo ${idx + 1}`, url, group: 'Product' });
      }
    });
    variations.forEach((v) => {
      if (v.enabled && v.image) {
        items.push({ label: `Variation ${v.sku || v.id}`, url: v.image, group: 'Product' });
      }
    });
    STUDIO_FALLBACK_IMAGES.forEach((img) => {
      items.push({ label: img.label, url: img.url, group: 'Studio' });
    });
    return items;
  }, [featuredImage, galleryImages, variations]);

  const handleFeaturedFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFeaturedError('');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const check = validateImageFile(file, maxUploadMb);
    if (!check.ok) {
      setFeaturedError(check.error);
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setFeaturedImage(dataUrl);
    } catch {
      setFeaturedError('Could not load the selected image file. Please try another photo.');
    }
  };

  const handleGalleryFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setGalleryErrors([]);
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const { accepted, errors } = validateGallerySelection({
      existingCount: galleryImages.length,
      incomingFiles: files,
      maxSizeMb: maxUploadMb,
      maxGallery: MAX_GALLERY_PHOTOS,
    });

    if (errors.length > 0) {
      setGalleryErrors(errors);
    }

    if (accepted.length === 0) return;

    try {
      const dataUrls = await Promise.all(accepted.map((file) => readFileAsDataUrl(file)));
      setGalleryImages((prev) => [...prev, ...dataUrls].slice(0, MAX_GALLERY_PHOTOS));
    } catch {
      setGalleryErrors((prev) => [...prev, 'One or more gallery images failed to read.']);
    }
  };

  const removeGalleryPhoto = (idx: number) => {
    setGalleryImages((prev) => prev.filter((_, i) => i !== idx));
    setGalleryErrors([]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError('Please enter a product title.');
      return;
    }

    let regPriceNum = Number(regularPrice);
    let salePriceNum = salePrice.trim() ? Number(salePrice) : null;

    if (productType === 'simple') {
      if (!Number.isFinite(regPriceNum) || regPriceNum <= 0) {
        setFormError('Regular price must be greater than 0.');
        return;
      }
      if (salePriceNum !== null && (salePriceNum < 0 || salePriceNum >= regPriceNum)) {
        setFormError('Sale price must be lower than the regular price.');
        return;
      }
    } else {
      if (variations.length === 0) {
        setFormError(
          'Variable products require at least one variation. Define attributes and click "Generate all variations".'
        );
        return;
      }
      const invalidVar = variations.find(
        (v) =>
          v.enabled &&
          (!Number.isFinite(v.regularPrice) ||
            v.regularPrice <= 0 ||
            (v.salePrice !== null && (v.salePrice < 0 || v.salePrice >= v.regularPrice)))
      );
      if (invalidVar) {
        setFormError(
          `Variation "${invalidVar.sku}" must have a regular price above 0 and a sale price lower than its regular price.`
        );
        return;
      }
      if (!Number.isFinite(regPriceNum) || regPriceNum <= 0) {
        regPriceNum = variations[0].regularPrice;
      }
      salePriceNum = null;
    }

    let wholesalePriceNum: number | null = null;
    if (wholesalePrice.trim()) {
      const parsedWs = Number(wholesalePrice);
      if (!Number.isFinite(parsedWs) || parsedWs <= 0) {
        setFormError('Wholesale price must be greater than 0 when provided.');
        return;
      }
      if (productType === 'simple' && parsedWs >= regPriceNum) {
        setFormError('Wholesale price must be lower than the regular storefront price.');
        return;
      }
      wholesalePriceNum = parsedWs;
    }

    const parsedWsMinQty = Math.max(
      1,
      Math.round(Number(wholesaleMinQty) || defaultWsMinQty)
    );

    let affiliateOverrideNum: number | null = null;
    let affiliateType: CommissionValueType | undefined = undefined;
    if (affiliateMode !== 'default') {
      const parsed = Number(affiliateValue);
      if (!Number.isFinite(parsed) || parsed < 0) {
        setFormError('Please enter a valid Affiliate price/commission value.');
        return;
      }
      if (affiliateMode === 'percentage' && parsed > 100) {
        setFormError('Affiliate percentage cannot exceed 100%.');
        return;
      }
      affiliateOverrideNum = parsed;
      affiliateType = affiliateMode;
    }

    const cleanSlug =
      existingProduct?.slug ??
      cleanTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

    const resolvedFeatured = featuredImage || STUDIO_FALLBACK_IMAGES[0].url;
    const combinedGallery = [resolvedFeatured, ...galleryImages.filter((img) => img !== resolvedFeatured)].slice(
      0,
      MAX_GALLERY_PHOTOS + 1
    );

    saveProduct({
      id: existingProduct?.id,
      productType,
      title: cleanTitle,
      slug: cleanSlug || `product-${Date.now()}`,
      shortDescription: shortDescription.trim() || 'Handcrafted ecoblueher studio edition.',
      longDescription:
        longDescription.trim() || shortDescription.trim() || 'Crafted in Morocco.',
      sku: sku.trim() || `DA-${Date.now().toString().slice(-4)}`,
      regularPrice: regPriceNum,
      salePrice: salePriceNum,
      wholesalePrice: wholesalePriceNum,
      wholesaleMinQty: parsedWsMinQty,
      stockQty: Math.max(0, Number(stockQty) || 0),
      lowStockThreshold: existingProduct?.lowStockThreshold ?? 4,
      featuredImage: resolvedFeatured,
      galleryImages: combinedGallery,
      categoryIds: categoryId ? [categoryId] : [],
      tags: existingProduct?.tags ?? ['studio'],
      weightKg: existingProduct?.weightKg ?? 1.2,
      dimensions: existingProduct?.dimensions ?? '18 × 18 × 24 cm',
      status,
      attributes: productType === 'variable' ? attributes : [],
      variations: productType === 'variable' ? variations : [],
      affiliateCommissionOverride: affiliateOverrideNum,
      affiliateCommissionType: affiliateType,
      mlmExcluded,
      featured: existingProduct?.featured ?? true,
    });

    router.push('/admin/products');
  };

  // Live preview base storefront price for Affiliate & Wholesale readouts
  const liveStorefrontBasePrice = (() => {
    if (productType === 'variable' && variations.length > 0) {
      return getProductPriceSummary({
        productType: 'variable',
        regularPrice: Number(regularPrice) || 0,
        salePrice: salePrice.trim() ? Number(salePrice) : null,
        variations,
      }).minPrice;
    }
    const reg = Number(regularPrice) || 0;
    const sale = salePrice.trim() ? Number(salePrice) : null;
    if (sale !== null && sale > 0 && sale < reg) return sale;
    return reg;
  })();

  const storeDefaultAffiliateType = getAffiliateDefaultCommissionType(state.settings);
  const storeDefaultAffiliateLabel = formatAffiliateCommissionLabel(
    state.settings.affiliateDefaultRate,
    storeDefaultAffiliateType,
    currency
  );

  const affiliatePreview = calculateAffiliatePayoutPreview({
    basePrice: liveStorefrontBasePrice,
    mode: affiliateMode,
    value: affiliateValue.trim() ? Number(affiliateValue) : null,
    storeDefaultRate: state.settings.affiliateDefaultRate,
    storeDefaultType: storeDefaultAffiliateType,
  });

  const parsedWholesalePreview = wholesalePrice.trim() ? Number(wholesalePrice) : null;
  const wholesaleSavingsPct =
    parsedWholesalePreview !== null &&
    Number.isFinite(parsedWholesalePreview) &&
    parsedWholesalePreview > 0 &&
    liveStorefrontBasePrice > parsedWholesalePreview
      ? Math.round(
          ((liveStorefrontBasePrice - parsedWholesalePreview) / liveStorefrontBasePrice) * 100
        )
      : 0;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Products
          </Link>
          <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
            {existingProduct ? `Edit Product — ${existingProduct.title}` : 'Add New Product'}
          </h1>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/admin/products"
            className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md whitespace-nowrap"
          >
            Cancel
          </Link>
          <button
            type="submit"
            className="px-5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer whitespace-nowrap"
          >
            {existingProduct ? 'Save Changes' : 'Publish Product'}
          </button>
        </div>
      </div>

      {formError && (
        <div
          role="alert"
          className="flex items-center gap-2 px-4 py-3 text-xs font-medium text-red-800 dark:text-red-200 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {/* Main Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Primary Editor Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* General Info */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Product Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="prod-title"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Product Title *
                </label>
                <input
                  id="prod-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Safi Cobalt Ceramic Bowl"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label
                  htmlFor="prod-sku"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  SKU *
                </label>
                <input
                  id="prod-sku"
                  type="text"
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="prod-short"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Short Description
              </label>
              <input
                id="prod-short"
                type="text"
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="Concise one-line studio summary shown on catalog cards"
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label
                htmlFor="prod-long-desc"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Long Description
              </label>
              <RichTextEditor
                id="prod-long-desc"
                value={longDescription}
                onChange={setLongDescription}
                maxUploadMb={maxUploadMb}
                mediaLibrary={descriptionMediaLibrary}
              />
            </div>
          </section>

          {/* WooCommerce-style Product Data (Simple vs Variable) */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Product Data
                </h2>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  —
                </span>
                <label htmlFor="prod-type" className="sr-only">
                  Product Type
                </label>
                <select
                  id="prod-type"
                  aria-label="Product Type"
                  value={productType}
                  onChange={(e) => setProductType(e.target.value as ProductType)}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  <option value="simple">Simple product</option>
                  <option value="variable">Variable product</option>
                </select>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {productType === 'simple'
                  ? 'Single SKU, price, and inventory quantity.'
                  : 'Multiple options with per-variation SKU, price, and stock.'}
              </p>
            </div>

            {productType === 'simple' ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Public storefront pricing — visible to all visitors on the shop and product pages.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="prod-price"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Normal / Regular Price (MAD) *
                    </label>
                    <input
                      id="prod-price"
                      type="number"
                      required
                      min="1"
                      step="0.01"
                      value={regularPrice}
                      onChange={(e) => setRegularPrice(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="prod-sale"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Sale Price (Optional)
                    </label>
                    <input
                      id="prod-sale"
                      type="number"
                      min="0"
                      step="0.01"
                      value={salePrice}
                      onChange={(e) => setSalePrice(e.target.value)}
                      placeholder="None"
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="prod-stock"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Stock Quantity *
                    </label>
                    <input
                      id="prod-stock"
                      type="number"
                      required
                      min="0"
                      value={stockQty}
                      onChange={(e) => setStockQty(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <VariableProductPanel
                baseSku={sku}
                defaultRegularPrice={Number(regularPrice) || 650}
                defaultSalePrice={salePrice.trim() ? Number(salePrice) : null}
                defaultStockQty={Math.max(0, Number(stockQty) || 10)}
                currency={currency}
                galleryImages={[featuredImage, ...galleryImages].filter(Boolean)}
                attributes={attributes}
                variations={variations}
                onAttributesChange={setAttributes}
                onVariationsChange={setVariations}
              />
            )}
          </section>

          {/* Wholesale Pricing (Customer Dashboard Wholesale Tab) */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Wholesale Pricing
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Shown exclusively inside the Customer Dashboard Wholesale tab across all categories.
                  Wholesale orders require at least 5 products in total.
                </p>
              </div>
              {parsedWholesalePreview !== null && parsedWholesalePreview > 0 && (
                <span className="text-xs font-mono tabular-nums font-medium text-teal-800 dark:text-teal-400 whitespace-nowrap">
                  {formatMoney(parsedWholesalePreview, currency)} / unit
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="prod-wholesale-price"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Wholesale Price (MAD)
                </label>
                <input
                  id="prod-wholesale-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={wholesalePrice}
                  onChange={(e) => setWholesalePrice(e.target.value)}
                  placeholder="Leave empty to exclude from Wholesale"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
                {parsedWholesalePreview !== null && parsedWholesalePreview > 0 ? (
                  <p className="mt-1.5 text-[11px] text-teal-800 dark:text-teal-400 font-mono tabular-nums">
                    {wholesaleSavingsPct > 0
                      ? `${wholesaleSavingsPct}% below storefront price (${formatMoney(liveStorefrontBasePrice, currency)})`
                      : `Visible in Customer Wholesale tab at ${formatMoney(parsedWholesalePreview, currency)}`}
                  </p>
                ) : (
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Optional — add a wholesale price to list this product in the Customer Wholesale portal.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="prod-wholesale-min-qty"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Wholesale Min Order Rule (Total Products)
                </label>
                <input
                  id="prod-wholesale-min-qty"
                  type="number"
                  min="1"
                  step="1"
                  value={wholesaleMinQty}
                  onChange={(e) => setWholesaleMinQty(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Default: 5 products minimum total across the customer&apos;s wholesale order.
                </p>
              </div>
            </div>
          </section>

          {/* Affiliate Price & Referral Commission Rules */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Affiliate Price &amp; Referral Commission
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Use the store default ({storeDefaultAffiliateLabel}) or set a custom
                  percentage or fixed MAD affiliate payout per sold unit.
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                Payout: {formatMoney(affiliatePreview.payoutPerUnit, currency)} / unit
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="prod-aff-mode"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Affiliate Price Mode
                </label>
                <select
                  id="prod-aff-mode"
                  value={affiliateMode}
                  onChange={(e) => {
                    const next = e.target.value as AffiliateMode;
                    setAffiliateMode(next);
                    if (next === 'default') {
                      setAffiliateValue('');
                    } else if (!affiliateValue) {
                      setAffiliateValue(next === 'percentage' ? '10' : '50');
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                >
                  <option value="default">
                    Store Default ({storeDefaultAffiliateLabel})
                  </option>
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (MAD / unit)</option>
                </select>
              </div>

              {affiliateMode !== 'default' && (
                <div>
                  <label
                    htmlFor="prod-aff-val"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    {affiliateMode === 'percentage'
                      ? 'Affiliate Percentage (%)'
                      : 'Fixed Affiliate Amount (MAD)'}
                  </label>
                  <input
                    id="prod-aff-val"
                    type="number"
                    min="0"
                    max={affiliateMode === 'percentage' ? 100 : undefined}
                    step="0.5"
                    required
                    value={affiliateValue}
                    onChange={(e) => setAffiliateValue(e.target.value)}
                    placeholder={affiliateMode === 'percentage' ? '12' : '75'}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
              <span>
                {affiliatePreview.label} · Based on storefront price{' '}
                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-200">
                  {formatMoney(liveStorefrontBasePrice, currency)}
                </span>
              </span>
              <span className="font-mono tabular-nums text-teal-800 dark:text-teal-400 font-medium">
                {formatMoney(affiliatePreview.payoutPerUnit, currency)} ({affiliatePreview.effectivePercent}%)
              </span>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={mlmExcluded}
                onChange={(e) => setMlmExcluded(e.target.checked)}
                className="rounded border-slate-300"
              />
              Exclude this product from the Referral Program commission pool
            </label>
          </section>
        </div>

        {/* Right Sidebar: Organization & Media Uploads */}
        <div className="lg:col-span-4 space-y-6">
          {/* Status & Searchable Category */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Organization & Status
            </h2>

            <div>
              <label
                htmlFor="prod-status"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Status
              </label>
              <select
                id="prod-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as Product['status'])}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="private">Private</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="prod-category"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Category
              </label>
              <SearchableCategorySelect
                id="prod-category"
                categories={state.categories}
                value={categoryId}
                onChange={setCategoryId}
              />
            </div>
          </section>

          {/* Featured Image Upload */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Featured Image
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                  Max upload: {maxUploadMb} MB
                </p>
              </div>
              <Link
                href="/admin/settings"
                title="Configure upload limit in Store Settings"
                className="inline-flex items-center gap-1 text-[11px] text-teal-800 dark:text-teal-400 hover:underline whitespace-nowrap"
              >
                <Settings className="w-3 h-3" />
                Limit
              </Link>
            </div>

            <input
              ref={featuredInputRef}
              id="featured-image-upload"
              type="file"
              accept="image/*"
              onChange={handleFeaturedFileChange}
              className="sr-only"
            />

            {featuredImage ? (
              <div className="space-y-3">
                <div className="aspect-[4/3] w-full rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                  <SafeImage
                    src={featuredImage}
                    alt={title || 'Featured product preview'}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => featuredInputRef.current?.click()}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded-md cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Replace File
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFeaturedImage('');
                      setFeaturedError('');
                    }}
                    aria-label="Remove featured image"
                    className="p-1.5 text-slate-500 hover:text-red-600 border border-slate-200 dark:border-slate-700 rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => featuredInputRef.current?.click()}
                className="w-full border border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-700 dark:hover:border-teal-500 rounded-lg p-6 text-center transition-colors cursor-pointer"
              >
                <Upload className="w-5 h-5 mx-auto text-slate-400" />
                <p className="mt-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                  Select featured image from computer
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  PNG, JPG, or WebP up to {maxUploadMb} MB
                </p>
              </button>
            )}

            {featuredError && (
              <p
                role="alert"
                className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-md px-3 py-2"
              >
                {featuredError}
              </p>
            )}
          </section>

          {/* Product Gallery (Max 3 Photos) */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Product Gallery
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                  Max {MAX_GALLERY_PHOTOS} photos · {maxUploadMb} MB each
                </p>
              </div>
              <span className="text-xs font-mono font-medium text-slate-600 dark:text-slate-300">
                {galleryImages.length} / {MAX_GALLERY_PHOTOS}
              </span>
            </div>

            <input
              ref={galleryInputRef}
              id="gallery-images-upload"
              type="file"
              accept="image/*"
              multiple
              onChange={handleGalleryFilesChange}
              className="sr-only"
            />

            <div className="grid grid-cols-3 gap-2.5">
              {Array.from({ length: MAX_GALLERY_PHOTOS }).map((_, slotIdx) => {
                const imgSrc = galleryImages[slotIdx];
                if (imgSrc) {
                  return (
                    <div
                      key={`gallery-slot-${slotIdx}`}
                      className="relative group aspect-square rounded-md overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800"
                    >
                      <SafeImage
                        src={imgSrc}
                        alt={`Gallery photo ${slotIdx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeGalleryPhoto(slotIdx)}
                        aria-label={`Remove gallery photo ${slotIdx + 1}`}
                        className="absolute top-1 right-1 p-1 bg-slate-950/75 text-white hover:bg-red-700 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                }

                return (
                  <button
                    key={`gallery-empty-${slotIdx}`}
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    aria-label={`Upload gallery photo ${slotIdx + 1}`}
                    className="aspect-square rounded-md border border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-700 flex flex-col items-center justify-center gap-1 text-slate-400 hover:text-teal-700 cursor-pointer transition-colors"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span className="text-[10px] font-medium">Add</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={galleryImages.length >= MAX_GALLERY_PHOTOS}
              onClick={() => galleryInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-teal-700 disabled:opacity-45 disabled:cursor-not-allowed rounded-md cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              {galleryImages.length >= MAX_GALLERY_PHOTOS
                ? 'Gallery Full (3 / 3 Photos)'
                : 'Select Gallery Photos'}
            </button>

            {galleryErrors.length > 0 && (
              <div
                role="alert"
                className="space-y-1 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-md px-3 py-2"
              >
                {galleryErrors.map((err, i) => (
                  <p key={i}>{err}</p>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </form>
  );
}
