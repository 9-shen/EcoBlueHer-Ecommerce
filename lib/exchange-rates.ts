import type { CurrencyCode } from './types';

export const SUPPORTED_CURRENCIES: readonly CurrencyCode[] = ['MAD', 'EUR', 'USD'] as const;

export const CURRENCY_META: Record<
  CurrencyCode,
  { code: CurrencyCode; name: string; symbol: string; isDefault?: boolean }
> = {
  MAD: { code: 'MAD', name: 'Moroccan Dirham', symbol: 'MAD', isDefault: true },
  EUR: { code: 'EUR', name: 'Euro', symbol: '€' },
  USD: { code: 'USD', name: 'US Dollar', symbol: '$' },
};

export type ExchangeRatesMap = Record<CurrencyCode, number>;

export const DEFAULT_EXCHANGE_RATES: ExchangeRatesMap = {
  MAD: 1,
  EUR: 0.092,
  USD: 0.1,
};

export interface ExchangeRatesSnapshot {
  base: 'MAD';
  rates: ExchangeRatesMap;
  provider: string;
  fetchedAt: string;
  source: 'live' | 'fallback';
}

export const EXCHANGE_RATE_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

let activeExchangeRates: ExchangeRatesMap = { ...DEFAULT_EXCHANGE_RATES };

export function getActiveExchangeRates(): ExchangeRatesMap {
  return activeExchangeRates;
}

export function setActiveExchangeRates(rates: Partial<ExchangeRatesMap>): ExchangeRatesMap {
  activeExchangeRates = sanitizeExchangeRates(rates);
  return activeExchangeRates;
}

export function resetActiveExchangeRates(): void {
  activeExchangeRates = { ...DEFAULT_EXCHANGE_RATES };
}

function isValidRate(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0.0001 && value < 10000;
}

function roundRate(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

export function sanitizeExchangeRates(partial?: Partial<Record<string, unknown>> | null): ExchangeRatesMap {
  const eur = partial && isValidRate(partial.EUR) ? roundRate(partial.EUR) : DEFAULT_EXCHANGE_RATES.EUR;
  const usd = partial && isValidRate(partial.USD) ? roundRate(partial.USD) : DEFAULT_EXCHANGE_RATES.USD;
  return {
    MAD: 1,
    EUR: eur,
    USD: usd,
  };
}

export function createFallbackSnapshot(nowIso: string = new Date().toISOString()): ExchangeRatesSnapshot {
  return {
    base: 'MAD',
    rates: { ...DEFAULT_EXCHANGE_RATES },
    provider: 'Reference Fallback',
    fetchedAt: nowIso,
    source: 'fallback',
  };
}

/**
 * Parses ExchangeRate-API open endpoint: https://open.er-api.com/v6/latest/MAD
 */
export function parseOpenErApiRates(payload: unknown): ExchangeRatesMap | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;
  if (obj.result !== 'success' || !obj.rates || typeof obj.rates !== 'object') return null;
  const rates = obj.rates as Record<string, unknown>;
  if (!isValidRate(rates.EUR) || !isValidRate(rates.USD)) return null;
  return {
    MAD: 1,
    EUR: roundRate(rates.EUR),
    USD: roundRate(rates.USD),
  };
}

/**
 * Parses Fawaz Ahmed free currency API:
 * https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/mad.json
 */
export function parseFawazCurrencyApiRates(payload: unknown): ExchangeRatesMap | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;
  if (!obj.mad || typeof obj.mad !== 'object') return null;
  const rates = obj.mad as Record<string, unknown>;
  if (!isValidRate(rates.eur) || !isValidRate(rates.usd)) return null;
  return {
    MAD: 1,
    EUR: roundRate(rates.eur),
    USD: roundRate(rates.usd),
  };
}

export function convertAmount(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  rates: ExchangeRatesMap = activeExchangeRates
): number {
  if (!Number.isFinite(amount)) return 0;
  if (from === to) return Math.round((amount + Number.EPSILON) * 100) / 100;
  const fromRate = rates[from] || DEFAULT_EXCHANGE_RATES[from];
  const toRate = rates[to] || DEFAULT_EXCHANGE_RATES[to];
  const inMad = amount / fromRate;
  const converted = inMad * toRate;
  return Math.round((converted + Number.EPSILON) * 100) / 100;
}

export function isExchangeRatesStale(
  fetchedAt: string | undefined | null,
  nowMs: number = Date.now(),
  maxAgeMs: number = EXCHANGE_RATE_CACHE_TTL_MS
): boolean {
  if (!fetchedAt) return true;
  const ts = Date.parse(fetchedAt);
  if (!Number.isFinite(ts)) return true;
  return nowMs - ts >= maxAgeMs;
}
