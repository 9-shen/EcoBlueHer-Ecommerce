export interface ComboboxOption {
  value: string;
  label: string;
  subtitle?: string;
  meta?: string;
  keywords?: string[];
  badge?: string;
  pinned?: boolean;
}

export interface ComboboxPageResult {
  items: ComboboxOption[];
  totalMatches: number;
  hasMore: boolean;
  remainingCount: number;
}

/**
 * Pure search & incremental pagination helper for SearchableCombobox.
 * Keeps rendered DOM option counts bounded (avoiding heavy loading on large catalogs/member lists)
 * while matching across label, subtitle, meta, and extra keywords.
 */
export function filterAndPaginateOptions(
  options: ComboboxOption[],
  query: string,
  limit = 8
): ComboboxPageResult {
  const safeLimit = Math.max(1, Math.floor(limit));
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const matched =
    tokens.length === 0
      ? options
      : options.filter((opt) => {
          const haystack = [
            opt.label,
            opt.subtitle ?? '',
            opt.meta ?? '',
            opt.badge ?? '',
            ...(opt.keywords ?? []),
          ]
            .join(' ')
            .toLowerCase();

          return tokens.every((token) => haystack.includes(token));
        });

  const pinnedItems = matched.filter((o) => o.pinned);
  const regularItems = matched.filter((o) => !o.pinned);
  const ordered = [...pinnedItems, ...regularItems];

  const items = ordered.slice(0, safeLimit);
  const remainingCount = Math.max(0, ordered.length - items.length);

  return {
    items,
    totalMatches: ordered.length,
    hasMore: remainingCount > 0,
    remainingCount,
  };
}

export interface AffiliateTargetQueryInput {
  targetType: 'product' | 'category';
  products: Array<{
    id: string;
    title: string;
    slug: string;
    sku: string;
    status: string;
    regularPrice: number;
    salePrice?: number | null;
    categoryIds: string[];
  }>;
  categories: Array<{
    id: string;
    name: string;
    slug: string;
    parentId?: string | null;
    description?: string;
  }>;
  query?: string;
  limit?: number;
  formatPrice?: (priceMad: number) => string;
}

/**
 * Pure server/client query helper for Affiliate Tracking Link target destinations.
 * Filters published products or categories, enriches with SKU/hierarchy metadata,
 * and returns a bounded page to avoid heavy DOM rendering.
 */
export function queryAffiliateTargetOptions(
  input: AffiliateTargetQueryInput
): ComboboxPageResult {
  const {
    targetType,
    products,
    categories,
    query = '',
    limit = 6,
    formatPrice = (amt: number) => `${amt.toFixed(2)} MAD`,
  } = input;

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  if (targetType === 'category') {
    const productCountByCat = new Map<string, number>();
    for (const prod of products) {
      if (prod.status !== 'published') continue;
      for (const cid of prod.categoryIds) {
        productCountByCat.set(cid, (productCountByCat.get(cid) ?? 0) + 1);
      }
    }

    const catOptions: ComboboxOption[] = categories.map((cat) => {
      const parent = cat.parentId ? categoryMap.get(cat.parentId) : null;
      const fullLabel = parent ? `${parent.name} / ${cat.name}` : cat.name;
      const count = productCountByCat.get(cat.id) ?? 0;
      return {
        value: cat.id,
        label: fullLabel,
        subtitle: `/${cat.slug}`,
        meta: `${count} ${count === 1 ? 'item' : 'items'}`,
        keywords: [cat.name, cat.slug, cat.description ?? '', parent?.name ?? ''],
      };
    });

    return filterAndPaginateOptions(catOptions, query, limit);
  }

  const publishedProducts = products.filter((p) => p.status === 'published');
  const prodOptions: ComboboxOption[] = publishedProducts.map((prod) => {
    const primaryCat = prod.categoryIds
      .map((cid) => categoryMap.get(cid)?.name)
      .filter(Boolean)[0];
    const effectivePrice =
      prod.salePrice != null && prod.salePrice > 0 ? prod.salePrice : prod.regularPrice;

    return {
      value: prod.id,
      label: prod.title,
      subtitle: primaryCat ? `SKU ${prod.sku} · ${primaryCat}` : `SKU ${prod.sku}`,
      meta: formatPrice(effectivePrice),
      keywords: [prod.slug, prod.sku, primaryCat ?? ''],
    };
  });

  return filterAndPaginateOptions(prodOptions, query, limit);
}

