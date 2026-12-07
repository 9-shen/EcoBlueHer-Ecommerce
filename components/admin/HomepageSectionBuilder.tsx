'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { SearchableCategorySelect } from '@/components/admin/SearchableCategorySelect';
import {
  createCategoryShowcaseBlock,
  getBlockTypeLabel,
  reorderHomepageBlocks,
} from '@/lib/homepage-sections';
import { isDefaultCategory } from '@/lib/product-media';
import type { Category, HomepageBlock, Product } from '@/lib/types';

interface HomepageSectionBuilderProps {
  initialBlocks: HomepageBlock[];
  categories: Category[];
  products: Product[];
  onSave: (blocks: HomepageBlock[]) => void;
}

function isoToLocalDateTimeInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function HomepageSectionBuilder({
  initialBlocks,
  categories,
  products,
  onSave,
}: HomepageSectionBuilderProps) {
  const [blocks, setBlocks] = useState<HomepageBlock[]>(() =>
    [...initialBlocks].sort((a, b) => a.order - b.order)
  );
  const [expandedId, setExpandedId] = useState<string | null>(
    () => initialBlocks.find((b) => b.type === 'flash_sales')?.id ?? null
  );

  const nonDefaultCategories = categories.filter((c) => !isDefaultCategory(c));
  const publishedProducts = products.filter((p) => p.status === 'published');

  const updateBlock = (id: string, patch: Partial<HomepageBlock>) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const handleMove = (index: number, dir: -1 | 1) => {
    setBlocks((prev) => reorderHomepageBlocks(prev, index, dir));
  };

  const handleAddCategorySection = () => {
    const usedIds = new Set(
      blocks.filter((b) => b.type === 'category_showcase').map((b) => b.categoryId)
    );
    const nextCategory =
      nonDefaultCategories.find((c) => !usedIds.has(c.id)) ?? nonDefaultCategories[0] ?? null;
    const newBlock = createCategoryShowcaseBlock(blocks, nextCategory);
    setBlocks((prev) => [...prev, newBlock]);
    setExpandedId(newBlock.id);
  };

  const handleRemoveBlock = (id: string) => {
    setBlocks((prev) =>
      prev.filter((b) => b.id !== id).map((b, i) => ({ ...b, order: i + 1 }))
    );
    if (expandedId === id) setExpandedId(null);
  };

  const handleToggleCuratedCategory = (block: HomepageBlock, catId: string) => {
    const current = block.categoryIds ?? [];
    const next = current.includes(catId)
      ? current.filter((id) => id !== catId)
      : [...current, catId];
    updateBlock(block.id, { categoryIds: next });
  };

  const handleToggleFlashProduct = (block: HomepageBlock, prodId: string) => {
    const current = block.flashProductIds ?? [];
    const next = current.includes(prodId)
      ? current.filter((id) => id !== prodId)
      : [...current, prodId];
    updateBlock(block.id, { flashProductIds: next });
  };

  return (
    <section
      data-testid="cms-homepage-builder"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Homepage Section Builder ({blocks.length} sections)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Control storefront section visibility, display order, Categories Carousel, Flash Sales
            countdown &amp; items, and each Category Showcase section.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAddCategorySection}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded-md cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Category Section
          </button>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-slate-400 rounded-md"
          >
            Preview Storefront
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <button
            type="button"
            onClick={() => onSave(blocks)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save Layout &amp; Sections
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {blocks.map((blk, i) => {
          const isExpanded = expandedId === blk.id;
          const assignedCategory =
            blk.type === 'category_showcase' && blk.categoryId
              ? categories.find((c) => c.id === blk.categoryId) ?? null
              : null;

          return (
            <div
              key={blk.id}
              data-testid={`cms-block-${blk.id}`}
              className={`rounded-lg border transition-colors ${
                blk.active
                  ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40'
                  : 'border-slate-200/70 dark:border-slate-800/60 bg-slate-50/70 dark:bg-slate-900/40 opacity-80'
              }`}
            >
              {/* Summary Row */}
              <div className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono tabular-nums text-slate-400">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-teal-800 dark:text-teal-400">
                      {getBlockTypeLabel(blk.type)}
                    </span>
                    {assignedCategory && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-700 dark:text-slate-300">
                          Category: {assignedCategory.name}
                        </span>
                      </>
                    )}
                    {!blk.active && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-400">Hidden</span>
                      </>
                    )}
                  </div>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {blk.title}
                  </p>
                  {blk.subtitle && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                      {blk.subtitle}
                    </p>
                  )}
                </div>

                {/* Quick Inline Category Picker for category_showcase rows */}
                {blk.type === 'category_showcase' && (
                  <div className="w-full sm:w-56">
                    <SearchableCategorySelect
                      id={`cms-quick-cat-${blk.id}`}
                      categories={nonDefaultCategories}
                      value={blk.categoryId ?? ''}
                      onChange={(nextCatId) => {
                        const cat = categories.find((c) => c.id === nextCatId);
                        updateBlock(blk.id, {
                          categoryId: nextCatId || null,
                          title: cat ? cat.name : blk.title,
                          ctaLabel: cat ? `Explore ${cat.name}` : blk.ctaLabel,
                        });
                      }}
                      placeholder="Select category..."
                    />
                  </div>
                )}

                <div className="flex items-center gap-2.5 shrink-0">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={blk.active}
                      onChange={(e) => updateBlock(blk.id, { active: e.target.checked })}
                      aria-label={`Toggle ${blk.title} visibility`}
                    />
                    Visible
                  </label>

                  <div className="inline-flex border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900">
                    <button
                      type="button"
                      disabled={i === 0}
                      onClick={() => handleMove(i, -1)}
                      aria-label={`Move ${blk.title} up`}
                      className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={i === blocks.length - 1}
                      onClick={() => handleMove(i, 1)}
                      aria-label={`Move ${blk.title} down`}
                      className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white border-l border-slate-200 dark:border-slate-700 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : blk.id)}
                    aria-expanded={isExpanded}
                    aria-label={`Configure ${blk.title}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded cursor-pointer"
                  >
                    Configure
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {blk.type === 'category_showcase' && (
                    <button
                      type="button"
                      onClick={() => handleRemoveBlock(blk.id)}
                      aria-label={`Remove ${blk.title}`}
                      className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Expanded Configuration Panel */}
              {isExpanded && (
                <div className="px-4 pb-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                    <label className="md:col-span-5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Section Heading
                      <input
                        type="text"
                        value={blk.title}
                        onChange={(e) => updateBlock(blk.id, { title: e.target.value })}
                        className="mt-1 w-full px-3 py-1.5 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                      />
                    </label>

                    <label className="md:col-span-5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Section Subtitle
                      <input
                        type="text"
                        value={blk.subtitle}
                        onChange={(e) => updateBlock(blk.id, { subtitle: e.target.value })}
                        className="mt-1 w-full px-3 py-1.5 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                      />
                    </label>

                    <label className="md:col-span-2 block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Max Items
                      <input
                        type="number"
                        min={1}
                        max={24}
                        value={blk.itemCount}
                        onChange={(e) =>
                          updateBlock(blk.id, {
                            itemCount: Math.max(1, Math.min(24, Number(e.target.value) || 1)),
                          })
                        }
                        className="mt-1 w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                      />
                    </label>
                  </div>

                  {/* Categories Carousel Specific Controls */}
                  {blk.type === 'categories_carousel' && (
                    <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Action Button Label
                          <input
                            type="text"
                            value={blk.ctaLabel ?? 'View all categories'}
                            onChange={(e) => updateBlock(blk.id, { ctaLabel: e.target.value })}
                            className="mt-1 w-full px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                          />
                        </label>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Action Button Link
                          <input
                            type="text"
                            value={blk.ctaHref ?? '/categories'}
                            onChange={(e) => updateBlock(blk.id, { ctaHref: e.target.value })}
                            className="mt-1 w-full px-3 py-1.5 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                          />
                        </label>
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                            Featured Categories ({(blk.categoryIds ?? []).length === 0
                              ? 'Auto: all visible categories'
                              : `${(blk.categoryIds ?? []).length} selected`})
                          </span>
                          {(blk.categoryIds ?? []).length > 0 && (
                            <button
                              type="button"
                              onClick={() => updateBlock(blk.id, { categoryIds: [] })}
                              className="text-xs text-teal-800 dark:text-teal-400 hover:underline cursor-pointer"
                            >
                              Reset to Auto
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-40 overflow-y-auto p-2.5 border border-slate-200 dark:border-slate-800 rounded-md bg-slate-50/70 dark:bg-slate-900/50">
                          {nonDefaultCategories.map((cat) => {
                            const checked = (blk.categoryIds ?? []).includes(cat.id);
                            return (
                              <label
                                key={cat.id}
                                className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer truncate"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleToggleCuratedCategory(blk, cat.id)}
                                />
                                <span className="truncate">{cat.name}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Flash Sales Specific Controls */}
                  {blk.type === 'flash_sales' && (
                    <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Flash Kicker Label
                          <input
                            type="text"
                            value={blk.flashBadgeText ?? 'Limited-Time Offers'}
                            onChange={(e) =>
                              updateBlock(blk.id, { flashBadgeText: e.target.value })
                            }
                            className="mt-1 w-full px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                          />
                        </label>

                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Countdown Ends At
                          <input
                            type="datetime-local"
                            value={isoToLocalDateTimeInput(blk.flashEndsAt)}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const iso = raw ? new Date(raw).toISOString() : undefined;
                              updateBlock(blk.id, { flashEndsAt: iso });
                            }}
                            className="mt-1 w-full px-3 py-1.5 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                          />
                        </label>

                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                          CTA Button Label
                          <input
                            type="text"
                            value={blk.ctaLabel ?? 'View all offers'}
                            onChange={(e) => updateBlock(blk.id, { ctaLabel: e.target.value })}
                            className="mt-1 w-full px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                          />
                        </label>
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                            Flash Sale Products ({(blk.flashProductIds ?? []).length === 0
                              ? 'Auto: all discounted products'
                              : `${(blk.flashProductIds ?? []).length} manually selected`})
                          </span>
                          {(blk.flashProductIds ?? []).length > 0 && (
                            <button
                              type="button"
                              onClick={() => updateBlock(blk.id, { flashProductIds: [] })}
                              className="text-xs text-teal-800 dark:text-teal-400 hover:underline cursor-pointer"
                            >
                              Reset to Auto Discounted
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-40 overflow-y-auto p-2.5 border border-slate-200 dark:border-slate-800 rounded-md bg-slate-50/70 dark:bg-slate-900/50">
                          {publishedProducts.map((prod) => {
                            const checked = (blk.flashProductIds ?? []).includes(prod.id);
                            const onSale =
                              prod.salePrice !== null && prod.salePrice < prod.regularPrice;
                            return (
                              <label
                                key={prod.id}
                                className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer truncate"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleToggleFlashProduct(blk, prod.id)}
                                />
                                <span className="truncate">
                                  {prod.title}
                                  {onSale ? ' · Sale' : ''}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Category Showcase Specific Controls */}
                  {blk.type === 'category_showcase' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <div>
                        <label
                          htmlFor={`cms-cat-${blk.id}`}
                          className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                        >
                          Assigned Category
                        </label>
                        <SearchableCategorySelect
                          id={`cms-cat-${blk.id}`}
                          categories={nonDefaultCategories}
                          value={blk.categoryId ?? ''}
                          onChange={(nextCatId) => {
                            const cat = categories.find((c) => c.id === nextCatId);
                            updateBlock(blk.id, {
                              categoryId: nextCatId || null,
                              title: cat ? cat.name : blk.title,
                              subtitle: cat?.description || blk.subtitle,
                              ctaLabel: cat ? `Explore ${cat.name}` : blk.ctaLabel,
                            });
                          }}
                          placeholder="Choose category..."
                        />
                      </div>

                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Explore Link Label
                        <input
                          type="text"
                          value={blk.ctaLabel ?? ''}
                          onChange={(e) => updateBlock(blk.id, { ctaLabel: e.target.value })}
                          placeholder="Explore collection"
                          className="mt-1 w-full px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                      </label>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
