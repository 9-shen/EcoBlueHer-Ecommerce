import type { Category } from './types';

export const SEO_TITLE_RECOMMENDED_MAX = 60;
export const SEO_DESCRIPTION_RECOMMENDED_MAX = 160;

export interface ResolvedCategorySeo {
  title: string;
  description: string;
  urlPath: string;
  hasCustomTitle: boolean;
  hasCustomDescription: boolean;
}

export type SeoLengthStatus = 'empty' | 'optimal' | 'near_limit' | 'long';

export interface SeoLengthMetrics {
  length: number;
  recommendedMax: number;
  percent: number;
  overBy: number;
  status: SeoLengthStatus;
}

export function sanitizeCategorySeo(input: {
  metaTitle?: string;
  metaDescription?: string;
}): {
  metaTitle: string | undefined;
  metaDescription: string | undefined;
} {
  const cleanTitle = input.metaTitle?.trim();
  const cleanDesc = input.metaDescription?.trim();
  return {
    metaTitle: cleanTitle ? cleanTitle : undefined,
    metaDescription: cleanDesc ? cleanDesc : undefined,
  };
}

export function getSeoLengthStatus(
  value: string,
  recommendedMax: number
): SeoLengthMetrics {
  const trimmed = value.trim();
  const length = trimmed.length === 0 ? 0 : value.length;
  if (length === 0) {
    return {
      length: 0,
      recommendedMax,
      percent: 0,
      overBy: 0,
      status: 'empty',
    };
  }

  const ratio = length / recommendedMax;
  const percent = Math.min(100, Math.round(ratio * 100));
  const overBy = Math.max(0, length - recommendedMax);

  let status: SeoLengthStatus;
  if (length > recommendedMax) {
    status = 'long';
  } else if (ratio > 0.85) {
    status = 'near_limit';
  } else {
    status = 'optimal';
  }

  return {
    length,
    recommendedMax,
    percent,
    overBy,
    status,
  };
}

export function hasCustomCategorySeo(
  category: Pick<Category, 'metaTitle' | 'metaDescription'>
): boolean {
  return Boolean(category.metaTitle?.trim() || category.metaDescription?.trim());
}

/**
 * Resolves the effective SEO title, meta description, and canonical storefront path
 * for a category, falling back cleanly to the category name and description when custom
 * SEO fields are not defined.
 */
export function resolveCategorySeoMetadata(
  category: Pick<Category, 'name' | 'slug' | 'description' | 'metaTitle' | 'metaDescription'>,
  storeName = 'ecoblueher'
): ResolvedCategorySeo {
  const customTitle = category.metaTitle?.trim() ?? '';
  const customDesc = category.metaDescription?.trim() ?? '';
  const safeName = category.name.trim() || 'Category';
  const safeSlug = category.slug.trim() || 'category';

  const title = customTitle || `${safeName} | ${storeName}`;
  const description =
    customDesc ||
    category.description.trim() ||
    `Explore curated ${safeName} selections from ${storeName}.`;

  return {
    title,
    description,
    urlPath: `/shop?category=${encodeURIComponent(safeSlug)}`,
    hasCustomTitle: Boolean(customTitle),
    hasCustomDescription: Boolean(customDesc),
  };
}
