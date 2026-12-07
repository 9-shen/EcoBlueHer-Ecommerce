import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isSafeNextImageSrc,
  sanitizeUserForTransport,
  sanitizeUsersForTransport,
} from './security-utils';
import type { User } from './types';

const sampleUser: User = {
  id: 'u-1',
  name: 'Nadia Benali',
  email: 'nadia@daratlas.ma',
  password: 'password123',
  phone: '+212600000000',
  role: 'customer',
  status: 'active',
  referralCode: 'NADIA-10',
  sponsorId: null,
  affiliateStatus: 'approved',
  walletBalance: 150,
  createdAt: '2026-01-01T00:00:00Z',
  addresses: [],
};

test('sanitizeUserForTransport redacts password without mutating original user', () => {
  const safe = sanitizeUserForTransport(sampleUser);
  assert.equal(safe.password, '');
  assert.equal(safe.email, sampleUser.email);
  assert.equal(sampleUser.password, 'password123');

  const list = sanitizeUsersForTransport([sampleUser]);
  assert.equal(list.length, 1);
  assert.equal(list[0].password, '');
});

test('isSafeNextImageSrc permits local paths, raster data URLs, and allowlisted hosts only', () => {
  assert.equal(isSafeNextImageSrc('/images/product_brass_lantern.jpg'), true);
  assert.equal(isSafeNextImageSrc('/assets/aistudio/sample.png'), true);
  assert.equal(isSafeNextImageSrc('https://picsum.photos/seed/test/800/600'), true);
  assert.equal(isSafeNextImageSrc('data:image/png;base64,iVBORw0KGgo='), true);

  assert.equal(isSafeNextImageSrc(''), false);
  assert.equal(isSafeNextImageSrc('not-a-valid-url'), false);
  assert.equal(isSafeNextImageSrc('//evil.example/img.png'), false);
  assert.equal(isSafeNextImageSrc('javascript:alert(1)'), false);
  assert.equal(isSafeNextImageSrc('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeNextImageSrc('https://unconfigured.example.com/photo.jpg'), false);
});
