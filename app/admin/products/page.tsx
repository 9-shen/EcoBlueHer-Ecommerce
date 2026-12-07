'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Copy, Download, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { ProductCsvModal, type CsvModalMode } from '@/components/admin/ProductCsvModal';
import { formatMoney } from '@/lib/commission-engine';
import {
  getProductPriceSummary,
  getProductTotalStock,
  getProductType,
} from '@/lib/product-variants';
import { getWholesalePriceSummary } from '@/lib/wholesale-pricing';
import { useApp } from '@/lib/store';
import type { ProductType } from '@/lib/types';

export default function AdminProductsPage() {
  const { state, currency, deleteProduct, duplicateProduct, importProducts } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | ProductType>('all');
  const [csvModalMode, setCsvModalMode] = useState<CsvModalMode | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.products.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (typeFilter !== 'all' && getProductType(p) !== typeFilter) return false;
      if (!q) return true;
      const matchesParent =
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q);
      const matchesVariation = (p.variations ?? []).some((v) =>
        v.sku.toLowerCase().includes(q)
      );
      return matchesParent || matchesVariation;
    });
  }, [state.products, search, statusFilter, typeFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
            Products Catalog
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Manage Simple and Variable products, bulk import with CSV column mapping, and export catalog data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setCsvModalMode('import')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={() => setCsvModalMode('export')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <Link
            href="/admin/products/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title or SKU..."
            aria-label="Search products"
            className="pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md w-64"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Filter by product type"
            className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-md"
          >
            {(
              [
                { value: 'all', label: 'All types' },
                { value: 'simple', label: 'Simple' },
                { value: 'variable', label: 'Variable' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTypeFilter(opt.value)}
                className={`px-3 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  typeFilter === opt.value
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Filter by status"
            className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-md"
          >
            {(['all', 'published', 'draft'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 text-xs font-medium rounded capitalize cursor-pointer whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-medium">Product</th>
                <th className="py-3 px-3 font-medium">Type</th>
                <th className="py-3 px-3 font-medium">SKU</th>
                <th className="py-3 px-3 font-medium">Price</th>
                <th className="py-3 px-3 font-medium text-right">Stock</th>
                <th className="py-3 px-3 font-medium">Commissions</th>
                <th className="py-3 px-3 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-5 text-center text-sm text-slate-500">
                    No products match the active filters.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const cat = state.categories.find((c) => p.categoryIds.includes(c.id));
                  const pType = getProductType(p);
                  const priceSummary = getProductPriceSummary(p);
                  const wsSummary = getWholesalePriceSummary(p);
                  const totalStock = getProductTotalStock(p);
                  const variationCount = p.variations?.length ?? 0;
                  const affLabel =
                    p.affiliateCommissionOverride != null
                      ? p.affiliateCommissionType === 'fixed'
                        ? formatMoney(p.affiliateCommissionOverride, currency)
                        : `${p.affiliateCommissionOverride}%`
                      : 'Default';

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded overflow-hidden bg-slate-100 shrink-0">
                            <SafeImage
                              src={p.featuredImage}
                              alt={p.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[200px]">
                              {p.title}
                            </p>
                            <p className="text-xs text-slate-500 truncate max-w-[200px]">
                              {cat?.name ?? 'Uncategorized'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs whitespace-nowrap">
                        {pType === 'variable' ? (
                          <div>
                            <span className="font-medium text-teal-800 dark:text-teal-400">
                              Variable
                            </span>
                            <span className="block text-[11px] text-slate-500 font-mono tabular-nums">
                              {variationCount} {variationCount === 1 ? 'var' : 'vars'}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-600 dark:text-slate-400">Simple</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {p.sku}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-xs whitespace-nowrap">
                        {pType === 'variable' && priceSummary.isRange ? (
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {formatMoney(priceSummary.minPrice, currency)} –{' '}
                            {formatMoney(priceSummary.maxPrice, currency)}
                          </span>
                        ) : p.salePrice && p.salePrice < p.regularPrice ? (
                          <div>
                            <span className="font-semibold text-teal-800 dark:text-teal-400">
                              {formatMoney(p.salePrice, currency)}
                            </span>
                            <span className="block text-slate-400 line-through">
                              {formatMoney(p.regularPrice, currency)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-900 dark:text-slate-100">
                            {formatMoney(priceSummary.minPrice, currency)}
                          </span>
                        )}
                        {wsSummary && (
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            WS: {formatMoney(wsSummary.minWholesalePrice, currency)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-right text-xs whitespace-nowrap">
                        <span
                          className={
                            totalStock <= p.lowStockThreshold
                              ? 'text-amber-700 dark:text-amber-400 font-semibold'
                              : 'text-slate-700 dark:text-slate-300'
                          }
                        >
                          {totalStock}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        <span className="block">Aff: {affLabel}</span>
                        <span className="text-[11px] text-slate-500">
                          {p.mlmExcluded ? 'MLM Excluded' : 'MLM Eligible'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-xs capitalize text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {p.status}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <Link
                            href={`/admin/products/${p.id}/edit`}
                            aria-label={`Edit ${p.title}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded"
                          >
                            <Pencil className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => duplicateProduct(p.id)}
                            aria-label={`Duplicate ${p.title}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded cursor-pointer"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteProduct(p.id)}
                            aria-label={`Delete ${p.title}`}
                            className="p-1.5 text-slate-500 hover:text-red-600 rounded cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {csvModalMode && (
        <ProductCsvModal
          mode={csvModalMode}
          allProducts={state.products}
          filteredProducts={filtered}
          categories={state.categories}
          onClose={() => setCsvModalMode(null)}
          onCommitImport={(products, summary) => importProducts(products, summary)}
        />
      )}
    </div>
  );
}
