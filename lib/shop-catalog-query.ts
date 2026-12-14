import {
  buildShopPageBreadcrumbs,
  getCategoryDescendantIds,
  getDirectSubcategories,
  getOrderedCategoryTree,
  type BreadcrumbItem,
} from './category-breadcrumbs';
import { getEffectiveProductPrice } from './commission-engine';
import {
  extractCatalogAttributeFacets,
  getProductTotalStock,
  productMatchesAttributeFilter,
  type CatalogAttributeFacets,
} from './product-variants';
import type { Category, Product } from './types';

export type ShopCatalogSort = 'featured' | 'price_asc' | 'price_desc';

export const DEFAULT_SHOP_PAGE_SIZE = 12;
export const SHOP_PAGE_SIZE_OPTIONS = [8, 12, 16, 24] as const;
export const MAX_SHOP_PAGE_SIZE = 48;
export const MAX_SHOP_SEARCH_LENGTH = 120;

export interface ShopCatalogQueryParams {
  page?: number;
  pageSize?: number;
  category?: string;
  color?: string;
  size?: string;
  search?: string;
  sort?: ShopCatalogSort;
  inStockOnly?: boolean;
}

export interface NormalizedShopCatalogQuery {
  page: number;
  pageSize: number;
  category: string;
  color: string;
  size: string;
  search: string;
  sort: ShopCatalogSort;
  inStockOnly: boolean;
}

export interface ShopCatalogCategoryOption {
  id: string;
  slug: string;
  name: string;
  pathLabel: string;
  depth: number;
}

export interface ShopCatalogPageResult {
  items: Product[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  hasPrev: boolean;
  hasNext: boolean;
  activeCategory: Category | null;
  childSubcategories: Category[];
  breadcrumbs: BreadcrumbItem[];
  facets: CatalogAttributeFacets;
  categoryOptions: ShopCatalogCategoryOption[];
  appliedQuery: NormalizedShopCatalogQuery;
}

const VALID_SORTS = new Set<ShopCatalogSort>(['featured', 'price_asc', 'price_desc']);

/**
 * Validates and normalizes untrusted shop catalog query inputs from URL searchParams or API bodies.
 */
export function normalizeShopCatalogQuery(
  raw: ShopCatalogQueryParams = {}
): NormalizedShopCatalogQuery {
  const rawPage = Number(raw.page);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  const rawPageSize = Number(raw.pageSize);
  const pageSize =
    Number.isFinite(rawPageSize) && rawPageSize >= 1
      ? Math.min(MAX_SHOP_PAGE_SIZE, Math.max(1, Math.floor(rawPageSize)))
      : DEFAULT_SHOP_PAGE_SIZE;

  const category =
    typeof raw.category === 'string' && raw.category.trim().length > 0
      ? raw.category.trim().slice(0, 100)
      : 'all';

  const color =
    typeof raw.color === 'string' && raw.color.trim().length > 0
      ? raw.color.trim().slice(0, 60)
      : 'all';

  const size =
    typeof raw.size === 'string' && raw.size.trim().length > 0
      ? raw.size.trim().slice(0, 60)
      : 'all';

  const search =
    typeof raw.search === 'string'
      ? raw.search.trim().slice(0, MAX_SHOP_SEARCH_LENGTH)
      : '';

  const sort: ShopCatalogSort =
    typeof raw.sort === 'string' && VALID_SORTS.has(raw.sort as ShopCatalogSort)
      ? (raw.sort as ShopCatalogSort)
      : 'featured';

  const inStockOnly = Boolean(raw.inStockOnly);

  return {
    page,
    pageSize,
    category,
    color,
    size,
    search,
    sort,
    inStockOnly,
  };
}

/**
 * Parses URLSearchParams (or Next.js searchParams record) into a validated ShopCatalogQueryParams object.
 */
export function parseShopSearchParams(
  input: URLSearchParams | Record<string, string | string[] | undefined>
): NormalizedShopCatalogQuery {
  const get = (key: string): string | undefined => {
    if (input instanceof URLSearchParams) {
      return input.get(key) ?? undefined;
    }
    const val = input[key];
    return Array.isArray(val) ? val[0] : val;
  };

  const inStockRaw = get('inStock') ?? get('inStockOnly');
  const inStockOnly = inStockRaw === '1' || inStockRaw === 'true';

  return normalizeShopCatalogQuery({
    page: Number(get('page') ?? '1'),
    pageSize: Number(get('pageSize') ?? String(DEFAULT_SHOP_PAGE_SIZE)),
    category: get('category') ?? 'all',
    color: get('color') ?? 'all',
    size: get('size') ?? 'all',
    search: get('search') ?? get('q') ?? '',
    sort: (get('sort') as ShopCatalogSort | undefined) ?? 'featured',
    inStockOnly,
  });
}

/**
 * Builds a clean, canonical query string for /shop URLs (omitting defaults).
 */
export function buildShopQueryString(params: Partial<NormalizedShopCatalogQuery>): string {
  const normalized = normalizeShopCatalogQuery(params);
  const sp = new URLSearchParams();
  if (normalized.category !== 'all') sp.set('category', normalized.category);
  if (normalized.color !== 'all') sp.set('color', normalized.color);
  if (normalized.size !== 'all') sp.set('size', normalized.size);
  if (normalized.search) sp.set('search', normalized.search);
  if (normalized.sort !== 'featured') sp.set('sort', normalized.sort);
  if (normalized.inStockOnly) sp.set('inStock', '1');
  if (normalized.pageSize !== DEFAULT_SHOP_PAGE_SIZE) {
    sp.set('pageSize', String(normalized.pageSize));
  }
  if (normalized.page > 1) sp.set('page', String(normalized.page));
  return sp.toString();
}

/**
 * Executes server-side filtering, sorting, facet resolution, and pagination for the storefront /shop catalog.
 * Strictly exposes published products only.
 */
export function queryShopCatalog(
  products: Product[],
  categories: Category[],
  rawParams: ShopCatalogQueryParams = {}
): ShopCatalogPageResult {
  const query = normalizeShopCatalogQuery(rawParams);

  const publishedProducts = products.filter((p) => p.status === 'published');
  const facets = extractCatalogAttributeFacets(publishedProducts);
  const orderedCategories = getOrderedCategoryTree(categories, true);
  const categoryOptions: ShopCatalogCategoryOption[] = orderedCategories.map(
    ({ category, pathLabel, depth }) => ({
      id: category.id,
      slug: category.slug,
      name: category.name,
      pathLabel,
      depth,
    })
  );

  const activeCategory =
    query.category === 'all'
      ? null
      : categories.find(
          (c) => c.slug === query.category || c.id === query.category
        ) ?? null;

  const validCatIds = activeCategory
    ? getCategoryDescendantIds(categories, activeCategory.id)
    : [];

  const q = query.search.toLowerCase();

  let filtered = publishedProducts.filter((p) => {
    if (query.inStockOnly && getProductTotalStock(p) <= 0) return false;
    if (activeCategory && !p.categoryIds.some((id) => validCatIds.includes(id))) {
      return false;
    }
    if (
      !productMatchesAttributeFilter(p, {
        color: query.color !== 'all' ? query.color : undefined,
        size: query.size !== 'all' ? query.size : undefined,
      })
    ) {
      return false;
    }
    if (q) {
      const variationTokens = (p.variations ?? [])
        .filter((v) => v.enabled)
        .map((v) => `${v.sku} ${Object.values(v.attributes).join(' ')}`)
        .join(' ');
      const hay = `${p.title} ${p.shortDescription} ${p.sku} ${p.tags.join(' ')} ${variationTokens}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (query.sort === 'price_asc') {
    filtered = [...filtered].sort(
      (a, b) => getEffectiveProductPrice(a) - getEffectiveProductPrice(b)
    );
  } else if (query.sort === 'price_desc') {
    filtered = [...filtered].sort(
      (a, b) => getEffectiveProductPrice(b) - getEffectiveProductPrice(a)
    );
  }

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const safePage = Math.min(totalPages, Math.max(1, query.page));
  const sliceStart = (safePage - 1) * query.pageSize;
  const items = filtered.slice(sliceStart, sliceStart + query.pageSize);

  const breadcrumbs = buildShopPageBreadcrumbs(categories, activeCategory);
  const childSubcategories = activeCategory
    ? getDirectSubcategories(categories, activeCategory.id)
    : [];

  return {
    items,
    page: safePage,
    pageSize: query.pageSize,
    totalItems,
    totalPages,
    startIndex: totalItems === 0 ? 0 : sliceStart + 1,
    endIndex: totalItems === 0 ? 0 : sliceStart + items.length,
    hasPrev: safePage > 1,
    hasNext: safePage < totalPages,
    activeCategory,
    childSubcategories,
    breadcrumbs,
    facets,
    categoryOptions,
    appliedQuery: {
      ...query,
      page: safePage,
    },
  };
}
