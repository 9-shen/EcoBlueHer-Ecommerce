import { DEFAULT_CATEGORY_ID } from './product-media';
import {
  buildVariationKey,
  getProductType,
  normalizeProductSummaryFields,
  parseAttributeValues,
  slugifySkuToken,
} from './product-variants';
import type {
  Category,
  CommissionValueType,
  Product,
  ProductAttribute,
  ProductType,
  ProductVariation,
} from './types';

export type ProductCsvTargetField =
  | 'ignore'
  | 'type'
  | 'sku'
  | 'title'
  | 'shortDescription'
  | 'longDescription'
  | 'regularPrice'
  | 'salePrice'
  | 'wholesalePrice'
  | 'wholesaleMinQty'
  | 'stockQty'
  | 'status'
  | 'categories'
  | 'parentSku'
  | 'featuredImage'
  | 'galleryImages'
  | 'tags'
  | 'weightKg'
  | 'dimensions'
  | 'attribute1Name'
  | 'attribute1Values'
  | 'attribute2Name'
  | 'attribute2Values'
  | 'attribute3Name'
  | 'attribute3Values'
  | 'affiliateCommissionType'
  | 'affiliateCommissionOverride'
  | 'mlmExcluded';

export interface CsvFieldDefinition {
  key: Exclude<ProductCsvTargetField, 'ignore'>;
  label: string;
  group: 'Core' | 'Pricing & Stock' | 'Attributes & Variants' | 'Media & Catalog' | 'Commissions';
  exportHeader: string;
  requiredHint?: boolean;
}

export const PRODUCT_CSV_FIELDS: CsvFieldDefinition[] = [
  { key: 'type', label: 'Product Type (simple / variable / variation)', group: 'Core', exportHeader: 'Type' },
  { key: 'sku', label: 'SKU', group: 'Core', exportHeader: 'SKU', requiredHint: true },
  { key: 'title', label: 'Product Name / Title', group: 'Core', exportHeader: 'Name', requiredHint: true },
  { key: 'status', label: 'Status (published / draft / private)', group: 'Core', exportHeader: 'Status' },
  { key: 'shortDescription', label: 'Short Description', group: 'Core', exportHeader: 'Short description' },
  { key: 'longDescription', label: 'Long Description', group: 'Core', exportHeader: 'Description' },
  { key: 'regularPrice', label: 'Regular Price (MAD)', group: 'Pricing & Stock', exportHeader: 'Regular price' },
  { key: 'salePrice', label: 'Sale Price (MAD)', group: 'Pricing & Stock', exportHeader: 'Sale price' },
  { key: 'wholesalePrice', label: 'Wholesale Price (MAD)', group: 'Pricing & Stock', exportHeader: 'Wholesale price' },
  { key: 'wholesaleMinQty', label: 'Wholesale Min Quantity', group: 'Pricing & Stock', exportHeader: 'Wholesale min qty' },
  { key: 'stockQty', label: 'Stock Quantity', group: 'Pricing & Stock', exportHeader: 'Stock' },
  { key: 'parentSku', label: 'Parent SKU (for variation rows)', group: 'Attributes & Variants', exportHeader: 'Parent' },
  { key: 'attribute1Name', label: 'Attribute 1 Name', group: 'Attributes & Variants', exportHeader: 'Attribute 1 name' },
  { key: 'attribute1Values', label: 'Attribute 1 Value(s)', group: 'Attributes & Variants', exportHeader: 'Attribute 1 value(s)' },
  { key: 'attribute2Name', label: 'Attribute 2 Name', group: 'Attributes & Variants', exportHeader: 'Attribute 2 name' },
  { key: 'attribute2Values', label: 'Attribute 2 Value(s)', group: 'Attributes & Variants', exportHeader: 'Attribute 2 value(s)' },
  { key: 'attribute3Name', label: 'Attribute 3 Name', group: 'Attributes & Variants', exportHeader: 'Attribute 3 name' },
  { key: 'attribute3Values', label: 'Attribute 3 Value(s)', group: 'Attributes & Variants', exportHeader: 'Attribute 3 value(s)' },
  { key: 'categories', label: 'Categories', group: 'Media & Catalog', exportHeader: 'Categories' },
  { key: 'tags', label: 'Tags', group: 'Media & Catalog', exportHeader: 'Tags' },
  { key: 'featuredImage', label: 'Featured Image URL', group: 'Media & Catalog', exportHeader: 'Images' },
  { key: 'galleryImages', label: 'Gallery Images (comma-separated)', group: 'Media & Catalog', exportHeader: 'Gallery images' },
  { key: 'weightKg', label: 'Weight (kg)', group: 'Media & Catalog', exportHeader: 'Weight (kg)' },
  { key: 'dimensions', label: 'Dimensions', group: 'Media & Catalog', exportHeader: 'Dimensions' },
  { key: 'affiliateCommissionType', label: 'Affiliate Commission Type', group: 'Commissions', exportHeader: 'Affiliate commission type' },
  { key: 'affiliateCommissionOverride', label: 'Affiliate Commission Value', group: 'Commissions', exportHeader: 'Affiliate commission value' },
  { key: 'mlmExcluded', label: 'Referral Excluded (yes/no)', group: 'Commissions', exportHeader: 'Referral excluded' },
];

export const DEFAULT_EXPORT_FIELDS: Exclude<ProductCsvTargetField, 'ignore'>[] = [
  'type',
  'sku',
  'title',
  'status',
  'shortDescription',
  'longDescription',
  'regularPrice',
  'salePrice',
  'wholesalePrice',
  'wholesaleMinQty',
  'stockQty',
  'categories',
  'parentSku',
  'featuredImage',
  'attribute1Name',
  'attribute1Values',
  'attribute2Name',
  'attribute2Values',
  'attribute3Name',
  'attribute3Values',
];

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * RFC 4180 CSV parser supporting quoted strings, embedded commas, escaped quotes (""),
 * CRLF/LF newlines, and UTF-8 BOM stripping.
 */
export function parseCsvText(rawText: string): { headers: string[]; rows: string[][] } {
  const text = rawText.replace(/^\uFEFF/, '');
  const allRows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(cell);
      allRows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      allRows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    allRows.push(row);
  }

  const nonEmptyRows = allRows.filter((r) => r.some((c) => c.trim().length > 0));
  if (nonEmptyRows.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = nonEmptyRows[0].map((h) => h.trim());
  const rows = nonEmptyRows.slice(1).map((r) => {
    const padded = [...r];
    while (padded.length < headers.length) padded.push('');
    return padded.slice(0, headers.length);
  });

  return { headers, rows };
}

export interface ExportProductsCsvOptions {
  fields?: Exclude<ProductCsvTargetField, 'ignore'>[];
  includeVariations?: boolean;
  typeFilter?: 'all' | ProductType;
}

export function exportProductsToCsv(
  products: Product[],
  categories: Category[],
  options: ExportProductsCsvOptions = {}
): { csv: string; productCount: number; variationRowCount: number } {
  const fields = options.fields && options.fields.length > 0 ? options.fields : DEFAULT_EXPORT_FIELDS;
  const includeVariations = options.includeVariations ?? true;
  const typeFilter = options.typeFilter ?? 'all';

  const catById = new Map(categories.map((c) => [c.id, c.name]));
  const fieldDefs = fields
    .map((key) => PRODUCT_CSV_FIELDS.find((f) => f.key === key))
    .filter((f): f is CsvFieldDefinition => Boolean(f));

  const filteredProducts = products.filter((p) => {
    if (typeFilter === 'all') return true;
    return getProductType(p) === typeFilter;
  });

  const csvRows: string[][] = [fieldDefs.map((f) => f.exportHeader)];
  let variationRowCount = 0;

  for (const product of filteredProducts) {
    const pType = getProductType(product);
    const attrs = product.attributes ?? [];
    const catNames = product.categoryIds
      .map((id) => catById.get(id))
      .filter((name): name is string => Boolean(name))
      .join(', ');
    const extraGallery = product.galleryImages
      .filter((img) => img && img !== product.featuredImage)
      .join(', ');

    const buildParentCell = (key: Exclude<ProductCsvTargetField, 'ignore'>): string | number => {
      switch (key) {
        case 'type':
          return pType;
        case 'sku':
          return product.sku;
        case 'title':
          return product.title;
        case 'status':
          return product.status;
        case 'shortDescription':
          return product.shortDescription;
        case 'longDescription':
          return product.longDescription;
        case 'regularPrice':
          return pType === 'variable' ? '' : product.regularPrice;
        case 'salePrice':
          return pType === 'variable' ? '' : (product.salePrice ?? '');
        case 'wholesalePrice':
          return product.wholesalePrice ?? '';
        case 'wholesaleMinQty':
          return product.wholesaleMinQty ?? 5;
        case 'stockQty':
          return product.stockQty;
        case 'categories':
          return catNames;
        case 'parentSku':
          return '';
        case 'featuredImage':
          return product.featuredImage;
        case 'galleryImages':
          return extraGallery;
        case 'tags':
          return product.tags.join(', ');
        case 'weightKg':
          return product.weightKg;
        case 'dimensions':
          return product.dimensions;
        case 'attribute1Name':
          return attrs[0]?.name ?? '';
        case 'attribute1Values':
          return attrs[0]?.values.join(', ') ?? '';
        case 'attribute2Name':
          return attrs[1]?.name ?? '';
        case 'attribute2Values':
          return attrs[1]?.values.join(', ') ?? '';
        case 'attribute3Name':
          return attrs[2]?.name ?? '';
        case 'attribute3Values':
          return attrs[2]?.values.join(', ') ?? '';
        case 'affiliateCommissionType':
          return product.affiliateCommissionOverride != null
            ? (product.affiliateCommissionType ?? 'percentage')
            : '';
        case 'affiliateCommissionOverride':
          return product.affiliateCommissionOverride ?? '';
        case 'mlmExcluded':
          return product.mlmExcluded ? 'yes' : 'no';
        default:
          return '';
      }
    };

    csvRows.push(fieldDefs.map((f) => escapeCsvCell(buildParentCell(f.key))));

    if (pType === 'variable' && includeVariations && (product.variations?.length ?? 0) > 0) {
      for (const variation of product.variations ?? []) {
        variationRowCount += 1;
        const varAttrEntries = Object.entries(variation.attributes);

        const buildVariationCell = (
          key: Exclude<ProductCsvTargetField, 'ignore'>
        ): string | number => {
          switch (key) {
            case 'type':
              return 'variation';
            case 'sku':
              return variation.sku;
            case 'title':
              return `${product.title} - ${varAttrEntries.map(([, v]) => v).join(', ')}`;
            case 'status':
              return variation.enabled ? 'published' : 'draft';
            case 'regularPrice':
              return variation.regularPrice;
            case 'salePrice':
              return variation.salePrice ?? '';
            case 'wholesalePrice':
              return variation.wholesalePrice ?? '';
            case 'stockQty':
              return variation.stockQty;
            case 'parentSku':
              return product.sku;
            case 'featuredImage':
              return variation.image ?? '';
            case 'attribute1Name':
              return varAttrEntries[0]?.[0] ?? '';
            case 'attribute1Values':
              return varAttrEntries[0]?.[1] ?? '';
            case 'attribute2Name':
              return varAttrEntries[1]?.[0] ?? '';
            case 'attribute2Values':
              return varAttrEntries[1]?.[1] ?? '';
            case 'attribute3Name':
              return varAttrEntries[2]?.[0] ?? '';
            case 'attribute3Values':
              return varAttrEntries[2]?.[1] ?? '';
            default:
              return '';
          }
        };

        csvRows.push(fieldDefs.map((f) => escapeCsvCell(buildVariationCell(f.key))));
      }
    }
  }

  return {
    csv: csvRows.map((row) => row.join(',')).join('\n'),
    productCount: filteredProducts.length,
    variationRowCount,
  };
}

const HEADER_SYNONYMS: Record<Exclude<ProductCsvTargetField, 'ignore'>, string[]> = {
  type: ['type', 'product type', 'product_type', 'kind'],
  sku: ['sku', 'variant sku', 'product sku', 'item code', 'code'],
  title: ['name', 'title', 'product name', 'product title', 'product_name'],
  status: ['status', 'published', 'visibility', 'state'],
  shortDescription: ['short description', 'short_description', 'summary', 'excerpt'],
  longDescription: ['description', 'long description', 'long_description', 'body', 'body (html)'],
  regularPrice: ['regular price', 'regular_price', 'price', 'variant price', 'unit price', 'mad price'],
  salePrice: ['sale price', 'sale_price', 'discount price', 'promo price'],
  wholesalePrice: ['wholesale price', 'wholesale_price', 'b2b price', 'bulk price'],
  wholesaleMinQty: ['wholesale min qty', 'wholesale_min_qty', 'min qty', 'min quantity'],
  stockQty: ['stock', 'stock qty', 'stock_qty', 'stock quantity', 'quantity', 'qty', 'inventory', 'variant inventory qty'],
  categories: ['categories', 'category', 'product category', 'collection'],
  parentSku: ['parent', 'parent sku', 'parent_sku', 'parent_id', 'handle'],
  featuredImage: ['images', 'image', 'featured image', 'featured_image', 'image src', 'image url'],
  galleryImages: ['gallery images', 'gallery', 'gallery_images', 'additional images'],
  tags: ['tags', 'product tags'],
  weightKg: ['weight', 'weight (kg)', 'weight_kg'],
  dimensions: ['dimensions', 'size dimensions'],
  attribute1Name: ['attribute 1 name', 'attribute_1_name', 'option1 name', 'attr 1 name', 'attr1 name'],
  attribute1Values: ['attribute 1 value(s)', 'attribute 1 values', 'attribute 1 value', 'attribute_1_values', 'option1 value', 'attr 1 values'],
  attribute2Name: ['attribute 2 name', 'attribute_2_name', 'option2 name', 'attr 2 name', 'attr2 name'],
  attribute2Values: ['attribute 2 value(s)', 'attribute 2 values', 'attribute 2 value', 'attribute_2_values', 'option2 value', 'attr 2 values'],
  attribute3Name: ['attribute 3 name', 'attribute_3_name', 'option3 name', 'attr 3 name', 'attr3 name'],
  attribute3Values: ['attribute 3 value(s)', 'attribute 3 values', 'attribute 3 value', 'attribute_3_values', 'option3 value', 'attr 3 values'],
  affiliateCommissionType: ['affiliate commission type', 'affiliate_commission_type'],
  affiliateCommissionOverride: ['affiliate commission value', 'affiliate commission', 'affiliate_commission_override'],
  mlmExcluded: ['referral excluded', 'ambassador excluded', 'mlm excluded', 'mlm_excluded'],
};

/**
 * Automatically maps CSV column indices to ecoblueher product fields using exact
 * and WooCommerce/Shopify-compatible synonym matching.
 */
export function autoMapCsvHeaders(headers: string[]): Record<number, ProductCsvTargetField> {
  const mapping: Record<number, ProductCsvTargetField> = {};
  const usedFields = new Set<ProductCsvTargetField>();

  headers.forEach((rawHeader, index) => {
    const normalized = rawHeader.trim().toLowerCase().replace(/\s+/g, ' ');
    let matched: ProductCsvTargetField = 'ignore';

    for (const [fieldKey, aliases] of Object.entries(HEADER_SYNONYMS) as [
      Exclude<ProductCsvTargetField, 'ignore'>,
      string[]
    ][]) {
      if (usedFields.has(fieldKey)) continue;
      if (aliases.includes(normalized)) {
        matched = fieldKey;
        usedFields.add(fieldKey);
        break;
      }
    }

    mapping[index] = matched;
  });

  return mapping;
}

function parseNumberCell(raw: string): number | null {
  const cleaned = raw.replace(/[^0-9.-]+/g, '').trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function parseStatusCell(raw: string): Product['status'] {
  const norm = raw.trim().toLowerCase();
  if (norm === '0' || norm === 'draft' || norm === 'false' || norm === 'no') return 'draft';
  if (norm === 'private') return 'private';
  return 'published';
}

function parseBooleanCell(raw: string): boolean {
  const norm = raw.trim().toLowerCase();
  return norm === '1' || norm === 'yes' || norm === 'true';
}

function slugifyTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || `product-${Date.now()}`
  );
}

export interface CsvImportResult {
  productsToUpsert: Product[];
  createdCount: number;
  updatedCount: number;
  variationsAttached: number;
  skippedRows: number;
  warnings: string[];
}

export function buildProductsFromCsvImport(params: {
  headers: string[];
  rows: string[][];
  mapping: Record<number, ProductCsvTargetField>;
  existingProducts: Product[];
  categories: Category[];
  updateExistingBySku: boolean;
}): CsvImportResult {
  const { rows, mapping, existingProducts, categories, updateExistingBySku } = params;

  const getField = (row: string[], target: Exclude<ProductCsvTargetField, 'ignore'>): string => {
    for (const [colIdxStr, mappedField] of Object.entries(mapping)) {
      if (mappedField === target) {
        return (row[Number(colIdxStr)] ?? '').trim();
      }
    }
    return '';
  };

  const catLookup = new Map<string, string>();
  for (const cat of categories) {
    catLookup.set(cat.name.trim().toLowerCase(), cat.id);
    catLookup.set(cat.slug.trim().toLowerCase(), cat.id);
  }

  const resolveCategoryIds = (raw: string): string[] => {
    if (!raw.trim()) return [DEFAULT_CATEGORY_ID];
    const ids: string[] = [];
    for (const part of raw.split(/[,|>]+/)) {
      const id = catLookup.get(part.trim().toLowerCase());
      if (id && !ids.includes(id)) ids.push(id);
    }
    return ids.length > 0 ? ids : [DEFAULT_CATEGORY_ID];
  };

  const existingBySku = new Map(
    existingProducts.map((p) => [p.sku.trim().toUpperCase(), p])
  );

  // Working map of products produced/updated by SKU (uppercase)
  const workingBySku = new Map<string, Product>();
  const createdSkus = new Set<string>();
  const updatedSkus = new Set<string>();
  const warnings: string[] = [];
  let skippedRows = 0;
  let variationsAttached = 0;
  const nowIso = new Date().toISOString();

  // Separate parent rows (simple / variable) and variation rows so variations can appear in any order
  const parentRows: { rowIdx: number; row: string[]; rowType: ProductType }[] = [];
  const variationRows: { rowIdx: number; row: string[] }[] = [];

  rows.forEach((row, idx) => {
    const rawType = getField(row, 'type').toLowerCase();
    const parentSku = getField(row, 'parentSku');

    if (rawType === 'variation' || (!rawType && parentSku)) {
      variationRows.push({ rowIdx: idx + 2, row });
    } else if (rawType === 'variable') {
      parentRows.push({ rowIdx: idx + 2, row, rowType: 'variable' });
    } else {
      parentRows.push({ rowIdx: idx + 2, row, rowType: 'simple' });
    }
  });

  // 1. Process Simple & Variable Parent Rows
  for (const { rowIdx, row, rowType } of parentRows) {
    const title = getField(row, 'title');
    const rawSku = getField(row, 'sku');
    if (!title && !rawSku) {
      skippedRows += 1;
      warnings.push(`Row ${rowIdx}: skipped because both Title and SKU are empty.`);
      continue;
    }

    const sku = rawSku || `IMP-${slugifySkuToken(title)}-${rowIdx}`;
    const skuKey = sku.toUpperCase();
    const existing = existingBySku.get(skuKey);

    const regPrice = parseNumberCell(getField(row, 'regularPrice'));
    const salePriceRaw = parseNumberCell(getField(row, 'salePrice'));
    const wholesalePriceRaw = parseNumberCell(getField(row, 'wholesalePrice'));
    const wholesaleMinQtyRaw = parseNumberCell(getField(row, 'wholesaleMinQty'));
    const stockRaw = parseNumberCell(getField(row, 'stockQty'));

    if (rowType === 'simple' && (regPrice === null || regPrice <= 0) && !existing) {
      skippedRows += 1;
      warnings.push(`Row ${rowIdx} (${sku}): skipped simple product with missing or invalid regular price.`);
      continue;
    }

    const effectiveRegPrice =
      regPrice !== null && regPrice > 0 ? regPrice : (existing?.regularPrice ?? 100);
    const effectiveSalePrice =
      salePriceRaw !== null && salePriceRaw > 0 && salePriceRaw < effectiveRegPrice
        ? salePriceRaw
        : null;

    // Collect up to 3 attributes from the parent row
    const attrs: ProductAttribute[] = [];
    const attrPairs: [Exclude<ProductCsvTargetField, 'ignore'>, Exclude<ProductCsvTargetField, 'ignore'>][] = [
      ['attribute1Name', 'attribute1Values'],
      ['attribute2Name', 'attribute2Values'],
      ['attribute3Name', 'attribute3Values'],
    ];
    attrPairs.forEach(([nameKey, valKey], aIdx) => {
      const attrName = getField(row, nameKey);
      const attrVals = parseAttributeValues(getField(row, valKey));
      if (attrName && attrVals.length > 0) {
        attrs.push({
          id: `attr-imp-${rowIdx}-${aIdx}`,
          name: attrName,
          values: attrVals,
          usedForVariations: rowType === 'variable',
        });
      }
    });

    // Images: handle WooCommerce comma-separated "Images" cell (first = featured, rest = gallery)
    const rawImages = getField(row, 'featuredImage')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const rawGallery = getField(row, 'galleryImages')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const featuredImage =
      rawImages[0] || existing?.featuredImage || '/images/product_brass_lantern_1796159224595.jpg';
    const galleryImages = Array.from(
      new Set([featuredImage, ...rawImages.slice(1), ...rawGallery])
    ).slice(0, 4);

    const rawTags = getField(row, 'tags');
    const tags = rawTags
      ? rawTags.split(',').map((t) => t.trim()).filter(Boolean)
      : (existing?.tags ?? ['imported']);

    const affTypeRaw = getField(row, 'affiliateCommissionType').toLowerCase();
    const affValRaw = parseNumberCell(getField(row, 'affiliateCommissionOverride'));
    const affiliateCommissionType: CommissionValueType | undefined =
      affValRaw !== null
        ? affTypeRaw === 'fixed'
          ? 'fixed'
          : 'percentage'
        : existing?.affiliateCommissionType;

    const statusCell = getField(row, 'status');
    const categoriesCell = getField(row, 'categories');
    const shortDescCell = getField(row, 'shortDescription');
    const longDescCell = getField(row, 'longDescription');
    const weightCell = parseNumberCell(getField(row, 'weightKg'));
    const dimensionsCell = getField(row, 'dimensions');
    const mlmExcludedCell = getField(row, 'mlmExcluded');

    const isUpdate = Boolean(existing && updateExistingBySku);
    const product: Product = {
      id: isUpdate && existing ? existing.id : `prod-imp-${Date.now()}-${rowIdx}`,
      productType: rowType,
      title: title || existing?.title || sku,
      slug:
        isUpdate && existing
          ? existing.slug
          : `${slugifyTitle(title || sku)}-${rowIdx}`,
      shortDescription:
        shortDescCell || existing?.shortDescription || 'Imported catalog product.',
      longDescription:
        longDescCell || shortDescCell || existing?.longDescription || 'Imported via CSV.',
      sku,
      regularPrice: effectiveRegPrice,
      salePrice: effectiveSalePrice,
      wholesalePrice:
        wholesalePriceRaw !== null && wholesalePriceRaw > 0
          ? wholesalePriceRaw
          : (existing?.wholesalePrice ?? null),
      wholesaleMinQty:
        wholesaleMinQtyRaw !== null && wholesaleMinQtyRaw >= 1
          ? Math.round(wholesaleMinQtyRaw)
          : (existing?.wholesaleMinQty ?? 5),
      stockQty: stockRaw !== null ? Math.max(0, Math.round(stockRaw)) : (existing?.stockQty ?? 10),
      lowStockThreshold: existing?.lowStockThreshold ?? 4,
      featuredImage,
      galleryImages,
      categoryIds: categoriesCell
        ? resolveCategoryIds(categoriesCell)
        : (existing?.categoryIds ?? [DEFAULT_CATEGORY_ID]),
      tags,
      weightKg: weightCell !== null && weightCell > 0 ? weightCell : (existing?.weightKg ?? 1),
      dimensions: dimensionsCell || existing?.dimensions || 'Standard',
      status: statusCell ? parseStatusCell(statusCell) : (existing?.status ?? 'published'),
      attributes: attrs.length > 0 ? attrs : (existing?.attributes ?? []),
      variations: rowType === 'variable' ? [...(existing?.variations ?? [])] : [],
      affiliateCommissionOverride:
        affValRaw !== null ? affValRaw : (existing?.affiliateCommissionOverride ?? null),
      affiliateCommissionType,
      mlmExcluded: mlmExcludedCell ? parseBooleanCell(mlmExcludedCell) : (existing?.mlmExcluded ?? false),
      featured: existing?.featured ?? false,
      createdAt: isUpdate && existing ? existing.createdAt : nowIso,
    };

    workingBySku.set(skuKey, product);
    if (isUpdate) {
      updatedSkus.add(skuKey);
    } else {
      createdSkus.add(skuKey);
    }
  }

  // 2. Attach Variation Rows to their Parent Variable Products
  for (const { rowIdx, row } of variationRows) {
    const parentSkuRaw = getField(row, 'parentSku');
    if (!parentSkuRaw) {
      skippedRows += 1;
      warnings.push(`Row ${rowIdx}: variation row skipped because Parent SKU is missing.`);
      continue;
    }

    const parentKey = parentSkuRaw.toUpperCase();
    let parent = workingBySku.get(parentKey);
    if (!parent) {
      const existingParent = existingBySku.get(parentKey);
      if (existingParent) {
        parent = {
          ...existingParent,
          productType: 'variable',
          attributes: [...(existingParent.attributes ?? [])],
          variations: [...(existingParent.variations ?? [])],
        };
        workingBySku.set(parentKey, parent);
        updatedSkus.add(parentKey);
      }
    }

    if (!parent) {
      skippedRows += 1;
      warnings.push(`Row ${rowIdx}: variation skipped because parent SKU "${parentSkuRaw}" was not found.`);
      continue;
    }

    // Ensure parent is variable
    parent.productType = 'variable';
    if (!parent.attributes) parent.attributes = [];
    if (!parent.variations) parent.variations = [];

    const varAttributes: Record<string, string> = {};
    const attrPairs: [Exclude<ProductCsvTargetField, 'ignore'>, Exclude<ProductCsvTargetField, 'ignore'>][] = [
      ['attribute1Name', 'attribute1Values'],
      ['attribute2Name', 'attribute2Values'],
      ['attribute3Name', 'attribute3Values'],
    ];
    for (const [nameKey, valKey] of attrPairs) {
      const aName = getField(row, nameKey);
      const aVal = getField(row, valKey);
      if (aName && aVal) {
        varAttributes[aName] = aVal;
        // Ensure parent declares this attribute and value
        const existingAttr = parent.attributes.find(
          (a) => a.name.toLowerCase() === aName.toLowerCase()
        );
        if (existingAttr) {
          if (!existingAttr.values.some((v) => v.toLowerCase() === aVal.toLowerCase())) {
            existingAttr.values = [...existingAttr.values, aVal];
          }
          existingAttr.usedForVariations = true;
        } else {
          parent.attributes.push({
            id: `attr-auto-${rowIdx}-${parent.attributes.length}`,
            name: aName,
            values: [aVal],
            usedForVariations: true,
          });
        }
      }
    }

    if (Object.keys(varAttributes).length === 0) {
      skippedRows += 1;
      warnings.push(`Row ${rowIdx}: variation skipped because no attribute name/value was mapped.`);
      continue;
    }

    const regPrice = parseNumberCell(getField(row, 'regularPrice'));
    if (regPrice === null || regPrice <= 0) {
      skippedRows += 1;
      warnings.push(`Row ${rowIdx}: variation skipped because Regular Price is missing or invalid.`);
      continue;
    }
    const salePriceRaw = parseNumberCell(getField(row, 'salePrice'));
    const varWholesaleRaw = parseNumberCell(getField(row, 'wholesalePrice'));
    const stockRaw = parseNumberCell(getField(row, 'stockQty'));
    const statusCell = getField(row, 'status');
    const varImage = getField(row, 'featuredImage').split(',')[0]?.trim() || undefined;
    const varSku =
      getField(row, 'sku') ||
      `${parent.sku}-${Object.values(varAttributes).map(slugifySkuToken).join('-')}`;

    const newVariation: ProductVariation = {
      id: `var-imp-${Date.now()}-${rowIdx}`,
      sku: varSku,
      attributes: varAttributes,
      regularPrice: regPrice,
      salePrice:
        salePriceRaw !== null && salePriceRaw > 0 && salePriceRaw < regPrice
          ? salePriceRaw
          : null,
      wholesalePrice:
        varWholesaleRaw !== null && varWholesaleRaw > 0 ? varWholesaleRaw : null,
      stockQty: stockRaw !== null ? Math.max(0, Math.round(stockRaw)) : 10,
      image: varImage,
      enabled: statusCell ? parseStatusCell(statusCell) !== 'draft' : true,
    };

    const matchKey = buildVariationKey(varAttributes);
    const existingIdx = parent.variations.findIndex(
      (v) =>
        v.sku.toUpperCase() === varSku.toUpperCase() ||
        buildVariationKey(v.attributes) === matchKey
    );
    if (existingIdx >= 0) {
      parent.variations[existingIdx] = {
        ...newVariation,
        id: parent.variations[existingIdx].id,
      };
    } else {
      parent.variations.push(newVariation);
    }

    variationsAttached += 1;
  }

  const productsToUpsert = Array.from(workingBySku.values()).map((product) =>
    normalizeProductSummaryFields(product)
  );

  return {
    productsToUpsert,
    createdCount: createdSkus.size,
    updatedCount: updatedSkus.size,
    variationsAttached,
    skippedRows,
    warnings,
  };
}

/**
 * Generates a ready-to-import WooCommerce-style sample CSV showcasing both a Simple product
 * and a Variable product with child Variation rows.
 */
export function generateSampleProductsCsv(): string {
  const rows = [
    [
      'Type',
      'SKU',
      'Name',
      'Status',
      'Short description',
      'Description',
      'Regular price',
      'Sale price',
      'Stock',
      'Categories',
      'Parent',
      'Images',
      'Attribute 1 name',
      'Attribute 1 value(s)',
      'Attribute 2 name',
      'Attribute 2 value(s)',
    ],
    [
      'simple',
      'ECO-SIM-201',
      'Atlas Botanical Glow Oil',
      'published',
      'Cold-pressed prickly pear & organic argan face elixir.',
      'Lightweight botanical facial oil bottled in UV-protective glass.',
      '390',
      '320',
      '28',
      'Natural & products',
      '',
      '/images/product_argan_elixir_1796159224674.jpg',
      '',
      '',
      '',
      '',
    ],
    [
      'variable',
      'ECO-VAR-301',
      'Marrakech Organic Linen Kaftan',
      'published',
      'Breathable woven linen kaftan with artisanal piping in multiple sizes and tones.',
      'Hand-finished organic linen silhouette available in curated studio sizes and coastal colors.',
      '',
      '',
      '',
      'Clothing',
      '',
      '/images/product_atlas_rug_1796159225924.jpg',
      'Size',
      'S, M, L',
      'Color',
      'Sand, Indigo',
    ],
    [
      'variation',
      'ECO-VAR-301-S-SAND',
      'Marrakech Organic Linen Kaftan - S, Sand',
      'published',
      '',
      '',
      '690',
      '590',
      '10',
      '',
      'ECO-VAR-301',
      '',
      'Size',
      'S',
      'Color',
      'Sand',
    ],
    [
      'variation',
      'ECO-VAR-301-M-SAND',
      'Marrakech Organic Linen Kaftan - M, Sand',
      'published',
      '',
      '',
      '720',
      '',
      '14',
      '',
      'ECO-VAR-301',
      '',
      'Size',
      'M',
      'Color',
      'Sand',
    ],
    [
      'variation',
      'ECO-VAR-301-L-INDIGO',
      'Marrakech Organic Linen Kaftan - L, Indigo',
      'published',
      '',
      '',
      '760',
      '680',
      '7',
      '',
      'ECO-VAR-301',
      '',
      'Size',
      'L',
      'Color',
      'Indigo',
    ],
  ];

  return rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n');
}
