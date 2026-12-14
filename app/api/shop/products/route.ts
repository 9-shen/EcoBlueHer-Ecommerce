import { NextRequest, NextResponse } from 'next/server';
import {
  normalizeShopCatalogQuery,
  parseShopSearchParams,
  queryShopCatalog,
  type ShopCatalogQueryParams,
} from '@/lib/shop-catalog-query';
import { SEED_CATEGORIES, SEED_PRODUCTS } from '@/lib/seed';
import type { Category, Product } from '@/lib/types';

const MAX_DATASET_ITEMS = 500;

interface ShopDatasetPayload {
  products?: Product[];
  categories?: Category[];
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const query = parseShopSearchParams(url.searchParams);
  const result = queryShopCatalog(SEED_PRODUCTS, SEED_CATEGORIES, query);
  return NextResponse.json({ result });
}

function isValidProductLike(item: unknown): item is Product {
  if (!item || typeof item !== 'object') return false;
  const p = item as Partial<Product>;
  return (
    typeof p.id === 'string' &&
    typeof p.title === 'string' &&
    typeof p.sku === 'string' &&
    typeof p.status === 'string' &&
    Array.isArray(p.categoryIds) &&
    Array.isArray(p.tags)
  );
}

function isValidCategoryLike(item: unknown): item is Category {
  if (!item || typeof item !== 'object') return false;
  const c = item as Partial<Category>;
  return (
    typeof c.id === 'string' &&
    typeof c.name === 'string' &&
    typeof c.slug === 'string'
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      query?: ShopCatalogQueryParams;
      dataset?: ShopDatasetPayload;
    };

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
    }

    const rawProducts = Array.isArray(body.dataset?.products)
      ? body.dataset.products.slice(0, MAX_DATASET_ITEMS).filter(isValidProductLike)
      : SEED_PRODUCTS;
    const rawCategories = Array.isArray(body.dataset?.categories)
      ? body.dataset.categories.slice(0, MAX_DATASET_ITEMS).filter(isValidCategoryLike)
      : SEED_CATEGORIES;

    const query = normalizeShopCatalogQuery(body.query ?? {});
    const result = queryShopCatalog(rawProducts, rawCategories, query);

    return NextResponse.json({ result });
  } catch {
    return NextResponse.json({ error: 'Invalid query request body' }, { status: 400 });
  }
}
