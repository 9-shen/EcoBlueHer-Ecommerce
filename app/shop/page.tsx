import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { StorefrontShell } from '@/components/StorefrontShell';
import { ShopCatalogClient } from '@/components/storefront/ShopCatalogClient';
import { resolveCategorySeoMetadata } from '@/lib/category-seo';
import { SEED_CATEGORIES, SEED_PRODUCTS, SEED_SETTINGS } from '@/lib/seed';
import { parseShopSearchParams, queryShopCatalog } from '@/lib/shop-catalog-query';

export const dynamic = 'force-dynamic';

type RawSearchParams = Record<string, string | string[] | undefined>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const params = parseShopSearchParams(sp);
  const storeName = SEED_SETTINGS.storeName || 'ecoblueher';

  if (params.category !== 'all') {
    const matched = SEED_CATEGORIES.find(
      (c) => c.slug === params.category || c.id === params.category
    );
    if (matched) {
      const seo = resolveCategorySeoMetadata(matched, storeName);
      return {
        title: params.page > 1 ? `${seo.title} — Page ${params.page}` : seo.title,
        description: seo.description,
      };
    }
  }

  return {
    title: params.page > 1 ? `Collection — Page ${params.page} | ${storeName}` : `Collection | ${storeName}`,
    description:
      'Handcrafted architectural lighting, mineral ceramics, textiles, and Souss botanicals.',
  };
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const sp = await searchParams;
  const initialParams = parseShopSearchParams(sp);
  const initialResult = queryShopCatalog(SEED_PRODUCTS, SEED_CATEGORIES, initialParams);

  return (
    <StorefrontShell>
      <Suspense
        fallback={
          <div className="max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 py-16 text-sm text-slate-500">
            Loading catalog...
          </div>
        }
      >
        <ShopCatalogClient
          initialParams={initialResult.appliedQuery}
          initialResult={initialResult}
        />
      </Suspense>
    </StorefrontShell>
  );
}
