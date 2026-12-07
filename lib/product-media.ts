import type { Category, Product } from './types';

export const MAX_GALLERY_PHOTOS = 3;
export const DEFAULT_MAX_UPLOAD_MB = 1;
export const CATEGORY_PAGE_SIZE = 10;
export const DEFAULT_CATEGORY_ID = 'cat-default';

export const DEFAULT_CATEGORY: Category = {
  id: DEFAULT_CATEGORY_ID,
  parentId: null,
  name: 'Default',
  slug: 'default',
  description: 'Fallback category automatically assigned to products without a category.',
  sortOrder: 0,
  visible: true,
  isDefault: true,
};

export function isDefaultCategory(category: Pick<Category, 'id' | 'isDefault'>): boolean {
  return Boolean(category.isDefault || category.id === DEFAULT_CATEGORY_ID);
}

/**
 * Ensures the protected Default category always exists in the category list
 * (including when hydrating legacy localStorage state).
 */
export function ensureDefaultCategory(categories: Category[]): Category[] {
  const existingDefault = categories.find((c) => isDefaultCategory(c));
  if (existingDefault) {
    return categories.map((c) =>
      c.id === existingDefault.id ? { ...c, parentId: null, isDefault: true } : c
    );
  }
  return [DEFAULT_CATEGORY, ...categories];
}

/**
 * Ensures every product references at least one valid category, falling back to Default.
 */
export function ensureProductCategories(products: Product[], categories: Category[]): Product[] {
  const normalizedCats = ensureDefaultCategory(categories);
  const validIds = new Set(normalizedCats.map((c) => c.id));
  const defaultCat = normalizedCats.find((c) => isDefaultCategory(c)) ?? DEFAULT_CATEGORY;

  return products.map((product) => {
    const validProductCats = product.categoryIds.filter((id) => validIds.has(id));
    if (validProductCats.length > 0) {
      return validProductCats.length === product.categoryIds.length
        ? product
        : { ...product, categoryIds: validProductCats };
    }
    return { ...product, categoryIds: [defaultCat.id] };
  });
}

/**
 * Deletes a non-default category, promotes its direct sub-categories to top-level,
 * and moves every product belonging to the deleted category straight to Default.
 */
export function deleteCategoryWithFallback(
  categories: Category[],
  products: Product[],
  categoryId: string
): {
  deleted: boolean;
  categories: Category[];
  products: Product[];
  reassignedCount: number;
} {
  const normalizedCats = ensureDefaultCategory(categories);
  const target = normalizedCats.find((c) => c.id === categoryId);
  if (!target || isDefaultCategory(target)) {
    return {
      deleted: false,
      categories: normalizedCats,
      products,
      reassignedCount: 0,
    };
  }

  const defaultCat = normalizedCats.find((c) => isDefaultCategory(c)) ?? DEFAULT_CATEGORY;
  const nextCategories = normalizedCats
    .filter((c) => c.id !== categoryId)
    .map((c) => (c.parentId === categoryId ? { ...c, parentId: null } : c));

  let reassignedCount = 0;
  const nextProducts = products.map((product) => {
    if (!product.categoryIds.includes(categoryId)) return product;
    reassignedCount += 1;
    return { ...product, categoryIds: [defaultCat.id] };
  });

  return {
    deleted: true,
    categories: nextCategories,
    products: nextProducts,
    reassignedCount,
  };
}

export interface ImageFileDescriptor {
  name: string;
  type: string;
  size: number;
}

export function mbToBytes(mb: number): number {
  const safeMb = Number.isFinite(mb) && mb > 0 ? mb : DEFAULT_MAX_UPLOAD_MB;
  return Math.round(safeMb * 1024 * 1024);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function validateImageFile(
  file: ImageFileDescriptor,
  maxSizeMb: number
): { ok: true } | { ok: false; error: string } {
  const safeMaxMb = Number.isFinite(maxSizeMb) && maxSizeMb > 0 ? maxSizeMb : DEFAULT_MAX_UPLOAD_MB;
  if (!file.type.startsWith('image/')) {
    return {
      ok: false,
      error: `"${file.name}" is not a supported image file. Please select a PNG, JPG, or WebP image.`,
    };
  }

  const maxBytes = mbToBytes(safeMaxMb);
  if (file.size > maxBytes) {
    return {
      ok: false,
      error: `"${file.name}" (${formatFileSize(file.size)}) exceeds the ${safeMaxMb} MB maximum upload limit configured in Settings.`,
    };
  }

  return { ok: true };
}

export function validateGallerySelection<T extends ImageFileDescriptor>(params: {
  existingCount: number;
  incomingFiles: T[];
  maxSizeMb: number;
  maxGallery?: number;
}): { accepted: T[]; errors: string[] } {
  const { existingCount, incomingFiles, maxSizeMb, maxGallery = MAX_GALLERY_PHOTOS } = params;
  const accepted: T[] = [];
  const errors: string[] = [];

  let remainingSlots = Math.max(0, maxGallery - existingCount);
  if (remainingSlots === 0 && incomingFiles.length > 0) {
    errors.push(`Gallery is full (maximum ${maxGallery} photos allowed). Remove a photo first.`);
    return { accepted, errors };
  }

  for (const file of incomingFiles) {
    if (remainingSlots <= 0) {
      errors.push(
        `Maximum ${maxGallery} gallery photos allowed. "${file.name}" was skipped.`
      );
      continue;
    }

    const check = validateImageFile(file, maxSizeMb);
    if (!check.ok) {
      errors.push(check.error);
      continue;
    }

    accepted.push(file);
    remainingSlots -= 1;
  }

  return { accepted, errors };
}

export interface SearchableCategoryOption {
  id: string;
  name: string;
  slug: string;
  parentName: string | null;
  displayLabel: string;
}

/**
 * Dynamically searches and incrementally paginates categories so large category catalogs
 * never render all DOM nodes at once.
 */
export function searchAndPaginateCategories(
  categories: Category[],
  query: string,
  limit = CATEGORY_PAGE_SIZE
): {
  items: SearchableCategoryOption[];
  totalMatches: number;
  hasMore: boolean;
} {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const normalizedQuery = query.trim().toLowerCase();

  const mapped: SearchableCategoryOption[] = categories.map((c) => {
    const parent = c.parentId ? byId.get(c.parentId) ?? null : null;
    return {
      id: c.id,
      name: c.name,
      slug: c.slug,
      parentName: parent ? parent.name : null,
      displayLabel: parent ? `${parent.name} › ${c.name}` : c.name,
    };
  });

  const filtered = normalizedQuery
    ? mapped.filter(
        (opt) =>
          opt.name.toLowerCase().includes(normalizedQuery) ||
          opt.slug.toLowerCase().includes(normalizedQuery) ||
          (opt.parentName && opt.parentName.toLowerCase().includes(normalizedQuery))
      )
    : mapped;

  const safeLimit = Math.max(1, limit);
  const items = filtered.slice(0, safeLimit);

  return {
    items,
    totalMatches: filtered.length,
    hasMore: filtered.length > items.length,
  };
}
