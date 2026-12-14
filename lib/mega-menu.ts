import type {
  Category,
  MegaMenuColumns,
  MegaMenuPromoCard,
  Product,
  ShopMegaMenuConfig,
} from './types';

export interface MegaMenuStockImageOption {
  label: string;
  url: string;
}

export const MEGA_MENU_STOCK_IMAGES: MegaMenuStockImageOption[] = [
  { label: 'Moroccan Studio Hero', url: '/images/hero_dar_atlas_1796159223270.jpg' },
  { label: 'Botanical Argan Elixir', url: '/images/product_argan_elixir_1796159224674.jpg' },
  { label: 'Tamegroute Ceramic Vase', url: '/images/product_zellige_vase_1796159225605.jpg' },
  { label: 'Pierced Brass Lantern', url: '/images/product_brass_lantern_1796159224595.jpg' },
  { label: 'Oud & Amber Candle', url: '/images/product_oud_candle_1796159227161.jpg' },
  { label: 'Atlas Woven Textile', url: '/images/product_atlas_rug_1796159225924.jpg' },
  { label: 'Leather Tote & Bags', url: '/images/product_leather_tote_1796848899080.jpg' },
  { label: 'Mineral Makeup Set', url: '/images/product_makeup_set_1796848901321.jpg' },
  { label: 'Woman Fashion Editorial', url: '/images/product_woman_fashion_1796848903396.jpg' },
  { label: 'Wireless Acoustic Audio', url: '/images/product_wireless_audio_1796848900180.jpg' },
];

export const DEFAULT_SHOP_MEGA_MENU: ShopMegaMenuConfig = {
  enabled: true,
  heading: 'Shop by Category',
  viewAllLabel: 'Browse All Products',
  columns: 3,
  maxCategories: 9,
  showCategoryThumbnails: true,
  showSubcategories: true,
  showProductCounts: true,
  showPromoCards: true,
  categorySelectionMode: 'auto',
  selectedCategoryIds: [],
  promoCards: [
    {
      id: 'mega-promo-natural',
      title: 'Natural & Botanicals',
      subtitle: 'Cold-pressed Souss Valley elixirs & pure hydrosols',
      image: '/images/product_argan_elixir_1796159224674.jpg',
      href: '/shop?category=natural-and-products',
      ctaLabel: 'Explore Natural',
      active: true,
    },
    {
      id: 'mega-promo-signatures',
      title: 'Ecoblueher Signatures',
      subtitle: 'Architectural brass, ceramics & studio editions',
      image: '/images/product_brass_lantern_1796159224595.jpg',
      href: '/shop?category=ecoblueher',
      ctaLabel: 'Shop Signatures',
      active: true,
    },
  ],
};

export interface ResolvedMegaMenuCategory {
  category: Category;
  subcategories: Category[];
  productCount: number;
  thumbnail: string | null;
}

export function sanitizePromoHref(raw: string | undefined | null): string {
  const value = (raw ?? '').trim();
  if (!value) return '/shop';
  if (value.startsWith('/') && !value.startsWith('//')) {
    return value;
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Fall through to safe default
  }
  return '/shop';
}

function clampColumns(value: unknown): MegaMenuColumns {
  if (value === 2 || value === 3 || value === 4) return value;
  return DEFAULT_SHOP_MEGA_MENU.columns;
}

function clampMaxCategories(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_SHOP_MEGA_MENU.maxCategories;
  }
  return Math.max(2, Math.min(16, Math.floor(value)));
}

function normalizePromoCards(cards: unknown): MegaMenuPromoCard[] {
  if (!Array.isArray(cards)) {
    return DEFAULT_SHOP_MEGA_MENU.promoCards.map((c) => ({ ...c }));
  }
  return cards
    .filter((item): item is Partial<MegaMenuPromoCard> => Boolean(item && typeof item === 'object'))
    .slice(0, 4)
    .map((card, index) => ({
      id:
        typeof card.id === 'string' && card.id.trim().length > 0
          ? card.id.trim()
          : `mega-promo-${index + 1}`,
      title:
        typeof card.title === 'string' && card.title.trim().length > 0
          ? card.title.trim()
          : 'Featured Collection',
      subtitle: typeof card.subtitle === 'string' ? card.subtitle.trim() : '',
      image:
        typeof card.image === 'string' && card.image.trim().length > 0
          ? card.image.trim()
          : MEGA_MENU_STOCK_IMAGES[0].url,
      href: sanitizePromoHref(card.href),
      ctaLabel:
        typeof card.ctaLabel === 'string' && card.ctaLabel.trim().length > 0
          ? card.ctaLabel.trim()
          : 'Explore',
      active: typeof card.active === 'boolean' ? card.active : true,
    }));
}

export function mergeShopMegaMenuConfig(
  raw?: Partial<ShopMegaMenuConfig> | null
): ShopMegaMenuConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_SHOP_MEGA_MENU,
      selectedCategoryIds: [...DEFAULT_SHOP_MEGA_MENU.selectedCategoryIds],
      promoCards: DEFAULT_SHOP_MEGA_MENU.promoCards.map((c) => ({ ...c })),
    };
  }

  const selectedIds = Array.isArray(raw.selectedCategoryIds)
    ? Array.from(
        new Set(
          raw.selectedCategoryIds.filter(
            (id): id is string => typeof id === 'string' && id.trim().length > 0
          )
        )
      )
    : [];

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_SHOP_MEGA_MENU.enabled,
    heading:
      typeof raw.heading === 'string' && raw.heading.trim().length > 0
        ? raw.heading.trim()
        : DEFAULT_SHOP_MEGA_MENU.heading,
    viewAllLabel:
      typeof raw.viewAllLabel === 'string' && raw.viewAllLabel.trim().length > 0
        ? raw.viewAllLabel.trim()
        : DEFAULT_SHOP_MEGA_MENU.viewAllLabel,
    columns: clampColumns(raw.columns),
    maxCategories: clampMaxCategories(raw.maxCategories),
    showCategoryThumbnails:
      typeof raw.showCategoryThumbnails === 'boolean'
        ? raw.showCategoryThumbnails
        : DEFAULT_SHOP_MEGA_MENU.showCategoryThumbnails,
    showSubcategories:
      typeof raw.showSubcategories === 'boolean'
        ? raw.showSubcategories
        : DEFAULT_SHOP_MEGA_MENU.showSubcategories,
    showProductCounts:
      typeof raw.showProductCounts === 'boolean'
        ? raw.showProductCounts
        : DEFAULT_SHOP_MEGA_MENU.showProductCounts,
    showPromoCards:
      typeof raw.showPromoCards === 'boolean'
        ? raw.showPromoCards
        : DEFAULT_SHOP_MEGA_MENU.showPromoCards,
    categorySelectionMode: raw.categorySelectionMode === 'custom' ? 'custom' : 'auto',
    selectedCategoryIds: selectedIds,
    promoCards: normalizePromoCards(raw.promoCards),
  };
}

export function resolveMegaMenuCategories(
  categories: Category[],
  products: Product[],
  config: ShopMegaMenuConfig
): ResolvedMegaMenuCategory[] {
  const visibleCategories = categories.filter((c) => c.visible);
  const categoryById = new Map<string, Category>();
  for (const cat of visibleCategories) {
    categoryById.set(cat.id, cat);
  }

  const publishedProducts = products.filter((p) => p.status === 'published');

  // Pre-compute published product count and fallback thumbnail per category
  const countByCategoryId = new Map<string, number>();
  const fallbackImgByCategoryId = new Map<string, string>();
  for (const product of publishedProducts) {
    for (const cid of product.categoryIds) {
      countByCategoryId.set(cid, (countByCategoryId.get(cid) ?? 0) + 1);
      if (!fallbackImgByCategoryId.has(cid) && product.featuredImage) {
        fallbackImgByCategoryId.set(cid, product.featuredImage);
      }
    }
  }

  let chosen: Category[] = [];
  if (config.categorySelectionMode === 'custom' && config.selectedCategoryIds.length > 0) {
    chosen = config.selectedCategoryIds
      .map((id) => categoryById.get(id))
      .filter((c): c is Category => Boolean(c));
  }

  if (chosen.length === 0) {
    const topLevel = visibleCategories
      .filter((c) => c.parentId === null)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    const nonDefaultTopLevel = topLevel.filter((c) => !c.isDefault);
    chosen =
      nonDefaultTopLevel.length > 0
        ? nonDefaultTopLevel
        : topLevel.length > 0
          ? topLevel
          : [...visibleCategories].sort(
              (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
            );
  }

  const limited = chosen.slice(0, clampMaxCategories(config.maxCategories));

  return limited.map((category) => {
    const subcategories = visibleCategories
      .filter((c) => c.parentId === category.id)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      .slice(0, 5);

    const directCount = countByCategoryId.get(category.id) ?? 0;
    const subCount = subcategories.reduce(
      (sum, sub) => sum + (countByCategoryId.get(sub.id) ?? 0),
      0
    );
    const thumbnail =
      category.featuredImage ||
      fallbackImgByCategoryId.get(category.id) ||
      subcategories
        .map((sub) => sub.featuredImage || fallbackImgByCategoryId.get(sub.id))
        .find((img): img is string => Boolean(img)) ||
      null;

    return {
      category,
      subcategories,
      productCount: directCount + subCount,
      thumbnail,
    };
  });
}

export function getMegaMenuGridClass(columns: MegaMenuColumns): string {
  switch (columns) {
    case 2:
      return 'grid-cols-1 sm:grid-cols-2';
    case 4:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
    case 3:
    default:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
  }
}

export function reorderStringIds(
  ids: string[],
  id: string,
  direction: 'up' | 'down'
): string[] {
  const idx = ids.indexOf(id);
  if (idx === -1) return ids;
  const target = direction === 'up' ? idx - 1 : idx + 1;
  if (target < 0 || target >= ids.length) return ids;
  const next = [...ids];
  const [moved] = next.splice(idx, 1);
  next.splice(target, 0, moved);
  return next;
}
