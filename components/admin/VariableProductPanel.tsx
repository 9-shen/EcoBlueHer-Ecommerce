'use client';

import React, { useMemo, useState } from 'react';
import { Layers, Palette, Plus, Sparkles, SlidersHorizontal, Trash2 } from 'lucide-react';
import { formatMoney } from '@/lib/commission-engine';
import {
  formatVariationLabel,
  generateVariationCombinations,
  getProductPriceSummary,
  getProductTotalStock,
  inferAttributeDisplayType,
  MAX_GENERATED_VARIATIONS,
  parseAttributeValues,
  resolveColorHex,
} from '@/lib/product-variants';
import type {
  CurrencyCode,
  ProductAttribute,
  ProductAttributeDisplayType,
  ProductVariation,
} from '@/lib/types';

interface VariableProductPanelProps {
  baseSku: string;
  defaultRegularPrice: number;
  defaultSalePrice: number | null;
  defaultStockQty: number;
  currency: CurrencyCode;
  galleryImages?: string[];
  attributes: ProductAttribute[];
  variations: ProductVariation[];
  onAttributesChange: (next: ProductAttribute[]) => void;
  onVariationsChange: (next: ProductVariation[]) => void;
}

interface AttributePreset {
  label: string;
  name: string;
  values: string;
  displayType: ProductAttributeDisplayType;
}

const ATTRIBUTE_PRESETS: AttributePreset[] = [
  { label: 'Color', name: 'Color', values: 'Sand, Teal, Obsidian, Terracotta', displayType: 'color' },
  { label: 'Size (XS–XL)', name: 'Size', values: 'XS, S, M, L, XL', displayType: 'size' },
  { label: 'Shoe Size (EU)', name: 'Size', values: 'EU 38, EU 39, EU 40, EU 41, EU 42, EU 43', displayType: 'size' },
  { label: 'Volume', name: 'Volume', values: '30ml, 50ml, 100ml', displayType: 'select' },
  { label: 'Material', name: 'Material', values: 'Linen, Organic Cotton, Wool', displayType: 'select' },
];

let localIdSeq = 0;
function createLocalId(prefix: string): string {
  localIdSeq += 1;
  return `${prefix}-${Date.now()}-${localIdSeq}`;
}

function buildSwatchesMap(values: string[], existing?: Record<string, string>): Record<string, string> {
  const map: Record<string, string> = {};
  for (const val of values) {
    map[val] = resolveColorHex(val, existing);
  }
  return map;
}

function formatImageLabel(url: string, index: number): string {
  const file = url.split('/').pop() ?? '';
  const clean = file.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  if (!clean || clean.length > 26) return `Photo ${index + 1}`;
  return clean;
}

export function VariableProductPanel({
  baseSku,
  defaultRegularPrice,
  defaultSalePrice,
  defaultStockQty,
  currency,
  galleryImages = [],
  attributes,
  variations,
  onAttributesChange,
  onVariationsChange,
}: VariableProductPanelProps) {
  const [activeTab, setActiveTab] = useState<'attributes' | 'variations'>(
    variations.length > 0 ? 'variations' : 'attributes'
  );
  const [newAttrName, setNewAttrName] = useState('');
  const [newAttrValues, setNewAttrValues] = useState('');
  const [newAttrDisplayType, setNewAttrDisplayType] = useState<ProductAttributeDisplayType>('select');
  const [attrFeedback, setAttrFeedback] = useState('');
  const [variationNotice, setVariationNotice] = useState('');

  // Bulk editor & filter controls for variations
  const [bulkField, setBulkField] = useState<'none' | 'regularPrice' | 'salePrice' | 'wholesalePrice' | 'stockQty'>('none');
  const [bulkValue, setBulkValue] = useState('');
  const [filterByAttr, setFilterByAttr] = useState<string>('all');

  // Keep raw text draft per attribute so typing commas feels natural
  const [rawValuesById, setRawValuesById] = useState<Record<string, string>>(() =>
    Object.fromEntries(attributes.map((a) => [a.id, a.values.join(', ')]))
  );

  const variationAttributes = useMemo(
    () => attributes.filter((a) => a.usedForVariations && a.name.trim() && a.values.length > 0),
    [attributes]
  );

  const uniqueGalleryImages = useMemo(
    () => Array.from(new Set(galleryImages.map((u) => u.trim()).filter(Boolean))),
    [galleryImages]
  );

  const priceSummary = useMemo(
    () =>
      getProductPriceSummary({
        productType: 'variable',
        regularPrice: defaultRegularPrice,
        salePrice: defaultSalePrice,
        variations,
      }),
    [defaultRegularPrice, defaultSalePrice, variations]
  );

  const totalStock = useMemo(
    () =>
      getProductTotalStock({
        productType: 'variable',
        stockQty: 0,
        variations,
      }),
    [variations]
  );

  const filterOptions = useMemo(() => {
    const opts: Array<{ key: string; label: string }> = [];
    for (const attr of variationAttributes) {
      for (const val of attr.values) {
        opts.push({ key: `${attr.name}:::${val}`, label: `${attr.name}: ${val}` });
      }
    }
    return opts;
  }, [variationAttributes]);

  const visibleVariations = useMemo(() => {
    if (filterByAttr === 'all') return variations;
    const [attrName, attrValue] = filterByAttr.split(':::');
    if (!attrName || !attrValue) return variations;
    return variations.filter((v) => v.attributes[attrName] === attrValue);
  }, [variations, filterByAttr]);

  const addAttribute = (
    nameInput: string,
    valuesInput: string,
    explicitDisplayType?: ProductAttributeDisplayType
  ) => {
    setAttrFeedback('');
    const cleanName = nameInput.trim();
    const parsedValues = parseAttributeValues(valuesInput);
    if (!cleanName) {
      setAttrFeedback('Enter an attribute name (for example, Size or Color).');
      return;
    }
    if (parsedValues.length === 0) {
      setAttrFeedback('Enter at least one value separated by commas or pipes (for example, S, M, L).');
      return;
    }
    if (attributes.some((a) => a.name.trim().toLowerCase() === cleanName.toLowerCase())) {
      setAttrFeedback(`An attribute named "${cleanName}" already exists.`);
      return;
    }

    const inferredType =
      explicitDisplayType ??
      inferAttributeDisplayType({ name: cleanName });

    const id = createLocalId('attr');
    const nextAttr: ProductAttribute = {
      id,
      name: cleanName,
      values: parsedValues,
      usedForVariations: true,
      displayType: inferredType,
      swatches: inferredType === 'color' ? buildSwatchesMap(parsedValues) : undefined,
    };
    onAttributesChange([...attributes, nextAttr]);
    setRawValuesById((prev) => ({ ...prev, [id]: parsedValues.join(', ') }));
    setNewAttrName('');
    setNewAttrValues('');
    setNewAttrDisplayType('select');
  };

  const updateAttributeName = (id: string, nextName: string) => {
    onAttributesChange(attributes.map((a) => (a.id === id ? { ...a, name: nextName } : a)));
  };

  const updateAttributeDisplayType = (id: string, displayType: ProductAttributeDisplayType) => {
    onAttributesChange(
      attributes.map((a) => {
        if (a.id !== id) return a;
        return {
          ...a,
          displayType,
          swatches: displayType === 'color' ? buildSwatchesMap(a.values, a.swatches) : a.swatches,
        };
      })
    );
  };

  const updateAttributeSwatch = (id: string, valueName: string, hex: string) => {
    onAttributesChange(
      attributes.map((a) => {
        if (a.id !== id) return a;
        return {
          ...a,
          swatches: {
            ...(a.swatches ?? {}),
            [valueName]: hex.toUpperCase(),
          },
        };
      })
    );
  };

  const updateAttributeValuesRaw = (id: string, raw: string) => {
    setRawValuesById((prev) => ({ ...prev, [id]: raw }));
    const parsed = parseAttributeValues(raw);
    onAttributesChange(
      attributes.map((a) => {
        if (a.id !== id) return a;
        const displayType = inferAttributeDisplayType(a);
        return {
          ...a,
          values: parsed,
          swatches: displayType === 'color' ? buildSwatchesMap(parsed, a.swatches) : a.swatches,
        };
      })
    );
  };

  const toggleAttributeUsedForVariations = (id: string) => {
    onAttributesChange(
      attributes.map((a) =>
        a.id === id ? { ...a, usedForVariations: !a.usedForVariations } : a
      )
    );
  };

  const removeAttribute = (id: string) => {
    onAttributesChange(attributes.filter((a) => a.id !== id));
    setRawValuesById((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleGenerateAllVariations = () => {
    setVariationNotice('');
    if (variationAttributes.length === 0) {
      setAttrFeedback('Add at least one attribute marked "Used for variations" before generating variations.');
      setActiveTab('attributes');
      return;
    }

    const { variations: generated, truncated } = generateVariationCombinations({
      attributes,
      existingVariations: variations,
      baseSku,
      defaultRegularPrice,
      defaultSalePrice,
      defaultStockQty,
    });

    onVariationsChange(generated);
    setFilterByAttr('all');
    setActiveTab('variations');
    setVariationNotice(
      truncated
        ? `Generated the first ${MAX_GENERATED_VARIATIONS} variations (maximum per product).`
        : `${generated.length} ${generated.length === 1 ? 'variation' : 'variations'} ready. Existing prices and SKUs were preserved.`
    );
  };

  const handleAddManualVariation = () => {
    setVariationNotice('');
    if (variationAttributes.length === 0) {
      setAttrFeedback('Define at least one attribute first to add a variation.');
      setActiveTab('attributes');
      return;
    }

    const defaultAttrs: Record<string, string> = {};
    for (const attr of variationAttributes) {
      defaultAttrs[attr.name] = attr.values[0] ?? '';
    }

    const nextVar: ProductVariation = {
      id: createLocalId('var'),
      sku: `${baseSku.trim() || 'SKU'}-V${variations.length + 1}`,
      attributes: defaultAttrs,
      regularPrice: defaultRegularPrice > 0 ? defaultRegularPrice : 100,
      salePrice: null,
      wholesalePrice: null,
      stockQty: Math.max(0, defaultStockQty),
      enabled: true,
    };
    onVariationsChange([...variations, nextVar]);
  };

  const updateVariation = (id: string, patch: Partial<ProductVariation>) => {
    onVariationsChange(variations.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  };

  const updateVariationAttributeValue = (id: string, attrName: string, value: string) => {
    onVariationsChange(
      variations.map((v) =>
        v.id === id
          ? { ...v, attributes: { ...v.attributes, [attrName]: value } }
          : v
      )
    );
  };

  const removeVariation = (id: string) => {
    onVariationsChange(variations.filter((v) => v.id !== id));
  };

  const handleApplyBulk = () => {
    if (bulkField === 'none' || visibleVariations.length === 0) return;
    const targetIds = new Set(visibleVariations.map((v) => v.id));
    const scopeLabel =
      filterByAttr === 'all'
        ? `all ${variations.length} variations`
        : `${visibleVariations.length} filtered variations`;

    if ((bulkField === 'salePrice' || bulkField === 'wholesalePrice') && bulkValue.trim() === '') {
      onVariationsChange(
        variations.map((v) => {
          if (!targetIds.has(v.id)) return v;
          return bulkField === 'salePrice' ? { ...v, salePrice: null } : { ...v, wholesalePrice: null };
        })
      );
      setVariationNotice(
        bulkField === 'salePrice'
          ? `Cleared sale price for ${scopeLabel}.`
          : `Cleared wholesale price overrides for ${scopeLabel}.`
      );
      setBulkField('none');
      return;
    }

    const num = Number(bulkValue);
    if (!Number.isFinite(num) || num < 0) return;

    if (bulkField === 'regularPrice' && num > 0) {
      onVariationsChange(
        variations.map((v) => (targetIds.has(v.id) ? { ...v, regularPrice: num } : v))
      );
      setVariationNotice(`Set regular price to ${num} MAD for ${scopeLabel}.`);
    } else if (bulkField === 'salePrice') {
      onVariationsChange(
        variations.map((v) =>
          targetIds.has(v.id)
            ? { ...v, salePrice: num > 0 && num < v.regularPrice ? num : null }
            : v
        )
      );
      setVariationNotice(`Updated sale price to ${num} MAD for ${scopeLabel}.`);
    } else if (bulkField === 'wholesalePrice') {
      onVariationsChange(
        variations.map((v) =>
          targetIds.has(v.id)
            ? { ...v, wholesalePrice: num > 0 && num < v.regularPrice ? num : null }
            : v
        )
      );
      setVariationNotice(`Updated wholesale price to ${num} MAD for ${scopeLabel}.`);
    } else if (bulkField === 'stockQty') {
      const qty = Math.round(num);
      onVariationsChange(
        variations.map((v) => (targetIds.has(v.id) ? { ...v, stockQty: qty } : v))
      );
      setVariationNotice(`Set stock quantity to ${qty} for ${scopeLabel}.`);
    }

    setBulkValue('');
    setBulkField('none');
  };

  return (
    <div className="space-y-4">
      {/* WooCommerce-style Product Data Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div
          role="tablist"
          aria-label="Variable product sections"
          className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-md"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'attributes'}
            onClick={() => setActiveTab('attributes')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'attributes'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Attributes ({attributes.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'variations'}
            onClick={() => setActiveTab('variations')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'variations'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Variations ({variations.length})
          </button>
        </div>

        {/* Live Summary Metadata */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          <span>
            {variations.length > 0
              ? priceSummary.isRange
                ? `${formatMoney(priceSummary.minPrice, currency)} – ${formatMoney(priceSummary.maxPrice, currency)}`
                : formatMoney(priceSummary.minPrice, currency)
              : 'No prices yet'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{totalStock} total stock</span>
        </div>
      </div>

      {/* ATTRIBUTES TAB */}
      {activeTab === 'attributes' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Define options such as Color (with hex swatches), Size, or Volume to generate variations.
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {ATTRIBUTE_PRESETS.map((preset) => {
                const exists = attributes.some(
                  (a) => a.name.trim().toLowerCase() === preset.name.toLowerCase()
                );
                return (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={exists}
                    onClick={() => addAttribute(preset.name, preset.values, preset.displayType)}
                    className="px-2.5 py-1 text-[11px] font-medium text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 hover:bg-teal-50 dark:hover:bg-teal-950/40 disabled:opacity-40 disabled:cursor-not-allowed rounded cursor-pointer whitespace-nowrap"
                  >
                    + {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Add New Attribute Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end p-3.5 rounded-md bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
            <div className="sm:col-span-3">
              <label
                htmlFor="new-attr-name"
                className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Attribute Name
              </label>
              <input
                id="new-attr-name"
                type="text"
                value={newAttrName}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewAttrName(val);
                  setNewAttrDisplayType(inferAttributeDisplayType({ name: val }));
                }}
                placeholder="e.g. Color or Size"
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-4">
              <label
                htmlFor="new-attr-values"
                className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Value(s) <span className="text-slate-400">(comma or |)</span>
              </label>
              <input
                id="new-attr-values"
                type="text"
                value={newAttrValues}
                onChange={(e) => setNewAttrValues(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addAttribute(newAttrName, newAttrValues, newAttrDisplayType);
                  }
                }}
                placeholder="Sand, Teal, Obsidian"
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-3">
              <label
                htmlFor="new-attr-display-type"
                className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Display Style
              </label>
              <select
                id="new-attr-display-type"
                value={newAttrDisplayType}
                onChange={(e) =>
                  setNewAttrDisplayType(e.target.value as ProductAttributeDisplayType)
                }
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                <option value="color">Color Swatch</option>
                <option value="size">Size Buttons</option>
                <option value="select">Standard Select</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <button
                type="button"
                onClick={() => addAttribute(newAttrName, newAttrValues, newAttrDisplayType)}
                className="w-full inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 dark:bg-teal-800 hover:bg-teal-800 dark:hover:bg-teal-700 rounded cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>

          {attrFeedback && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400">
              {attrFeedback}
            </p>
          )}

          {/* Configured Attributes List */}
          {attributes.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-md">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                No attributes added yet
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Use a preset above or enter your first custom attribute, then generate variations.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
              {attributes.map((attr) => {
                const effectiveDisplayType = inferAttributeDisplayType(attr);
                return (
                  <div
                    key={attr.id}
                    className="p-3.5 bg-white dark:bg-slate-900/70 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                          Name
                        </label>
                        <input
                          type="text"
                          value={attr.name}
                          onChange={(e) => updateAttributeName(attr.id, e.target.value)}
                          aria-label={`Attribute name ${attr.name}`}
                          className="w-full px-2.5 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                          Values ({attr.values.length})
                        </label>
                        <input
                          type="text"
                          value={rawValuesById[attr.id] ?? attr.values.join(', ')}
                          onChange={(e) => updateAttributeValuesRaw(attr.id, e.target.value)}
                          aria-label={`Values for ${attr.name}`}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                          Display Style
                        </label>
                        <select
                          aria-label={`Display style for ${attr.name}`}
                          value={effectiveDisplayType}
                          onChange={(e) =>
                            updateAttributeDisplayType(
                              attr.id,
                              e.target.value as ProductAttributeDisplayType
                            )
                          }
                          className="w-full px-2 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                        >
                          <option value="color">Color Swatch</option>
                          <option value="size">Size Buttons</option>
                          <option value="select">Standard Select</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-3 sm:pt-4 whitespace-nowrap">
                          <input
                            type="checkbox"
                            checked={attr.usedForVariations}
                            onChange={() => toggleAttributeUsedForVariations(attr.id)}
                            className="rounded border-slate-300"
                          />
                          Variations
                        </label>
                      </div>
                      <div className="sm:col-span-1 flex justify-end pt-3 sm:pt-4">
                        <button
                          type="button"
                          onClick={() => removeAttribute(attr.id)}
                          aria-label={`Remove attribute ${attr.name}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Inline Color Swatch Hex Pickers */}
                    {effectiveDisplayType === 'color' && attr.values.length > 0 && (
                      <div
                        data-testid={`swatch-editor-${attr.name.toLowerCase()}`}
                        className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80"
                      >
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 mb-2">
                          <Palette className="w-3.5 h-3.5 text-teal-700" />
                          <span>Color Swatches</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {attr.values.map((val) => {
                            const hex = resolveColorHex(val, attr.swatches);
                            return (
                              <label
                                key={val}
                                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 text-xs cursor-pointer"
                              >
                                <input
                                  type="color"
                                  value={hex}
                                  aria-label={`Swatch color for ${val}`}
                                  onChange={(e) =>
                                    updateAttributeSwatch(attr.id, val, e.target.value)
                                  }
                                  className="w-5 h-5 rounded-full border-0 p-0 bg-transparent cursor-pointer"
                                />
                                <span className="font-medium text-slate-800 dark:text-slate-200">
                                  {val}
                                </span>
                                <span className="text-[10px] font-mono text-slate-400">
                                  {hex}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleGenerateAllVariations}
              disabled={variationAttributes.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-45 disabled:cursor-not-allowed rounded-md cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Generate All Variations
            </button>
          </div>
        </div>
      )}

      {/* VARIATIONS TAB */}
      {activeTab === 'variations' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleGenerateAllVariations}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Generate all variations
              </button>
              <button
                type="button"
                onClick={handleAddManualVariation}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add variation
              </button>
            </div>

            {variations.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {variations.length > 4 && filterOptions.length > 0 && (
                  <select
                    aria-label="Filter variations by attribute"
                    value={filterByAttr}
                    onChange={(e) => setFilterByAttr(e.target.value)}
                    className="px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                  >
                    <option value="all">All variations ({variations.length})</option>
                    {filterOptions.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                )}

                <select
                  aria-label="Bulk edit variations"
                  value={bulkField}
                  onChange={(e) => {
                    setBulkField(e.target.value as typeof bulkField);
                    setBulkValue('');
                  }}
                  className="px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                >
                  <option value="none">Bulk actions...</option>
                  <option value="regularPrice">Set regular price (MAD)</option>
                  <option value="salePrice">Set sale price (MAD)</option>
                  <option value="wholesalePrice">Set wholesale price (MAD)</option>
                  <option value="stockQty">Set stock quantity</option>
                </select>
                {bulkField !== 'none' && (
                  <>
                    <input
                      type="number"
                      min="0"
                      step={bulkField === 'stockQty' ? '1' : '0.01'}
                      value={bulkValue}
                      onChange={(e) => setBulkValue(e.target.value)}
                      placeholder={
                        bulkField === 'salePrice' || bulkField === 'wholesalePrice'
                          ? 'Empty to clear'
                          : 'Value'
                      }
                      className="w-28 px-2.5 py-1.5 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={handleApplyBulk}
                      className="px-2.5 py-1.5 text-xs font-medium text-white bg-slate-900 dark:bg-teal-800 rounded-md cursor-pointer"
                    >
                      Apply
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {variationNotice && (
            <p className="text-xs text-teal-800 dark:text-teal-300 bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900 rounded-md px-3 py-2">
              {variationNotice}
            </p>
          )}

          {variations.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-md">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                No variations configured yet
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {variationAttributes.length > 0
                  ? 'Click "Generate all variations" above to create every combination automatically.'
                  : 'Switch to the Attributes tab first to define options like Color or Size.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-2.5 font-medium">Variation</th>
                    <th className="py-2.5 px-2 font-medium">SKU</th>
                    <th className="py-2.5 px-2 font-medium whitespace-nowrap">Regular</th>
                    <th className="py-2.5 px-2 font-medium whitespace-nowrap">Sale</th>
                    <th className="py-2.5 px-2 font-medium whitespace-nowrap">Wholesale</th>
                    <th className="py-2.5 px-2 font-medium">Stock</th>
                    {uniqueGalleryImages.length > 0 && (
                      <th className="py-2.5 px-2 font-medium">Image</th>
                    )}
                    <th className="py-2.5 px-1.5 font-medium text-center">On</th>
                    <th className="py-2.5 px-2 font-medium text-right">
                      <span className="sr-only">Remove</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleVariations.map((v, idx) => (
                    <tr
                      key={v.id}
                      className={v.enabled ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/70 dark:bg-slate-950/60 opacity-65'}
                    >
                      <td className="py-2 px-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {variationAttributes.length > 0 ? (
                            variationAttributes.map((attr) => {
                              const currentVal = v.attributes[attr.name] ?? '';
                              const isColorAttr = inferAttributeDisplayType(attr) === 'color';
                              const swatchHex = isColorAttr && currentVal
                                ? resolveColorHex(currentVal, attr.swatches)
                                : null;
                              return (
                                <div key={attr.id} className="inline-flex items-center gap-1">
                                  {swatchHex && (
                                    <span
                                      aria-hidden="true"
                                      className="w-3 h-3 rounded-full border border-slate-300 shrink-0"
                                      style={{ backgroundColor: swatchHex }}
                                    />
                                  )}
                                  <select
                                    aria-label={`Variation ${idx + 1} ${attr.name}`}
                                    value={currentVal}
                                    onChange={(e) =>
                                      updateVariationAttributeValue(v.id, attr.name, e.target.value)
                                    }
                                    className="px-1.5 py-1 text-[11px] border border-slate-200 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
                                  >
                                    {attr.values.map((val) => (
                                      <option key={val} value={val}>
                                        {attr.name}: {val}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              );
                            })
                          ) : (
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {formatVariationLabel(v.attributes) || `Variation ${idx + 1}`}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={v.sku}
                          aria-label={`SKU for variation ${idx + 1}`}
                          onChange={(e) => updateVariation(v.id, { sku: e.target.value })}
                          className="w-28 px-2 py-1 text-[11px] font-mono border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min="1"
                          step="0.01"
                          value={v.regularPrice}
                          aria-label={`Regular price for variation ${idx + 1}`}
                          onChange={(e) =>
                            updateVariation(v.id, { regularPrice: Number(e.target.value) || 0 })
                          }
                          className="w-18 px-2 py-1 text-xs font-mono tabular-nums border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={v.salePrice ?? ''}
                          placeholder="—"
                          aria-label={`Sale price for variation ${idx + 1}`}
                          onChange={(e) =>
                            updateVariation(v.id, {
                              salePrice: e.target.value.trim() ? Number(e.target.value) : null,
                            })
                          }
                          className="w-18 px-2 py-1 text-xs font-mono tabular-nums border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={v.wholesalePrice ?? ''}
                          placeholder="—"
                          aria-label={`Wholesale price for variation ${idx + 1}`}
                          onChange={(e) =>
                            updateVariation(v.id, {
                              wholesalePrice: e.target.value.trim()
                                ? Number(e.target.value)
                                : null,
                            })
                          }
                          className="w-18 px-2 py-1 text-xs font-mono tabular-nums border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min="0"
                          value={v.stockQty}
                          aria-label={`Stock for variation ${idx + 1}`}
                          onChange={(e) =>
                            updateVariation(v.id, {
                              stockQty: Math.max(0, Math.round(Number(e.target.value) || 0)),
                            })
                          }
                          className="w-16 px-2 py-1 text-xs font-mono tabular-nums border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                        />
                      </td>
                      {uniqueGalleryImages.length > 0 && (
                        <td className="py-2 px-2">
                          <select
                            aria-label={`Image for variation ${idx + 1}`}
                            value={v.image ?? ''}
                            onChange={(e) =>
                              updateVariation(v.id, {
                                image: e.target.value || undefined,
                              })
                            }
                            className="w-28 px-1.5 py-1 text-[11px] border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
                          >
                            <option value="">Default</option>
                            {uniqueGalleryImages.map((imgUrl, imgIdx) => (
                              <option key={imgUrl} value={imgUrl}>
                                {formatImageLabel(imgUrl, imgIdx)}
                              </option>
                            ))}
                          </select>
                        </td>
                      )}
                      <td className="py-2 px-1.5 text-center">
                        <input
                          type="checkbox"
                          checked={v.enabled}
                          aria-label={`Enable variation ${idx + 1}`}
                          onChange={(e) => updateVariation(v.id, { enabled: e.target.checked })}
                          className="rounded border-slate-300 cursor-pointer"
                        />
                      </td>
                      <td className="py-2 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeVariation(v.id)}
                          aria-label={`Delete variation ${idx + 1}`}
                          className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
