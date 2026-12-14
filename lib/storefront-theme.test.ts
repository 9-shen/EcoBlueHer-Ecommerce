import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STOREFRONT_THEME,
  darkenHexColor,
  getAccessibleTextOnHex,
  getCardRadiusClasses,
  getCarouselItemWidthClass,
  getGridColsClass,
  getImageAspectClass,
  getStockProgressMetrics,
  hexToRgba,
  mergeStorefrontTheme,
  normalizeHexColor,
  resolveSectionDesign,
  sanitizeSectionBackground,
} from './storefront-theme';

test('normalizeHexColor validates and expands 3-digit hex codes safely', () => {
  assert.equal(normalizeHexColor('#059669'), '#059669');
  assert.equal(normalizeHexColor('#0F9'), '#00ff99');
  assert.equal(normalizeHexColor('  #047857  '), '#047857');
  assert.equal(normalizeHexColor('not-a-color', '#10b981'), '#10b981');
  assert.equal(normalizeHexColor('javascript:alert(1)'), '#059669');
});

test('darkenHexColor and hexToRgba produce valid CSS color values', () => {
  const darker = darkenHexColor('#059669', 0.15);
  assert.match(darker, /^#[0-9a-f]{6}$/);
  assert.notEqual(darker, '#059669');
  assert.equal(hexToRgba('#059669', 0.1), 'rgba(5, 150, 105, 0.1)');
  assert.equal(getAccessibleTextOnHex('#059669'), '#ffffff');
  assert.equal(getAccessibleTextOnHex('#ecfdf5'), '#0f172a');
});

test('mergeStorefrontTheme preserves green defaults when partial config has missing or invalid fields', () => {
  const merged = mergeStorefrontTheme({
    primaryColor: 'invalid',
    defaultColumns: 99 as never,
    buyNowLabel: '  ',
  });
  assert.equal(merged.primaryColor, DEFAULT_STOREFRONT_THEME.primaryColor);
  assert.equal(merged.defaultColumns, DEFAULT_STOREFRONT_THEME.defaultColumns);
  assert.equal(merged.buyNowLabel, 'Buy Now');
  assert.equal(merged.cardStyle, 'commerce_dual');
});

test('resolveSectionDesign inherits global green theme and applies per-section overrides', () => {
  const globalTheme = mergeStorefrontTheme({
    primaryColor: '#059669',
    defaultDisplayMode: 'grid',
    defaultColumns: 5,
    cardStyle: 'commerce_dual',
  });

  const inherited = resolveSectionDesign({}, globalTheme);
  assert.equal(inherited.displayMode, 'grid');
  assert.equal(inherited.columns, 5);
  assert.equal(inherited.primaryColor, '#059669');
  assert.equal(inherited.cardStyle, 'commerce_dual');

  const overridden = resolveSectionDesign(
    {
      displayMode: 'carousel',
      columns: 6,
      accentColor: '#047857',
      backgroundColor: '#ecfdf5',
      cardStyle: 'classic_minimal',
      showStockBar: false,
      showBuyNow: false,
    },
    globalTheme
  );
  assert.equal(overridden.displayMode, 'carousel');
  assert.equal(overridden.columns, 6);
  assert.equal(overridden.primaryColor, '#047857');
  assert.equal(overridden.sectionBackgroundColor, '#ecfdf5');
  assert.equal(overridden.cardStyle, 'classic_minimal');
  assert.equal(overridden.showStockBar, false);
  assert.equal(overridden.showBuyNow, false);
});

test('sanitizeSectionBackground rejects invalid values', () => {
  assert.equal(sanitizeSectionBackground('transparent'), 'transparent');
  assert.equal(sanitizeSectionBackground('#ecfdf5'), '#ecfdf5');
  assert.equal(sanitizeSectionBackground('url(evil)'), 'transparent');
});

test('grid, carousel, radius, and aspect helpers map cleanly', () => {
  assert.ok(getGridColsClass(6).includes('xl:grid-cols-6'));
  assert.ok(getGridColsClass(5).includes('xl:grid-cols-5'));
  assert.ok(getCarouselItemWidthClass(4).includes('lg:w-[300px]'));
  assert.equal(getCardRadiusClasses('soft').card, 'rounded-2xl');
  assert.equal(getImageAspectClass('square'), 'aspect-square');
  assert.equal(getImageAspectClass('portrait'), 'aspect-[4/5]');
});

test('getStockProgressMetrics calculates real availability status and percentages', () => {
  const out = getStockProgressMetrics(0, 5);
  assert.equal(out.available, 0);
  assert.equal(out.percent, 0);
  assert.equal(out.demandLabel, 'OUT OF STOCK');
  assert.equal(out.tone, 'out');

  const low = getStockProgressMetrics(3, 5);
  assert.equal(low.available, 3);
  assert.equal(low.demandLabel, 'HIGH DEMAND!');
  assert.equal(low.tone, 'high');
  assert.ok(low.percent >= 14 && low.percent <= 35);

  const healthy = getStockProgressMetrics(28, 5);
  assert.equal(healthy.available, 28);
  assert.equal(healthy.demandLabel, 'IN STOCK');
  assert.equal(healthy.tone, 'normal');
  assert.ok(healthy.percent >= 50 && healthy.percent <= 100);
});
