import { isDefaultCategory } from './product-media';
import type { Category, HomepageBlock, Product } from './types';

export interface CarouselCategoryItem {
  category: Category;
  productCount: number;
  previewImage: string | null;
}

export interface CountdownParts {
  expired: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function calculateDiscountPercent(regularPrice: number, salePrice: number | null): number {
  if (salePrice === null || !Number.isFinite(regularPrice) || regularPrice <= 0) return 0;
  if (salePrice >= regularPrice || salePrice < 0) return 0;
  return Math.round(((regularPrice - salePrice) / regularPrice) * 100);
}

export function getCountdownParts(endsAtIso: string | undefined, nowMs: number): CountdownParts {
  if (!endsAtIso) {
    return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const targetMs = Date.parse(endsAtIso);
  if (!Number.isFinite(targetMs) || targetMs <= nowMs) {
    return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const totalSeconds = Math.floor((targetMs - nowMs) / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { expired: false, days, hours, minutes, seconds };
}

/**
 * Resolves the storefront image for a category:
 * prioritizes the category's own featuredImage, then falls back to the first matching published product's featuredImage.
 */
export function resolveCategoryFeaturedImage(
  category: Pick<Category, 'featuredImage'>,
  matchingProducts: Pick<Product, 'featuredImage'>[]
): string | null {
  const customImage = category.featuredImage?.trim();
  if (customImage) return customImage;
  const fallback = matchingProducts[0]?.featuredImage?.trim();
  return fallback || null;
}

/**
 * Resolves categories to display in the storefront Categories Carousel.
 * If block.categoryIds has curated IDs, preserves that order; otherwise uses visible non-default categories.
 */
export function getCarouselCategories(
  categories: Category[],
  products: Product[],
  block: Pick<HomepageBlock, 'categoryIds' | 'itemCount'>
): CarouselCategoryItem[] {
  const publishedProducts = products.filter((p) => p.status === 'published');
  const visibleCats = [...categories]
    .filter((c) => c.visible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  let selected: Category[];
  if (block.categoryIds && block.categoryIds.length > 0) {
    const byId = new Map(visibleCats.map((c) => [c.id, c]));
    selected = block.categoryIds
      .map((id) => byId.get(id))
      .filter((c): c is Category => Boolean(c));
  } else {
    selected = visibleCats.filter((c) => !isDefaultCategory(c) && !c.parentId);
  }

  const limit = Math.max(1, block.itemCount || 12);
  return selected.slice(0, limit).map((category) => {
    const childIds = categories
      .filter((c) => c.parentId === category.id)
      .map((c) => c.id);
    const matchIds = new Set([category.id, ...childIds]);
    const matchingProducts = publishedProducts.filter((p) =>
      p.categoryIds.some((id) => matchIds.has(id))
    );
    return {
      category,
      productCount: matchingProducts.length,
      previewImage: resolveCategoryFeaturedImage(category, matchingProducts),
    };
  });
}

/**
 * Resolves products for the Flash Sales section.
 * Uses admin-curated flashProductIds when specified; otherwise auto-picks discounted published products
 * sorted by highest discount percentage first.
 */
export function getFlashSaleProducts(
  products: Product[],
  block: Pick<HomepageBlock, 'flashProductIds' | 'itemCount'>
): Product[] {
  const published = products.filter((p) => p.status === 'published');
  const limit = Math.max(1, block.itemCount || 4);

  if (block.flashProductIds && block.flashProductIds.length > 0) {
    const byId = new Map(published.map((p) => [p.id, p]));
    const curated = block.flashProductIds
      .map((id) => byId.get(id))
      .filter((p): p is Product => Boolean(p));
    if (curated.length > 0) {
      return curated.slice(0, limit);
    }
  }

  return published
    .filter((p) => p.salePrice !== null && p.salePrice < p.regularPrice)
    .sort(
      (a, b) =>
        calculateDiscountPercent(b.regularPrice, b.salePrice) -
        calculateDiscountPercent(a.regularPrice, a.salePrice)
    )
    .slice(0, limit);
}

/**
 * Resolves published products belonging to a category showcase section (including sub-categories).
 */
export function getCategorySectionProducts(
  products: Product[],
  categories: Category[],
  block: Pick<HomepageBlock, 'categoryId' | 'itemCount'>
): { category: Category | null; products: Product[] } {
  const category = block.categoryId
    ? categories.find((c) => c.id === block.categoryId) ?? null
    : null;
  if (!category) {
    return { category: null, products: [] };
  }

  const childIds = categories.filter((c) => c.parentId === category.id).map((c) => c.id);
  const validIds = new Set([category.id, ...childIds]);
  const limit = Math.max(1, block.itemCount || 4);

  const matched = products
    .filter(
      (p) =>
        p.status === 'published' && p.categoryIds.some((cid) => validIds.has(cid))
    )
    .slice(0, limit);

  return { category, products: matched };
}

export function reorderHomepageBlocks(
  blocks: HomepageBlock[],
  index: number,
  direction: -1 | 1
): HomepageBlock[] {
  const target = index + direction;
  if (index < 0 || index >= blocks.length || target < 0 || target >= blocks.length) {
    return blocks;
  }
  const copy = [...blocks];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy.map((blk, i) => ({ ...blk, order: i + 1 }));
}

export function createCategoryShowcaseBlock(
  blocks: HomepageBlock[],
  category: Category | null,
  idSuffix = String(Date.now())
): HomepageBlock {
  const maxOrder = blocks.reduce((acc, b) => Math.max(acc, b.order), 0);
  return {
    id: `blk-cat-${idSuffix}`,
    type: 'category_showcase',
    title: category ? category.name : 'Category Collection',
    subtitle:
      category?.description || 'Curated products selected from this storefront category.',
    active: true,
    order: maxOrder + 1,
    itemCount: 8,
    categoryId: category?.id ?? null,
    ctaLabel: category ? `View all ${category.name}` : 'Explore collection',
    displayMode: 'grid',
    columns: 5,
    cardStyle: 'inherit',
  };
}

export function getBlockTypeLabel(type: HomepageBlock['type']): string {
  switch (type) {
    case 'hero_slider':
      return 'Hero Slider';
    case 'categories_carousel':
      return 'Categories Carousel';
    case 'flash_sales':
      return 'Flash Sales';
    case 'category_showcase':
      return 'Category Section';
    case 'featured_products':
      return 'Featured Grid';
    case 'craft_story':
      return 'Brand & Partner Story';
    case 'growth_program':
      return 'Growth Program';
  }
}
