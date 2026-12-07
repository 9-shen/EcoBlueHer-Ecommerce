import { NextRequest, NextResponse } from 'next/server';
import {
  createFallbackSnapshot,
  parseFawazCurrencyApiRates,
  parseOpenErApiRates,
  type ExchangeRatesSnapshot,
} from '@/lib/exchange-rates';

const SERVER_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const REFRESH_COOLDOWN_MS = 10 * 1000; // 10 seconds min interval between forced refreshes
const FETCH_TIMEOUT_MS = 5000;

// Hardcoded allowlisted free, no-key exchange rate API endpoints (base: MAD)
const PROVIDERS = [
  {
    name: 'ExchangeRate-API (Free Open Access)',
    url: 'https://open.er-api.com/v6/latest/MAD',
    parse: parseOpenErApiRates,
  },
  {
    name: 'Currency API (jsDelivr Open CDN)',
    url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/mad.json',
    parse: parseFawazCurrencyApiRates,
  },
] as const;

let cachedSnapshot: ExchangeRatesSnapshot | null = null;
let cachedAtMs = 0;

async function fetchLiveExchangeRates(): Promise<ExchangeRatesSnapshot> {
  const nowIso = new Date().toISOString();

  for (const provider of PROVIDERS) {
    try {
      const response = await fetch(provider.url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });

      if (!response.ok) continue;

      const payload: unknown = await response.json();
      const parsed = provider.parse(payload);
      if (parsed) {
        return {
          base: 'MAD',
          rates: parsed,
          provider: provider.name,
          fetchedAt: nowIso,
          source: 'live',
        };
      }
    } catch {
      // Try next free provider
    }
  }

  return createFallbackSnapshot(nowIso);
}

export async function GET(request: NextRequest) {
  const forceRefresh = request.nextUrl.searchParams.get('refresh') === '1';
  const now = Date.now();

  const canServeCache =
    cachedSnapshot !== null &&
    cachedSnapshot.source === 'live' &&
    ((!forceRefresh && now - cachedAtMs < SERVER_CACHE_TTL_MS) ||
      (forceRefresh && now - cachedAtMs < REFRESH_COOLDOWN_MS));

  if (canServeCache && cachedSnapshot) {
    return NextResponse.json(cachedSnapshot, {
      status: 200,
      headers: {
        'Cache-Control': forceRefresh ? 'no-store' : 'public, max-age=300',
      },
    });
  }

  const snapshot = await fetchLiveExchangeRates();
  if (snapshot.source === 'live' || !cachedSnapshot) {
    cachedSnapshot = snapshot;
    cachedAtMs = now;
  }

  return NextResponse.json(snapshot, {
    status: 200,
    headers: {
      'Cache-Control': forceRefresh ? 'no-store' : 'public, max-age=300',
    },
  });
}
