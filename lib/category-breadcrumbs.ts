import { isDefaultCategory } from './product-media';
import type { Category, Product } from './types';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

/**
 * Walks upward from a category (matched by id or slug) to the root ancestor.
 * Protected against circular parent references.
 * Returns [rootAncestor, ..., directParent, targetCategory].
 */
export function getCategoryAncestryChain(
  categories: Category[],
  categoryIdOrSlug: string | null | undefined
): Category[] {
  if (!categoryIdOrSlug) return [];
  const target = categories.find(
    (c) => c.id === categoryIdOrSlug || c.slug === categoryIdOrSlug
  );
  if (!target) return [];

  const byId = new Map(categories.map((c) => [c.id, c]));
  const chain: Category[] = [];
  const visited = new Set<string>();

  let current: Category | undefined = target;
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    chain.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }

  return chain;
}

/**
 * Recursively collects the category's ID plus all nested descendant category IDs (cycle-safe).
 */
export function getCategoryDescendantIds(
  categories: Category[],
  rootCategoryId: string
): string[] {
  const result: string[] = [];
  const visited = new Set<string>();
  const queue: string[] = [rootCategoryId];

  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    result.push(id);

    for (const cat of categories) {
      if (cat.parentId === id && !visited.has(cat.id)) {
        queue.push(cat.id);
      }
    }
  }

  return result;
}

/**
 * Returns visible direct child categories of parentId sorted by sortOrder.
 */
export function getDirectSubcategories(
  categories: Category[],
  parentId: string | null
): Category[] {
  return categories
    .filter((c) => c.visible && !isDefaultCategory(c) && (c.parentId ?? null) === parentId)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * Formats a hierarchical display label for selects/metadata (e.g. "Perfume › Oud & Amber › Pure Attar").
 */
export function formatCategoryPathLabel(categories: Category[], category: Category): string {
  const chain = getCategoryAncestryChain(categories, category.id);
  return chain.map((c) => c.name).join(' › ');
}

/**
 * Returns visible categories ordered cleanly as a flattened depth-first tree
 * so dropdowns keep sub-categories grouped directly beneath their parent.
 */
export function getOrderedCategoryTree(
  categories: Category[],
  includeDefault = true
): Array<{ category: Category; depth: number; pathLabel: string }> {
  const visible = categories
    .filter((c) => c.visible && (includeDefault || !isDefaultCategory(c)))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const byId = new Map(visible.map((c) => [c.id, c]));
  const childrenByParent = new Map<string | null, Category[]>();

  for (const cat of visible) {
    const parentKey = cat.parentId && byId.has(cat.parentId) ? cat.parentId : null;
    const list = childrenByParent.get(parentKey) ?? [];
    list.push(cat);
    childrenByParent.set(parentKey, list);
  }

  const ordered: Array<{ category: Category; depth: number; pathLabel: string }> = [];
  const visited = new Set<string>();

  const visit = (parentId: string | null, depth: number, ancestorNames: string[]) => {
    const children = childrenByParent.get(parentId) ?? [];
    for (const child of children) {
      if (visited.has(child.id)) continue;
      visited.add(child.id);
      const nextNames = [...ancestorNames, child.name];
      ordered.push({
        category: child,
        depth,
        pathLabel: nextNames.join(' › '),
      });
      visit(child.id, depth + 1, nextNames);
    }
  };

  visit(null, 0, []);

  // Append any disconnected cyclic nodes safely so none are silently dropped
  for (const cat of visible) {
    if (!visited.has(cat.id)) {
      ordered.push({
        category: cat,
        depth: 0,
        pathLabel: formatCategoryPathLabel(categories, cat),
      });
    }
  }

  return ordered;
}

/**
 * Builds breadcrumb items for the /categories directory page.
 */
export function buildCategoriesPageBreadcrumbs(
  categories: Category[],
  activeCategory: Category | null
): BreadcrumbItem[] {
  if (!activeCategory) {
    return [
      { label: 'Home', href: '/' },
      { label: 'Categories' },
    ];
  }

  const chain = getCategoryAncestryChain(categories, activeCategory.id);
  return [
    { label: 'Home', href: '/' },
    { label: 'Categories', href: '/categories' },
    ...chain.map((cat, idx) =>
      idx === chain.length - 1
        ? { label: cat.name }
        : { label: cat.name, href: `/categories?category=${encodeURIComponent(cat.slug)}` }
    ),
  ];
}

/**
 * Builds breadcrumb items for the /shop collection page.
 */
export function buildShopPageBreadcrumbs(
  categories: Category[],
  activeCategory: Category | null
): BreadcrumbItem[] {
  if (!activeCategory) {
    return [
      { label: 'Home', href: '/' },
      { label: 'Shop' },
    ];
  }

  const chain = getCategoryAncestryChain(categories, activeCategory.id);
  return [
    { label: 'Home', href: '/' },
    { label: 'Shop', href: '/shop' },
    ...chain.map((cat, idx) =>
      idx === chain.length - 1
        ? { label: cat.name }
        : { label: cat.name, href: `/shop?category=${encodeURIComponent(cat.slug)}` }
    ),
  ];
}

/**
 * Selects the most specific (deepest) non-default category assigned to a product,
 * falling back to the first matching category if all are top-level or default.
 */
export function getPrimaryProductCategory(
  categories: Category[],
  product: Pick<Product, 'categoryIds'>
): Category | null {
  const matched = product.categoryIds
    .map((id) => categories.find((c) => c.id === id))
    .filter((c): c is Category => Boolean(c));

  if (matched.length === 0) return null;

  const nonDefault = matched.filter((c) => !isDefaultCategory(c));
  const candidates = nonDefault.length > 0 ? nonDefault : matched;

  let best = candidates[0];
  let bestDepth = getCategoryAncestryChain(categories, best.id).length;

  for (let i = 1; i < candidates.length; i += 1) {
    const depth = getCategoryAncestryChain(categories, candidates[i].id).length;
    if (depth > bestDepth) {
      best = candidates[i];
      bestDepth = depth;
    }
  }

  return best;
}

/**
 * Builds full hierarchy breadcrumb items for an individual /product/[slug] page.
 */
export function buildProductPageBreadcrumbs(
  categories: Category[],
  product: Pick<Product, 'title' | 'categoryIds'>
): BreadcrumbItem[] {
  const primary = getPrimaryProductCategory(categories, product);
  const chain = primary ? getCategoryAncestryChain(categories, primary.id) : [];

  return [
    { label: 'Home', href: '/' },
    { label: 'Shop', href: '/shop' },
    ...chain.map((cat) => ({
      label: cat.name,
      href: `/shop?category=${encodeURIComponent(cat.slug)}`,
    })),
    { label: product.title },
  ];
}
