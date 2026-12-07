import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertAmount,
  DEFAULT_EXCHANGE_RATES,
  isExchangeRatesStale,
  parseFawazCurrencyApiRates,
  parseOpenErApiRates,
  resetActiveExchangeRates,
  sanitizeExchangeRates,
  setActiveExchangeRates,
} from './exchange-rates.ts';
import { formatMoney } from './commission-engine.ts';

test('parseOpenErApiRates parses valid MAD-based rates and rejects invalid payloads', () => {
  const parsed = parseOpenErApiRates({
    result: 'success',
    base_code: 'MAD',
    rates: { MAD: 1, EUR: 0.0934567, USD: 0.1012345 },
  });
  assert.deepEqual(parsed, { MAD: 1, EUR: 0.093457, USD: 0.101235 });

  assert.equal(parseOpenErApiRates({ result: 'error', rates: { EUR: 0.09, USD: 0.1 } }), null);
  assert.equal(parseOpenErApiRates({ result: 'success', rates: { EUR: -1, USD: 0.1 } }), null);
  assert.equal(parseOpenErApiRates(null), null);
});

test('parseFawazCurrencyApiRates parses lowercase jsDelivr payload and rejects malformed inputs', () => {
  const parsed = parseFawazCurrencyApiRates({
    date: '2026-12-03',
    mad: { mad: 1, eur: 0.0918, usd: 0.0994 },
  });
  assert.deepEqual(parsed, { MAD: 1, EUR: 0.0918, USD: 0.0994 });

  assert.equal(parseFawazCurrencyApiRates({ mad: { eur: 0, usd: 0.1 } }), null);
  assert.equal(parseFawazCurrencyApiRates({}), null);
});

test('sanitizeExchangeRates always pins MAD to 1 and falls back on bad numbers', () => {
  assert.deepEqual(
    sanitizeExchangeRates({ MAD: 99, EUR: 0.095, USD: Number.NaN }),
    { MAD: 1, EUR: 0.095, USD: DEFAULT_EXCHANGE_RATES.USD }
  );
  assert.deepEqual(sanitizeExchangeRates(null), DEFAULT_EXCHANGE_RATES);
});

test('convertAmount accurately converts across MAD, EUR, and USD', () => {
  const rates = { MAD: 1, EUR: 0.095, USD: 0.1 };
  assert.equal(convertAmount(1000, 'MAD', 'EUR', rates), 95);
  assert.equal(convertAmount(1000, 'MAD', 'USD', rates), 100);
  assert.equal(convertAmount(100, 'USD', 'MAD', rates), 1000);
  assert.equal(convertAmount(100, 'USD', 'EUR', rates), 95);
  assert.equal(convertAmount(250, 'MAD', 'MAD', rates), 250);
});

test('isExchangeRatesStale evaluates freshness against TTL', () => {
  const now = Date.parse('2026-12-03T12:00:00.000Z');
  assert.equal(isExchangeRatesStale('2026-12-03T11:00:00.000Z', now, 6 * 3600 * 1000), false);
  assert.equal(isExchangeRatesStale('2026-12-03T04:00:00.000Z', now, 6 * 3600 * 1000), true);
  assert.equal(isExchangeRatesStale(null, now), true);
});

test('formatMoney uses active live exchange rates and supports explicit override', () => {
  try {
    setActiveExchangeRates({ MAD: 1, EUR: 0.095, USD: 0.105 });
    assert.equal(formatMoney(1000, 'MAD'), '1,000.00 MAD');
    assert.equal(formatMoney(1000, 'EUR'), '€95.00');
    assert.equal(formatMoney(1000, 'USD'), '$105.00');
    assert.equal(formatMoney(1000, 'EUR', { MAD: 1, EUR: 0.09, USD: 0.1 }), '€90.00');
  } finally {
    resetActiveExchangeRates();
  }
});
