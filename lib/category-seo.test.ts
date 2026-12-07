import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSeoLengthStatus,
  hasCustomCategorySeo,
  resolveCategorySeoMetadata,
  sanitizeCategorySeo,
  SEO_DESCRIPTION_RECOMMENDED_MAX,
  SEO_TITLE_RECOMMENDED_MAX,
} from './category-seo';

test('sanitizeCategorySeo trims custom values and converts blank strings to undefined', () => {
  assert.deepEqual(
    sanitizeCategorySeo({
      metaTitle: '  Moroccan Perfume & Oud  ',
      metaDescription: '   ',
    }),
    {
      metaTitle: 'Moroccan Perfume & Oud',
      metaDescription: undefined,
    }
  );
});

test('resolveCategorySeoMetadata prefers custom metaTitle and metaDescription over fallbacks', () => {
  const custom = resolveCategorySeoMetadata(
    {
      name: 'Perfume',
      slug: 'perfume',
      description: 'Fine fragrances and home scents.',
      metaTitle: 'Luxury Moroccan Perfume | ecoblueher',
      metaDescription: 'Shop handcrafted Moroccan fragrances and pure oud.',
    },
    'ecoblueher'
  );

  assert.equal(custom.title, 'Luxury Moroccan Perfume | ecoblueher');
  assert.equal(custom.description, 'Shop handcrafted Moroccan fragrances and pure oud.');
  assert.equal(custom.urlPath, '/shop?category=perfume');
  assert.equal(custom.hasCustomTitle, true);
  assert.equal(custom.hasCustomDescription, true);

  const fallback = resolveCategorySeoMetadata(
    {
      name: 'Kitchen',
      slug: 'kitchen',
      description: 'Cookware and modern kitchen essentials.',
    },
    'ecoblueher'
  );

  assert.equal(fallback.title, 'Kitchen | ecoblueher');
  assert.equal(fallback.description, 'Cookware and modern kitchen essentials.');
  assert.equal(fallback.hasCustomTitle, false);
  assert.equal(fallback.hasCustomDescription, false);
});

test('getSeoLengthStatus classifies empty, optimal, near_limit, and long inputs accurately', () => {
  assert.deepEqual(getSeoLengthStatus('', SEO_TITLE_RECOMMENDED_MAX), {
    length: 0,
    recommendedMax: 60,
    percent: 0,
    overBy: 0,
    status: 'empty',
  });
  assert.deepEqual(getSeoLengthStatus('Artisan Perfume Collection', SEO_TITLE_RECOMMENDED_MAX), {
    length: 26,
    recommendedMax: 60,
    percent: 43,
    overBy: 0,
    status: 'optimal',
  });
  assert.deepEqual(getSeoLengthStatus('x'.repeat(54), SEO_TITLE_RECOMMENDED_MAX), {
    length: 54,
    recommendedMax: 60,
    percent: 90,
    overBy: 0,
    status: 'near_limit',
  });
  assert.deepEqual(
    getSeoLengthStatus(
      'x'.repeat(SEO_DESCRIPTION_RECOMMENDED_MAX + 5),
      SEO_DESCRIPTION_RECOMMENDED_MAX
    ),
    {
      length: 165,
      recommendedMax: 160,
      percent: 100,
      overBy: 5,
      status: 'long',
    }
  );
});

test('hasCustomCategorySeo detects whether either meta field is populated', () => {
  assert.equal(hasCustomCategorySeo({ metaTitle: undefined, metaDescription: undefined }), false);
  assert.equal(hasCustomCategorySeo({ metaTitle: '  ', metaDescription: '' }), false);
  assert.equal(hasCustomCategorySeo({ metaTitle: 'Custom Title' }), true);
  assert.equal(hasCustomCategorySeo({ metaDescription: 'Custom Description' }), true);
});
