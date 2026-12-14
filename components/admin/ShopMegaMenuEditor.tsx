'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  Image as ImageIcon,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_SHOP_MEGA_MENU,
  MEGA_MENU_STOCK_IMAGES,
  mergeShopMegaMenuConfig,
  reorderStringIds,
  resolveMegaMenuCategories,
} from '@/lib/mega-menu';
import type {
  Category,
  MegaMenuColumns,
  MegaMenuPromoCard,
  Product,
  ShopMegaMenuConfig,
} from '@/lib/types';
import { SafeImage } from '../SafeImage';
import { ShopMegaMenuPanel } from '../storefront/ShopMegaMenuPanel';

interface ShopMegaMenuEditorProps {
  initialConfig?: ShopMegaMenuConfig;
  categories: Category[];
  products: Product[];
  primaryColor: string;
  onSave: (config: ShopMegaMenuConfig) => void;
}

export function ShopMegaMenuEditor({
  initialConfig,
  categories,
  products,
  primaryColor,
  onSave,
}: ShopMegaMenuEditorProps) {
  const [config, setConfig] = useState<ShopMegaMenuConfig>(() =>
    mergeShopMegaMenuConfig(initialConfig)
  );
  const [showPreview, setShowPreview] = useState(true);

  const visibleCategories = useMemo(
    () =>
      categories
        .filter((c) => c.visible)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [categories]
  );

  const previewCategories = useMemo(
    () => resolveMegaMenuCategories(categories, products, config),
    [categories, products, config]
  );

  const updateConfig = (patch: Partial<ShopMegaMenuConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const toggleCustomCategory = (categoryId: string) => {
    setConfig((prev) => {
      const exists = prev.selectedCategoryIds.includes(categoryId);
      const nextIds = exists
        ? prev.selectedCategoryIds.filter((id) => id !== categoryId)
        : [...prev.selectedCategoryIds, categoryId];
      return {
        ...prev,
        categorySelectionMode: 'custom',
        selectedCategoryIds: nextIds,
      };
    });
  };

  const moveCustomCategory = (categoryId: string, direction: 'up' | 'down') => {
    setConfig((prev) => ({
      ...prev,
      selectedCategoryIds: reorderStringIds(prev.selectedCategoryIds, categoryId, direction),
    }));
  };

  const handlePromoChange = (id: string, patch: Partial<MegaMenuPromoCard>) => {
    setConfig((prev) => ({
      ...prev,
      promoCards: prev.promoCards.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const handleAddPromoCard = () => {
    if (config.promoCards.length >= 4) return;
    const stock = MEGA_MENU_STOCK_IMAGES[config.promoCards.length % MEGA_MENU_STOCK_IMAGES.length];
    const nextCard: MegaMenuPromoCard = {
      id: `mega-promo-${Date.now()}`,
      title: 'Seasonal Highlight',
      subtitle: 'Curated pieces from our latest studio release',
      image: stock.url,
      href: '/shop',
      ctaLabel: 'Explore Collection',
      active: true,
    };
    setConfig((prev) => ({
      ...prev,
      showPromoCards: true,
      promoCards: [...prev.promoCards, nextCard],
    }));
  };

  const handleRemovePromoCard = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      promoCards: prev.promoCards.filter((c) => c.id !== id),
    }));
  };

  const handleResetDefaults = () => {
    setConfig(mergeShopMegaMenuConfig(DEFAULT_SHOP_MEGA_MENU));
  };

  return (
    <section
      data-testid="cms-mega-menu-editor"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-6"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Navigation &amp; Shop Mega Menu
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Configure the Shop mega menu dropdown categories, column layout, thumbnails, and
              featured visual cards for desktop and mobile.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            {showPreview ? 'Hide Preview' : 'Show Preview'}
          </button>
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            data-testid="save-mega-menu-btn"
            onClick={() => onSave(config)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save Mega Menu
          </button>
        </div>
      </div>

      {/* General Settings & Display Toggles */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Enable Shop Mega Menu
              </p>
              <p className="text-xs text-slate-500">
                Show the visual categories &amp; promo dropdown under Shop in desktop and mobile
                navigation.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => updateConfig({ enabled: e.target.checked })}
                className="w-4 h-4 accent-emerald-700"
              />
              <span>{config.enabled ? 'Enabled' : 'Disabled'}</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Mega Menu Heading
              <input
                type="text"
                data-testid="mega-menu-heading-input"
                value={config.heading}
                onChange={(e) => updateConfig({ heading: e.target.value })}
                placeholder="Shop by Category"
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              &ldquo;View All&rdquo; Link Label
              <input
                type="text"
                value={config.viewAllLabel}
                onChange={(e) => updateConfig({ viewAllLabel: e.target.value })}
                placeholder="Browse All Products"
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Desktop Category Columns
              </span>
              <div className="inline-flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
                {([2, 3, 4] as MegaMenuColumns[]).map((col) => (
                  <button
                    key={col}
                    type="button"
                    data-testid={`mega-menu-cols-${col}`}
                    onClick={() => updateConfig({ columns: col })}
                    className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                      config.columns === col
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {col} Cols
                  </button>
                ))}
              </div>
            </div>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Max Categories Shown ({config.maxCategories})
              <input
                type="range"
                min={2}
                max={16}
                value={config.maxCategories}
                onChange={(e) => updateConfig({ maxCategories: Number(e.target.value) })}
                className="mt-2.5 w-full accent-emerald-700 cursor-pointer"
              />
            </label>
          </div>

          {/* Visibility Toggles */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="flex items-center gap-2.5 p-2.5 rounded-md border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={config.showCategoryThumbnails}
                onChange={(e) => updateConfig({ showCategoryThumbnails: e.target.checked })}
                className="accent-emerald-700"
              />
              <span>Category Thumbnails</span>
            </label>

            <label className="flex items-center gap-2.5 p-2.5 rounded-md border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={config.showSubcategories}
                onChange={(e) => updateConfig({ showSubcategories: e.target.checked })}
                className="accent-emerald-700"
              />
              <span>Show Sub-Categories</span>
            </label>

            <label className="flex items-center gap-2.5 p-2.5 rounded-md border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={config.showProductCounts}
                onChange={(e) => updateConfig({ showProductCounts: e.target.checked })}
                className="accent-emerald-700"
              />
              <span>Show Product Counts</span>
            </label>

            <label className="flex items-center gap-2.5 p-2.5 rounded-md border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={config.showPromoCards}
                onChange={(e) => updateConfig({ showPromoCards: e.target.checked })}
                className="accent-emerald-700"
              />
              <span>Featured Visual Cards</span>
            </label>
          </div>
        </div>

        {/* Category Selection Mode & Ordering */}
        <div className="lg:col-span-5 space-y-3 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-slate-800 pt-4 lg:pt-0 lg:pl-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Featured Categories Source
            </h3>
            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded text-xs">
              <button
                type="button"
                onClick={() => updateConfig({ categorySelectionMode: 'auto' })}
                className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                  config.categorySelectionMode === 'auto'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                Auto
              </button>
              <button
                type="button"
                onClick={() => updateConfig({ categorySelectionMode: 'custom' })}
                className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                  config.categorySelectionMode === 'custom'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                Custom
              </button>
            </div>
          </div>

          {config.categorySelectionMode === 'auto' ? (
            <p className="text-xs text-slate-500 leading-relaxed bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              Automatically displays up to <strong>{config.maxCategories}</strong> visible top-level
              categories ordered by catalog sort order. Switch to <strong>Custom</strong> to hand-pick
              and reorder specific categories.
            </p>
          ) : (
            <div className="space-y-2.5">
              <div className="max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800">
                {visibleCategories.map((cat) => {
                  const checked = config.selectedCategoryIds.includes(cat.id);
                  return (
                    <label
                      key={cat.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCustomCategory(cat.id)}
                          className="accent-emerald-700"
                        />
                        <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                          {cat.name}
                        </span>
                      </span>
                      {checked && (
                        <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                          #{config.selectedCategoryIds.indexOf(cat.id) + 1}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>

              {config.selectedCategoryIds.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Selected Order ({config.selectedCategoryIds.length})
                  </p>
                  <ul className="space-y-1 max-h-32 overflow-y-auto">
                    {config.selectedCategoryIds.map((id, idx) => {
                      const cat = categories.find((c) => c.id === id);
                      if (!cat) return null;
                      return (
                        <li
                          key={id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                        >
                          <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                            {idx + 1}. {cat.name}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => moveCustomCategory(id, 'up')}
                              disabled={idx === 0}
                              aria-label={`Move ${cat.name} up`}
                              className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveCustomCategory(id, 'down')}
                              disabled={idx === config.selectedCategoryIds.length - 1}
                              aria-label={`Move ${cat.name} down`}
                              className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Featured Visual Image Cards Manager */}
      <div className="border-t border-slate-100 dark:border-slate-800 pt-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-emerald-700" />
              Featured Image Cards ({config.promoCards.filter((c) => c.active).length} active)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Up to 2 active visual cards appear on the right side of the desktop mega menu and inside
              the mobile Shop menu.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddPromoCard}
            disabled={config.promoCards.length >= 4}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Featured Card
          </button>
        </div>

        {config.promoCards.length === 0 ? (
          <p className="text-xs text-slate-500 italic">
            No featured image cards added. Click &ldquo;Add Featured Card&rdquo; to display
            editorial imagery in the Shop mega menu.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {config.promoCards.map((card, index) => (
              <div
                key={card.id}
                className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 space-y-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-20 h-20 rounded-lg overflow-hidden bg-slate-200 shrink-0 border border-slate-200">
                    <SafeImage
                      src={card.image}
                      alt={card.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono font-semibold text-slate-500">
                        Card #{index + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={card.active}
                            onChange={(e) =>
                              handlePromoChange(card.id, { active: e.target.checked })
                            }
                            className="accent-emerald-700"
                          />
                          <span>Active</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRemovePromoCard(card.id)}
                          aria-label={`Remove featured card ${card.title}`}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={card.title}
                      onChange={(e) => handlePromoChange(card.id, { title: e.target.value })}
                      placeholder="Card title"
                      aria-label={`Card ${index + 1} title`}
                      className="w-full px-2.5 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900"
                    />
                    <input
                      type="text"
                      value={card.subtitle}
                      onChange={(e) => handlePromoChange(card.id, { subtitle: e.target.value })}
                      placeholder="Short subtitle"
                      aria-label={`Card ${index + 1} subtitle`}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block text-[11px] font-medium text-slate-500">
                    Destination URL
                    <input
                      type="text"
                      value={card.href}
                      onChange={(e) => handlePromoChange(card.id, { href: e.target.value })}
                      placeholder="/shop?category=ecoblueher"
                      className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900"
                    />
                  </label>

                  <label className="block text-[11px] font-medium text-slate-500">
                    CTA Label
                    <input
                      type="text"
                      value={card.ctaLabel}
                      onChange={(e) => handlePromoChange(card.id, { ctaLabel: e.target.value })}
                      placeholder="Explore Collection"
                      className="mt-1 w-full px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block text-[11px] font-medium text-slate-500">
                    Pick Store Image
                    <select
                      value={
                        MEGA_MENU_STOCK_IMAGES.some((opt) => opt.url === card.image)
                          ? card.image
                          : ''
                      }
                      onChange={(e) => {
                        if (e.target.value) {
                          handlePromoChange(card.id, { image: e.target.value });
                        }
                      }}
                      className="mt-1 w-full px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900"
                    >
                      <option value="">Custom image URL</option>
                      {MEGA_MENU_STOCK_IMAGES.map((img) => (
                        <option key={img.url} value={img.url}>
                          {img.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-[11px] font-medium text-slate-500">
                    Or Custom Image URL
                    <input
                      type="text"
                      value={card.image}
                      onChange={(e) => handlePromoChange(card.id, { image: e.target.value })}
                      placeholder="/images/..."
                      className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live Preview */}
      {showPreview && (
        <div className="border-t border-slate-100 dark:border-slate-800 pt-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Live Desktop Mega Menu Preview
            </span>
            {!config.enabled && (
              <span className="text-xs font-medium text-amber-600">
                Currently disabled on storefront
              </span>
            )}
          </div>
          <div className={!config.enabled ? 'opacity-50 pointer-events-none' : ''}>
            <ShopMegaMenuPanel
              config={config}
              categories={previewCategories}
              primaryColor={primaryColor}
              previewMode
            />
          </div>
        </div>
      )}
    </section>
  );
}
