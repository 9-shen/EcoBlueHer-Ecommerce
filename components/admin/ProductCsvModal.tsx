'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import {
  autoMapCsvHeaders,
  buildProductsFromCsvImport,
  DEFAULT_EXPORT_FIELDS,
  exportProductsToCsv,
  generateSampleProductsCsv,
  parseCsvText,
  PRODUCT_CSV_FIELDS,
  type CsvImportResult,
  type ProductCsvTargetField,
} from '@/lib/product-csv';
import type { Category, Product, ProductType } from '@/lib/types';

export type CsvModalMode = 'export' | 'import';

interface ProductCsvModalProps {
  mode: CsvModalMode;
  allProducts: Product[];
  filteredProducts: Product[];
  categories: Category[];
  onClose: () => void;
  onCommitImport: (
    products: Product[],
    summary: { createdCount: number; updatedCount: number; variationsAttached: number }
  ) => void;
}

function triggerCsvDownload(csvText: string, filename: string) {
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const FIELD_GROUPS = [
  'Core',
  'Pricing & Stock',
  'Attributes & Variants',
  'Media & Catalog',
  'Commissions',
] as const;

export function ProductCsvModal({
  mode,
  allProducts,
  filteredProducts,
  categories,
  onClose,
  onCommitImport,
}: ProductCsvModalProps) {
  // Export state
  const [exportScope, setExportScope] = useState<'all' | 'filtered' | ProductType>('all');
  const [includeVariations, setIncludeVariations] = useState(true);
  const [selectedFields, setSelectedFields] =
    useState<Exclude<ProductCsvTargetField, 'ignore'>[]>(DEFAULT_EXPORT_FIELDS);

  // Import state
  const [importStep, setImportStep] = useState<1 | 2 | 3>(1);
  const [fileName, setFileName] = useState('');
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [columnMapping, setColumnMapping] = useState<Record<number, ProductCsvTargetField>>({});
  const [updateExistingBySku, setUpdateExistingBySku] = useState(true);
  const [parseError, setParseError] = useState('');
  const [importResult, setImportResult] = useState<CsvImportResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Export preview calculation
  const exportPreview = useMemo(() => {
    const source = exportScope === 'filtered' ? filteredProducts : allProducts;
    const typeFilter: 'all' | ProductType =
      exportScope === 'simple' || exportScope === 'variable' ? exportScope : 'all';
    return exportProductsToCsv(source, categories, {
      fields: selectedFields,
      includeVariations,
      typeFilter,
    });
  }, [exportScope, filteredProducts, allProducts, categories, selectedFields, includeVariations]);

  // Dry-run import preview during Step 2
  const mappingDryRun = useMemo(() => {
    if (importStep !== 2 || csvHeaders.length === 0) return null;
    return buildProductsFromCsvImport({
      headers: csvHeaders,
      rows: csvRows,
      mapping: columnMapping,
      existingProducts: allProducts,
      categories,
      updateExistingBySku,
    });
  }, [importStep, csvHeaders, csvRows, columnMapping, allProducts, categories, updateExistingBySku]);

  const mappedColumnsCount = useMemo(
    () => Object.values(columnMapping).filter((v) => v && v !== 'ignore').length,
    [columnMapping]
  );

  const toggleExportField = (key: Exclude<ProductCsvTargetField, 'ignore'>) => {
    setSelectedFields((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleDownloadExport = () => {
    if (selectedFields.length === 0) return;
    triggerCsvDownload(exportPreview.csv, 'ecoblueher-products-export.csv');
    onClose();
  };

  const loadCsvContent = (text: string, label: string) => {
    setParseError('');
    const parsed = parseCsvText(text);
    if (parsed.headers.length === 0 || parsed.rows.length === 0) {
      setParseError('This CSV file appears empty or has no data rows beneath the header.');
      return;
    }
    setFileName(label);
    setCsvHeaders(parsed.headers);
    setCsvRows(parsed.rows);
    setColumnMapping(autoMapCsvHeaders(parsed.headers));
    setImportStep(2);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      loadCsvContent(text, file.name);
    } catch {
      setParseError('Could not read the selected CSV file. Please verify it is UTF-8 text.');
    }
  };

  const handleLoadSampleCsv = () => {
    loadCsvContent(generateSampleProductsCsv(), 'ecoblueher-sample-products.csv');
  };

  const handleDownloadSampleCsv = () => {
    triggerCsvDownload(generateSampleProductsCsv(), 'ecoblueher-sample-products.csv');
  };

  const handleRunImport = () => {
    const result = buildProductsFromCsvImport({
      headers: csvHeaders,
      rows: csvRows,
      mapping: columnMapping,
      existingProducts: allProducts,
      categories,
      updateExistingBySku,
    });
    if (result.productsToUpsert.length > 0) {
      onCommitImport(result.productsToUpsert, {
        createdCount: result.createdCount,
        updatedCount: result.updatedCount,
        variationsAttached: result.variationsAttached,
      });
    }
    setImportResult(result);
    setImportStep(3);
  };

  const getMappedSamplePreview = (row: string[], target: Exclude<ProductCsvTargetField, 'ignore'>) => {
    for (const [colStr, mapped] of Object.entries(columnMapping)) {
      if (mapped === target) return row[Number(colStr)]?.trim() || '—';
    }
    return '—';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'export' ? 'Export Products CSV' : 'Import Products CSV'}
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-4xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-teal-800 dark:text-teal-400 shrink-0" />
            <div>
              <h2 className="font-display text-lg font-medium text-slate-900 dark:text-white">
                {mode === 'export'
                  ? 'Export Products to CSV'
                  : 'Import Products from CSV'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {mode === 'export'
                  ? 'WooCommerce-compatible CSV including Simple products, Variable products, and Variations.'
                  : 'Upload any product CSV, map columns to catalog fields, and import Simple & Variable products.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close CSV dialog"
            className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* EXPORT MODE */}
        {mode === 'export' && (
          <>
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="csv-export-scope"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Products to Export
                  </label>
                  <select
                    id="csv-export-scope"
                    value={exportScope}
                    onChange={(e) => setExportScope(e.target.value as typeof exportScope)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                  >
                    <option value="all">All products ({allProducts.length})</option>
                    <option value="filtered">Current filtered view ({filteredProducts.length})</option>
                    <option value="simple">Simple products only</option>
                    <option value="variable">Variable products only</option>
                  </select>
                </div>

                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeVariations}
                      onChange={(e) => setIncludeVariations(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Export child variation rows (WooCommerce format)
                  </label>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Columns to Include ({selectedFields.length} / {PRODUCT_CSV_FIELDS.length})
                  </h3>
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => setSelectedFields(PRODUCT_CSV_FIELDS.map((f) => f.key))}
                      className="text-teal-800 dark:text-teal-400 hover:underline cursor-pointer"
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedFields(DEFAULT_EXPORT_FIELDS)}
                      className="text-slate-600 dark:text-slate-400 hover:underline cursor-pointer"
                    >
                      WooCommerce defaults
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 p-4 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  {PRODUCT_CSV_FIELDS.map((field) => (
                    <label
                      key={field.key}
                      className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer py-1"
                    >
                      <input
                        type="checkbox"
                        checked={selectedFields.includes(field.key)}
                        onChange={() => toggleExportField(field.key)}
                        className="rounded border-slate-300"
                      />
                      <span className="truncate">{field.exportHeader}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                Ready: {exportPreview.productCount} products · {exportPreview.variationRowCount}{' '}
                variation rows
              </p>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={selectedFields.length === 0 || exportPreview.productCount === 0}
                  onClick={handleDownloadExport}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-45 rounded-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Generate & Download CSV
                </button>
              </div>
            </div>
          </>
        )}

        {/* IMPORT MODE */}
        {mode === 'import' && (
          <>
            {/* Step Progress Indicator */}
            <div className="px-6 py-3 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex items-center gap-4 text-xs">
              {[
                { num: 1, label: '1. Upload CSV' },
                { num: 2, label: '2. Column Mapping' },
                { num: 3, label: '3. Import Complete' },
              ].map((s, idx) => (
                <React.Fragment key={s.num}>
                  <span
                    className={
                      importStep === s.num
                        ? 'font-semibold text-teal-800 dark:text-teal-400'
                        : importStep > s.num
                          ? 'text-slate-700 dark:text-slate-300'
                          : 'text-slate-400 dark:text-slate-500'
                    }
                  >
                    {s.label}
                  </span>
                  {idx < 2 && <span className="text-slate-300 dark:text-slate-700">/</span>}
                </React.Fragment>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* STEP 1: UPLOAD */}
              {importStep === 1 && (
                <div className="space-y-5">
                  <input
                    ref={fileInputRef}
                    id="product-csv-upload"
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleFileSelected}
                    className="sr-only"
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full border border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-700 dark:hover:border-teal-500 rounded-lg p-10 text-center transition-colors cursor-pointer"
                  >
                    <Upload className="w-7 h-7 mx-auto text-slate-400" />
                    <p className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
                      Choose a CSV file from your computer
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Supports WooCommerce exports, Shopify CSVs, or custom spreadsheets with Simple, Variable, and Variation rows.
                    </p>
                  </button>

                  {parseError && (
                    <div
                      role="alert"
                      className="flex items-center gap-2 px-4 py-3 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-md"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{parseError}</span>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={updateExistingBySku}
                        onChange={(e) => setUpdateExistingBySku(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      Update existing products that match by SKU
                    </label>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadSampleCsv}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Sample CSV
                      </button>
                      <button
                        type="button"
                        onClick={handleLoadSampleCsv}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 hover:bg-teal-50 dark:hover:bg-teal-950/40 rounded-md cursor-pointer"
                      >
                        Load Sample CSV to Map
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: COLUMN MAPPING */}
              {importStep === 2 && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {fileName}
                      </span>
                      <span className="mx-2">·</span>
                      <span className="font-mono tabular-nums">{csvRows.length} rows detected</span>
                      <span className="mx-2">·</span>
                      <span className="font-mono tabular-nums text-teal-800 dark:text-teal-400 font-medium">
                        {mappedColumnsCount} / {csvHeaders.length} columns mapped
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setColumnMapping(autoMapCsvHeaders(csvHeaders))}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Auto-Map
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setColumnMapping(
                            Object.fromEntries(csvHeaders.map((_, idx) => [idx, 'ignore']))
                          )
                        }
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        Clear All
                      </button>
                    </div>
                  </div>

                  {/* Column Mapping Table */}
                  <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-4 font-medium w-1/4">CSV Column Header</th>
                          <th className="py-2.5 px-4 font-medium w-1/3">Sample Values</th>
                          <th className="py-2.5 px-4 font-medium">Map to Product Field</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {csvHeaders.map((header, colIdx) => {
                          const samples = csvRows
                            .slice(0, 2)
                            .map((r) => r[colIdx]?.trim())
                            .filter(Boolean)
                            .join(' / ');
                          const currentTarget = columnMapping[colIdx] ?? 'ignore';

                          return (
                            <tr
                              key={`${header}-${colIdx}`}
                              className="bg-white dark:bg-slate-900 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                            >
                              <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                                {header || `Column ${colIdx + 1}`}
                              </td>
                              <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs">
                                {samples || <span className="italic text-slate-400">Empty</span>}
                              </td>
                              <td className="py-2.5 px-4">
                                <select
                                  aria-label={`Map CSV column ${header || colIdx + 1}`}
                                  value={currentTarget}
                                  onChange={(e) =>
                                    setColumnMapping((prev) => ({
                                      ...prev,
                                      [colIdx]: e.target.value as ProductCsvTargetField,
                                    }))
                                  }
                                  className={`w-full px-2.5 py-1.5 text-xs border rounded-md bg-white dark:bg-slate-950 ${
                                    currentTarget === 'ignore'
                                      ? 'border-slate-200 dark:border-slate-700 text-slate-500'
                                      : 'border-teal-600/60 dark:border-teal-500/60 text-slate-900 dark:text-slate-100 font-medium'
                                  }`}
                                >
                                  <option value="ignore">Do not import (Ignore)</option>
                                  {FIELD_GROUPS.map((group) => (
                                    <optgroup key={group} label={group}>
                                      {PRODUCT_CSV_FIELDS.filter((f) => f.group === group).map(
                                        (field) => (
                                          <option key={field.key} value={field.key}>
                                            {field.label}
                                          </option>
                                        )
                                      )}
                                    </optgroup>
                                  ))}
                                </select>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mapped Row Preview */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Mapped Preview (First {Math.min(4, csvRows.length)} Rows)
                    </h3>
                    <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                          <tr>
                            <th className="py-2 px-3 font-medium">Type</th>
                            <th className="py-2 px-3 font-medium">SKU</th>
                            <th className="py-2 px-3 font-medium">Title</th>
                            <th className="py-2 px-3 font-medium">Regular Price</th>
                            <th className="py-2 px-3 font-medium">Stock</th>
                            <th className="py-2 px-3 font-medium">Parent SKU</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                          {csvRows.slice(0, 4).map((row, idx) => (
                            <tr key={idx}>
                              <td className="py-2 px-3 text-slate-700 dark:text-slate-300">
                                {getMappedSamplePreview(row, 'type')}
                              </td>
                              <td className="py-2 px-3 text-slate-700 dark:text-slate-300">
                                {getMappedSamplePreview(row, 'sku')}
                              </td>
                              <td className="py-2 px-3 font-sans text-slate-900 dark:text-slate-100 truncate max-w-[200px]">
                                {getMappedSamplePreview(row, 'title')}
                              </td>
                              <td className="py-2 px-3 tabular-nums">
                                {getMappedSamplePreview(row, 'regularPrice')}
                              </td>
                              <td className="py-2 px-3 tabular-nums">
                                {getMappedSamplePreview(row, 'stockQty')}
                              </td>
                              <td className="py-2 px-3 text-slate-500">
                                {getMappedSamplePreview(row, 'parentSku')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {mappingDryRun && (
                    <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        Preview: <strong>{mappingDryRun.createdCount}</strong> new ·{' '}
                        <strong>{mappingDryRun.updatedCount}</strong> updated ·{' '}
                        <strong>{mappingDryRun.variationsAttached}</strong> variations linked
                        {mappingDryRun.skippedRows > 0 && (
                          <span className="text-amber-700 dark:text-amber-400">
                            {' '}
                            · {mappingDryRun.skippedRows} skipped
                          </span>
                        )}
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={updateExistingBySku}
                          onChange={(e) => setUpdateExistingBySku(e.target.checked)}
                          className="rounded border-slate-300"
                        />
                        Update matching SKUs
                      </label>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 3: IMPORT SUMMARY */}
              {importStep === 3 && importResult && (
                <div className="space-y-5 py-2">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                        Import Completed
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Your catalog has been updated with the mapped products and variations from{' '}
                        <span className="font-mono">{fileName}</span>.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                      <p className="text-[11px] text-slate-500">Created</p>
                      <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                        {importResult.createdCount}
                      </p>
                    </div>
                    <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                      <p className="text-[11px] text-slate-500">Updated</p>
                      <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                        {importResult.updatedCount}
                      </p>
                    </div>
                    <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                      <p className="text-[11px] text-slate-500">Variations Linked</p>
                      <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-teal-800 dark:text-teal-400">
                        {importResult.variationsAttached}
                      </p>
                    </div>
                    <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                      <p className="text-[11px] text-slate-500">Skipped Rows</p>
                      <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                        {importResult.skippedRows}
                      </p>
                    </div>
                  </div>

                  {importResult.warnings.length > 0 && (
                    <div className="p-4 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 space-y-1.5">
                      <p className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                        Import Notes ({importResult.warnings.length})
                      </p>
                      <ul className="space-y-1 text-xs text-amber-800 dark:text-amber-200 list-disc pl-4">
                        {importResult.warnings.slice(0, 8).map((w, idx) => (
                          <li key={idx}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Import Footer */}
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex items-center justify-between gap-3">
              {importStep === 1 && (
                <>
                  <span className="text-xs text-slate-500">
                    Next: Map CSV columns to product & variation fields
                  </span>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 rounded-md cursor-pointer"
                  >
                    Cancel
                  </button>
                </>
              )}

              {importStep === 2 && (
                <>
                  <button
                    type="button"
                    onClick={() => setImportStep(1)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 rounded-md cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Choose Another File
                  </button>
                  <button
                    type="button"
                    disabled={
                      !mappingDryRun || mappingDryRun.productsToUpsert.length === 0
                    }
                    onClick={handleRunImport}
                    className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-45 rounded-md cursor-pointer"
                  >
                    Run Importer ({mappingDryRun?.productsToUpsert.length ?? 0} Products)
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </>
              )}

              {importStep === 3 && (
                <>
                  <span className="text-xs text-slate-500">
                    All changes are saved in your catalog.
                  </span>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
                  >
                    View Products Catalog
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
