'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Globe,
  Image as ImageIcon,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { SearchableCategorySelect } from '@/components/admin/SearchableCategorySelect';
import { TablePagination } from '@/components/ui/TablePagination';
import {
  getSeoLengthStatus,
  hasCustomCategorySeo,
  resolveCategorySeoMetadata,
  SEO_DESCRIPTION_RECOMMENDED_MAX,
  SEO_TITLE_RECOMMENDED_MAX,
  type SeoLengthStatus,
} from '@/lib/category-seo';
import { paginateSlice } from '@/lib/customer-table-query';
import {
  DEFAULT_MAX_UPLOAD_MB,
  isDefaultCategory,
  validateImageFile,
} from '@/lib/product-media';
import { useApp } from '@/lib/store';
import type { Category } from '@/lib/types';

const CATEGORY_STUDIO_PRESETS = [
  {
    label: 'Brass Lighting',
    url: '/images/product_brass_lantern_1796159224595.jpg',
  },
  {
    label: 'Botanical Elixir',
    url: '/images/product_argan_elixir_1796159224674.jpg',
  },
  {
    label: 'Mineral Ceramic',
    url: '/images/product_zellige_vase_1796159225605.jpg',
  },
  {
    label: 'Woven Textile',
    url: '/images/product_atlas_rug_1796159225924.jpg',
  },
  {
    label: 'Scented Candle',
    url: '/images/product_oud_candle_1796159227161.jpg',
  },
];

const SEO_BAR_WIDTH_CLASSES = [
  'w-0',
  'w-[5%]',
  'w-[10%]',
  'w-[15%]',
  'w-[20%]',
  'w-[25%]',
  'w-[30%]',
  'w-[35%]',
  'w-[40%]',
  'w-[45%]',
  'w-[50%]',
  'w-[55%]',
  'w-[60%]',
  'w-[65%]',
  'w-[70%]',
  'w-[75%]',
  'w-[80%]',
  'w-[85%]',
  'w-[90%]',
  'w-[95%]',
  'w-full',
] as const;

function getSeoProgressWidthClass(percent: number): string {
  if (percent <= 0) return SEO_BAR_WIDTH_CLASSES[0];
  const step = Math.min(20, Math.max(1, Math.round(percent / 5)));
  return SEO_BAR_WIDTH_CLASSES[step];
}

function getSeoMeterStyles(status: SeoLengthStatus) {
  switch (status) {
    case 'optimal':
      return {
        counter: 'text-emerald-700 dark:text-emerald-400',
        bar: 'bg-emerald-600 dark:bg-emerald-500',
        input:
          'border-slate-200 dark:border-slate-700 focus:border-teal-700 focus:outline-none',
      };
    case 'near_limit':
      return {
        counter: 'text-amber-700 dark:text-amber-400 font-medium',
        bar: 'bg-amber-500 dark:bg-amber-400',
        input:
          'border-amber-400 dark:border-amber-500/80 focus:border-amber-500 focus:outline-none',
      };
    case 'long':
      return {
        counter: 'text-red-600 dark:text-red-400 font-semibold',
        bar: 'bg-red-600 dark:bg-red-500',
        input:
          'border-red-400 dark:border-red-500 focus:border-red-500 focus:outline-none',
      };
    case 'empty':
    default:
      return {
        counter: 'text-slate-400 dark:text-slate-500',
        bar: 'bg-slate-300 dark:bg-slate-600',
        input:
          'border-slate-200 dark:border-slate-700 focus:border-teal-700 focus:outline-none',
      };
  }
}

export default function AdminCategoriesPage() {
  const { state, saveCategory, deleteCategory } = useApp();
  const maxUploadMb = state.settings.maxImageUploadSizeMb || DEFAULT_MAX_UPLOAD_MB;

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState<string>('');
  const [description, setDescription] = useState('');
  const [featuredImage, setFeaturedImage] = useState('');
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const editingCategory = useMemo(
    () => (editingId ? state.categories.find((c) => c.id === editingId) ?? null : null),
    [editingId, state.categories]
  );

  const isEditingDefault = editingCategory ? isDefaultCategory(editingCategory) : false;

  const availableParentCategories = useMemo(() => {
    if (!editingId) return state.categories;
    return state.categories.filter((c) => c.id !== editingId && c.parentId !== editingId);
  }, [state.categories, editingId]);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return state.categories;
    const byId = new Map(state.categories.map((c) => [c.id, c]));
    return state.categories.filter((cat) => {
      const parent = cat.parentId ? byId.get(cat.parentId) : null;
      return (
        cat.name.toLowerCase().includes(q) ||
        cat.slug.toLowerCase().includes(q) ||
        cat.description.toLowerCase().includes(q) ||
        (parent && parent.name.toLowerCase().includes(q))
      );
    });
  }, [state.categories, search]);

  const paginated = useMemo(
    () => paginateSlice(filteredCategories, page, pageSize),
    [filteredCategories, page, pageSize]
  );

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setParentId('');
    setDescription('');
    setFeaturedImage('');
    setMetaTitle('');
    setMetaDescription('');
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const startEditing = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setParentId(cat.parentId ?? '');
    setDescription(cat.description);
    setFeaturedImage(cat.featuredImage ?? '');
    setMetaTitle(cat.metaTitle ?? '');
    setMetaDescription(cat.metaDescription ?? '');
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    nameInputRef.current?.focus();
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    const validation = validateImageFile(
      { name: file.name, type: file.type, size: file.size },
      maxUploadMb
    );
    if (!validation.ok) {
      setUploadError(validation.error);
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFeaturedImage(reader.result);
      }
    };
    reader.onerror = () => {
      setUploadError('Could not read the selected image file.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const generatedSlug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    if (editingCategory) {
      const nameChanged = name.trim() !== editingCategory.name;
      saveCategory({
        id: editingCategory.id,
        name: name.trim(),
        slug:
          isEditingDefault || !nameChanged
            ? editingCategory.slug
            : generatedSlug || editingCategory.slug,
        parentId: isEditingDefault ? null : parentId || null,
        description: description.trim(),
        featuredImage: featuredImage.trim() || undefined,
        metaTitle: metaTitle.trim() || undefined,
        metaDescription: metaDescription.trim() || undefined,
        sortOrder: editingCategory.sortOrder,
        visible: editingCategory.visible,
        isDefault: editingCategory.isDefault,
      });
    } else {
      saveCategory({
        name: name.trim(),
        slug: generatedSlug || `category-${Date.now()}`,
        parentId: parentId || null,
        description: description.trim(),
        featuredImage: featuredImage.trim() || undefined,
        metaTitle: metaTitle.trim() || undefined,
        metaDescription: metaDescription.trim() || undefined,
        sortOrder: state.categories.length + 1,
        visible: true,
      });
    }

    resetForm();
  };

  const handleDelete = (catId: string) => {
    deleteCategory(catId);
    if (editingId === catId) {
      resetForm();
    }
  };

  const categoriesWithImageCount = useMemo(
    () => state.categories.filter((c) => Boolean(c.featuredImage?.trim())).length,
    [state.categories]
  );

  const categoriesWithSeoCount = useMemo(
    () => state.categories.filter((c) => hasCustomCategorySeo(c)).length,
    [state.categories]
  );

  const previewSlug = useMemo(() => {
    if (editingCategory && name.trim() === editingCategory.name) {
      return editingCategory.slug;
    }
    const clean = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    return clean || editingCategory?.slug || 'category-slug';
  }, [editingCategory, name]);

  const seoPreview = useMemo(
    () =>
      resolveCategorySeoMetadata(
        {
          name: name.trim() || 'Category Name',
          slug: previewSlug,
          description,
          metaTitle,
          metaDescription,
        },
        state.settings.storeName || 'ecoblueher'
      ),
    [name, previewSlug, description, metaTitle, metaDescription, state.settings.storeName]
  );

  const metaTitleStatus = getSeoLengthStatus(metaTitle, SEO_TITLE_RECOMMENDED_MAX);
  const metaDescStatus = getSeoLengthStatus(metaDescription, SEO_DESCRIPTION_RECOMMENDED_MAX);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
          Categories Hierarchy
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Organize nested storefront collections and assign featured images shown in the storefront
          carousel and directory. Deleting a category automatically moves its products straight to
          Default.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Create / Edit Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingCategory ? 'Edit Category' : 'Add Category'}
            </h2>
            {editingCategory && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            )}
          </div>

          <div>
            <label
              htmlFor="cat-name"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Category Name *
            </label>
            <input
              ref={nameInputRef}
              id="cat-name"
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Beauty Accessories"
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="cat-parent"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Parent Category
            </label>
            {isEditingDefault ? (
              <p className="px-3 py-2 text-xs text-slate-500 border border-slate-200 dark:border-slate-800 rounded-md bg-slate-50 dark:bg-slate-950/60">
                Top-level system fallback category
              </p>
            ) : (
              <SearchableCategorySelect
                id="cat-parent"
                categories={availableParentCategories}
                value={parentId}
                onChange={setParentId}
                allowNone
                noneLabel="None (Top-Level)"
              />
            )}
          </div>

          <div>
            <label
              htmlFor="cat-desc"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Description
            </label>
            <textarea
              id="cat-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short collection summary shown on storefront category cards..."
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          {/* Featured Image Section */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="cat-image-url"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Featured Image
              </label>
              <span className="text-[11px] font-mono text-slate-400">Max {maxUploadMb} MB</span>
            </div>

            {featuredImage.trim() ? (
              <div className="relative aspect-[16/10] w-full rounded-md overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950">
                <SafeImage
                  src={featuredImage.trim()}
                  alt={name.trim() || 'Category featured image preview'}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setFeaturedImage('');
                    setUploadError(null);
                  }}
                  aria-label="Remove featured image"
                  className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-slate-950/80 hover:bg-slate-950 text-white rounded cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  Remove
                </button>
              </div>
            ) : (
              <div className="aspect-[16/10] w-full rounded-md border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col items-center justify-center gap-1.5 text-center px-4">
                <ImageIcon className="w-6 h-6 text-slate-400" />
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  No featured image selected
                </p>
                <p className="text-[11px] text-slate-400">
                  Shown in homepage carousel and All Categories
                </p>
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
                aria-label="Upload category featured image"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:border-teal-700 hover:text-teal-800 dark:hover:text-teal-400 cursor-pointer shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload File
              </button>
              <input
                id="cat-image-url"
                type="text"
                value={featuredImage}
                onChange={(e) => {
                  setFeaturedImage(e.target.value);
                  setUploadError(null);
                }}
                placeholder="/images/... or https://..."
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            {uploadError && (
              <div
                role="alert"
                className="flex items-start gap-1.5 p-2 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
              >
                <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                Quick studio presets
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {CATEGORY_STUDIO_PRESETS.map((preset) => {
                  const selected = featuredImage.trim() === preset.url;
                  return (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => {
                        setFeaturedImage(preset.url);
                        setUploadError(null);
                      }}
                      title={`Use ${preset.label} preset`}
                      aria-label={`Use ${preset.label} preset image`}
                      className={`relative aspect-square rounded overflow-hidden border transition-all cursor-pointer ${
                        selected
                          ? 'border-teal-700 ring-2 ring-teal-700/30'
                          : 'border-slate-200 dark:border-slate-700 hover:border-teal-600'
                      }`}
                    >
                      <SafeImage
                        src={preset.url}
                        alt={preset.label}
                        className="w-full h-full object-cover"
                      />
                      {selected && (
                        <span className="absolute inset-0 bg-teal-900/35 flex items-center justify-center">
                          <Check className="w-3.5 h-3.5 text-white" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* SEO Metadata Section */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-teal-800 dark:text-teal-400" />
                <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  SEO Metadata
                </h3>
              </div>
              <span className="text-[11px] text-slate-400">Optional</span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="cat-meta-title"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Meta Title
                </label>
                <span
                  data-testid="meta-title-counter"
                  className={`text-[11px] font-mono tabular-nums ${getSeoMeterStyles(metaTitleStatus.status).counter}`}
                >
                  {metaTitleStatus.length} / {SEO_TITLE_RECOMMENDED_MAX} chars
                  {metaTitleStatus.overBy > 0 ? ` (+${metaTitleStatus.overBy} over)` : ''}
                </span>
              </div>
              <input
                id="cat-meta-title"
                type="text"
                value={metaTitle}
                onChange={(e) => setMetaTitle(e.target.value)}
                aria-invalid={metaTitleStatus.status === 'long'}
                aria-describedby="cat-meta-title-meter-hint"
                placeholder={`${name.trim() || 'Category Name'} | ${state.settings.storeName || 'ecoblueher'}`}
                className={`w-full px-3 py-2 text-xs border rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors ${getSeoMeterStyles(metaTitleStatus.status).input}`}
              />
              <div
                role="progressbar"
                aria-label="Meta Title SEO length"
                aria-valuemin={0}
                aria-valuemax={SEO_TITLE_RECOMMENDED_MAX}
                aria-valuenow={metaTitleStatus.length}
                data-status={metaTitleStatus.status}
                className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
              >
                <div
                  className={`h-full rounded-full transition-all duration-150 ${getSeoProgressWidthClass(metaTitleStatus.percent)} ${getSeoMeterStyles(metaTitleStatus.status).bar}`}
                />
              </div>
              {metaTitleStatus.status === 'long' && (
                <p
                  id="cat-meta-title-meter-hint"
                  role="alert"
                  className="flex items-start gap-1.5 text-[11px] leading-snug text-red-600 dark:text-red-400"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    Exceeds recommended {SEO_TITLE_RECOMMENDED_MAX}-character SEO title limit by{' '}
                    {metaTitleStatus.overBy}{' '}
                    {metaTitleStatus.overBy === 1 ? 'character' : 'characters'} and may truncate in
                    search results.
                  </span>
                </p>
              )}
              {metaTitleStatus.status === 'near_limit' && (
                <p
                  id="cat-meta-title-meter-hint"
                  className="text-[11px] leading-snug text-amber-700 dark:text-amber-400"
                >
                  Approaching the {SEO_TITLE_RECOMMENDED_MAX}-character recommended SEO title limit.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="cat-meta-desc"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Meta Description
                </label>
                <span
                  data-testid="meta-desc-counter"
                  className={`text-[11px] font-mono tabular-nums ${getSeoMeterStyles(metaDescStatus.status).counter}`}
                >
                  {metaDescStatus.length} / {SEO_DESCRIPTION_RECOMMENDED_MAX} chars
                  {metaDescStatus.overBy > 0 ? ` (+${metaDescStatus.overBy} over)` : ''}
                </span>
              </div>
              <textarea
                id="cat-meta-desc"
                rows={3}
                value={metaDescription}
                onChange={(e) => setMetaDescription(e.target.value)}
                aria-invalid={metaDescStatus.status === 'long'}
                aria-describedby="cat-meta-desc-meter-hint"
                placeholder="Compelling summary shown in search engine results (recommended under 160 characters)..."
                className={`w-full px-3 py-2 text-xs border rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors ${getSeoMeterStyles(metaDescStatus.status).input}`}
              />
              <div
                role="progressbar"
                aria-label="Meta Description SEO length"
                aria-valuemin={0}
                aria-valuemax={SEO_DESCRIPTION_RECOMMENDED_MAX}
                aria-valuenow={metaDescStatus.length}
                data-status={metaDescStatus.status}
                className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
              >
                <div
                  className={`h-full rounded-full transition-all duration-150 ${getSeoProgressWidthClass(metaDescStatus.percent)} ${getSeoMeterStyles(metaDescStatus.status).bar}`}
                />
              </div>
              {metaDescStatus.status === 'long' && (
                <p
                  id="cat-meta-desc-meter-hint"
                  role="alert"
                  className="flex items-start gap-1.5 text-[11px] leading-snug text-red-600 dark:text-red-400"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    Exceeds recommended {SEO_DESCRIPTION_RECOMMENDED_MAX}-character SEO description
                    limit by {metaDescStatus.overBy}{' '}
                    {metaDescStatus.overBy === 1 ? 'character' : 'characters'} and may truncate in
                    search results.
                  </span>
                </p>
              )}
              {metaDescStatus.status === 'near_limit' && (
                <p
                  id="cat-meta-desc-meter-hint"
                  className="text-[11px] leading-snug text-amber-700 dark:text-amber-400"
                >
                  Approaching the {SEO_DESCRIPTION_RECOMMENDED_MAX}-character recommended SEO
                  description limit.
                </p>
              )}
            </div>

            {/* Live Search Engine Snippet Preview */}
            <div
              data-testid="category-seo-preview"
              className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-1"
            >
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Search Engine Preview
              </p>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                {state.settings.storeName || 'ecoblueher'} {seoPreview.urlPath}
              </p>
              <p className="text-sm font-medium text-blue-700 dark:text-blue-400 leading-snug line-clamp-1">
                {seoPreview.title}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                {seoPreview.description}
              </p>
            </div>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
          >
            {editingCategory ? (
              <>
                <Check className="w-4 h-4" />
                Save Changes
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                Create Category
              </>
            )}
          </button>
        </form>

        {/* Hierarchy Table */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {state.categories.length} total categories ·{' '}
              <span className="font-mono tabular-nums text-teal-800 dark:text-teal-400">
                {categoriesWithImageCount} with featured image
              </span>
              {' · '}
              <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                {categoriesWithSeoCount} with custom SEO
              </span>
            </p>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search category or slug..."
                aria-label="Search categories"
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-5 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Slug</th>
                  <th className="py-3 px-4 font-medium text-right">Products</th>
                  <th className="py-3 px-5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginated.items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-8 px-5 text-center text-xs text-slate-500 dark:text-slate-400"
                    >
                      No categories match &ldquo;{search}&rdquo;.
                    </td>
                  </tr>
                ) : (
                  paginated.items.map((cat) => {
                    const parent = state.categories.find((c) => c.id === cat.parentId);
                    const count = state.products.filter((p) =>
                      p.categoryIds.includes(cat.id)
                    ).length;
                    const isDefault = isDefaultCategory(cat);
                    const isBeingEdited = editingId === cat.id;
                    return (
                      <tr
                        key={cat.id}
                        className={
                          isBeingEdited
                            ? 'bg-teal-50/50 dark:bg-teal-950/30'
                            : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                        }
                      >
                        <td className="py-3 px-5">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-12 h-8 rounded overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0 flex items-center justify-center">
                              {cat.featuredImage?.trim() ? (
                                <SafeImage
                                  src={cat.featuredImage.trim()}
                                  alt={cat.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <ImageIcon className="w-3.5 h-3.5 text-slate-400" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                                  {parent ? `${parent.name} / ${cat.name}` : cat.name}
                                </p>
                                {isDefault && (
                                  <span className="text-[11px] font-mono text-teal-800 dark:text-teal-400 shrink-0">
                                    · System Fallback
                                  </span>
                                )}
                                {hasCustomCategorySeo(cat) && (
                                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                                    · Custom SEO
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500 line-clamp-1">
                                {cat.description}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-500">{cat.slug}</td>
                        <td
                          data-testid={`category-count-${cat.id}`}
                          className="py-3 px-4 font-mono tabular-nums text-right text-slate-900 dark:text-slate-100"
                        >
                          {count}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditing(cat)}
                              aria-label={`Edit category ${cat.name}`}
                              className={`p-1.5 rounded cursor-pointer transition-colors ${
                                isBeingEdited
                                  ? 'text-teal-800 bg-teal-100 dark:text-teal-300 dark:bg-teal-900/50'
                                  : 'text-slate-400 hover:text-teal-800 dark:hover:text-teal-400'
                              }`}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            {isDefault ? (
                              <span
                                title="Default category cannot be deleted"
                                className="inline-flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500 pl-1"
                              >
                                <Lock className="w-3.5 h-3.5" />
                                Protected
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleDelete(cat.id)}
                                aria-label={`Delete category ${cat.name}`}
                                className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <TablePagination
            meta={paginated}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
            pageSizeOptions={[10, 25, 50]}
            testId="admin-categories-pagination"
          />
        </div>
      </div>
    </div>
  );
}
