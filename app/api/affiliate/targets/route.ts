import { NextRequest, NextResponse } from 'next/server';
import { formatMoney } from '@/lib/commission-engine';
import { queryAffiliateTargetOptions } from '@/lib/searchable-combobox';
import { SEED_CATEGORIES, SEED_PRODUCTS } from '@/lib/seed';
import type { Category, CurrencyCode, Product } from '@/lib/types';

interface TargetsDatasetPayload {
  products?: Product[];
  categories?: Category[];
}

function normalizeTargetType(raw: string | null | undefined): 'product' | 'category' {
  return raw === 'category' ? 'category' : 'product';
}

function normalizeCurrency(raw: string | null | undefined): CurrencyCode {
  if (raw === 'USD' || raw === 'EUR' || raw === 'MAD') return raw;
  return 'MAD';
}

export async function GET(req: NextRequest) {
  const sp = new URL(req.url).searchParams;
  const targetType = normalizeTargetType(sp.get('targetType'));
  const query = sp.get('query') ?? '';
  const limit = Math.max(1, Math.min(100, Number(sp.get('limit') ?? '6') || 6));
  const currency = normalizeCurrency(sp.get('currency'));

  const result = queryAffiliateTargetOptions({
    targetType,
    products: SEED_PRODUCTS,
    categories: SEED_CATEGORIES,
    query,
    limit,
    formatPrice: (amt) => formatMoney(amt, currency),
  });

  return NextResponse.json({ result });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      targetType?: string;
      query?: string;
      limit?: number;
      currency?: string;
      dataset?: TargetsDatasetPayload;
    };

    const targetType = normalizeTargetType(body.targetType);
    const query = typeof body.query === 'string' ? body.query : '';
    const limit = Math.max(1, Math.min(100, Number(body.limit ?? 6) || 6));
    const currency = normalizeCurrency(body.currency);
    const products = Array.isArray(body.dataset?.products)
      ? body.dataset.products
      : SEED_PRODUCTS;
    const categories = Array.isArray(body.dataset?.categories)
      ? body.dataset.categories
      : SEED_CATEGORIES;

    const result = queryAffiliateTargetOptions({
      targetType,
      products,
      categories,
      query,
      limit,
      formatPrice: (amt) => formatMoney(amt, currency),
    });

    return NextResponse.json({ result });
  } catch {
    return NextResponse.json({ error: 'Invalid affiliate target query payload' }, { status: 400 });
  }
}
