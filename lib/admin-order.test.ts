import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminAssignedOrder,
  canCreateAdminOrder,
  searchClients,
} from './admin-order.ts';
import {
  SEED_AFFILIATE_LINKS,
  SEED_COUPONS,
  SEED_MLM_LEVELS,
  SEED_PAYMENT_GATEWAYS,
  SEED_PRODUCTS,
  SEED_SETTINGS,
  SEED_USERS,
} from './seed.ts';

test('canCreateAdminOrder permits super_admin and manager/support roles and rejects customers', () => {
  const admin = SEED_USERS.find((u) => u.role === 'super_admin')!;
  const customer = SEED_USERS.find((u) => u.role === 'customer')!;

  assert.equal(canCreateAdminOrder(admin), true);
  assert.equal(canCreateAdminOrder({ role: 'manager' }), true);
  assert.equal(canCreateAdminOrder({ role: 'support' }), true);
  assert.equal(canCreateAdminOrder(customer), false);
  assert.equal(canCreateAdminOrder(null), false);
});

test('searchClients filters active customer accounts by name, email, or referral code', () => {
  const all = searchClients(SEED_USERS, '', 5);
  assert.equal(all.items.length, 5);
  assert.equal(all.items.every((u) => u.role === 'customer'), true);

  const byName = searchClients(SEED_USERS, 'nadia', 10);
  assert.equal(byName.items.length, 1);
  assert.equal(byName.items[0].id, 'u-nadia');

  const byRef = searchClients(SEED_USERS, 'REF-DRISS', 10);
  assert.equal(byRef.items.length, 1);
  assert.equal(byRef.items[0].id, 'u-driss');
});

test('buildAdminAssignedOrder assigns order to selected client, deducts stock, and generates pending commissions', () => {
  const admin = SEED_USERS.find((u) => u.id === 'u-admin')!;
  const client = SEED_USERS.find((u) => u.id === 'u-driss')!;
  const product = SEED_PRODUCTS.find((p) => p.id === 'prod-lantern')!;

  const res = buildAdminAssignedOrder({
    actor: admin,
    input: {
      clientId: client.id,
      items: [{ productId: product.id, quantity: 2 }],
      paymentMethod: 'youcan_pay',
      status: 'processing',
      affiliateId: 'u-nadia',
      shippingAddress: {
        fullName: client.name,
        phone: client.phone,
        city: 'Casablanca',
        country: 'Morocco',
        line1: '12 Rue Liberté',
        postalCode: '20000',
      },
      adminNote: 'Placed by phone concierge',
    },
    users: SEED_USERS,
    products: SEED_PRODUCTS,
    coupons: SEED_COUPONS,
    ordersCount: 5,
    mlmLevels: SEED_MLM_LEVELS,
    paymentGateways: SEED_PAYMENT_GATEWAYS,
    affiliateLinks: SEED_AFFILIATE_LINKS,
    settings: SEED_SETTINGS,
    nowIso: '2026-12-02T12:00:00.000Z',
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.order.userId, client.id);
  assert.equal(res.order.customerName, client.name);
  assert.equal(res.order.customerEmail, client.email);
  assert.equal(res.order.affiliateId, 'u-nadia');
  assert.equal(res.order.items.length, 1);
  assert.equal(res.order.items[0].quantity, 2);
  assert.equal(res.order.notes.length, 2);
  assert.equal(
    res.updatedProducts.find((p) => p.id === product.id)?.stockQty,
    product.stockQty - 2
  );
  // Pending commissions generated for affiliate + MLM upline
  assert.ok(res.commissions.some((c) => c.source === 'affiliate' && c.beneficiaryId === 'u-nadia'));
  assert.ok(res.commissions.some((c) => c.source === 'mlm'));
  assert.equal(res.commissions.every((c) => c.status === 'pending'), true);
  assert.equal(res.walletTransactions.length, 0);
});

test('buildAdminAssignedOrder approves commissions and credits wallets immediately when created as delivered', () => {
  const admin = SEED_USERS.find((u) => u.id === 'u-admin')!;
  const client = SEED_USERS.find((u) => u.id === 'u-driss')!;
  const nadiaBefore = SEED_USERS.find((u) => u.id === 'u-nadia')!.walletBalance;

  const res = buildAdminAssignedOrder({
    actor: admin,
    input: {
      clientId: client.id,
      items: [{ productId: 'prod-serum', quantity: 1 }],
      paymentMethod: 'cod',
      status: 'delivered',
      affiliateId: 'u-nadia',
      shippingAddress: {
        fullName: client.name,
        phone: client.phone,
        city: 'Casablanca',
        country: 'Morocco',
        line1: '12 Rue Liberté',
        postalCode: '20000',
      },
    },
    users: SEED_USERS,
    products: SEED_PRODUCTS,
    coupons: SEED_COUPONS,
    ordersCount: 6,
    mlmLevels: SEED_MLM_LEVELS,
    paymentGateways: SEED_PAYMENT_GATEWAYS,
    affiliateLinks: SEED_AFFILIATE_LINKS,
    settings: SEED_SETTINGS,
    nowIso: '2026-12-02T12:05:00.000Z',
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.order.paymentStatus, 'paid');
  assert.equal(res.commissions.every((c) => c.status === 'approved'), true);
  assert.equal(res.walletTransactions.length, res.commissions.length);
  const nadiaAfter = res.updatedUsers.find((u) => u.id === 'u-nadia')!.walletBalance;
  assert.ok(nadiaAfter > nadiaBefore);
});

test('buildAdminAssignedOrder rejects unauthorized customers and invalid inputs', () => {
  const customer = SEED_USERS.find((u) => u.id === 'u-nadia')!;
  const denied = buildAdminAssignedOrder({
    actor: customer,
    input: {
      clientId: 'u-driss',
      items: [{ productId: 'prod-serum', quantity: 1 }],
      paymentMethod: 'cod',
      status: 'processing',
      shippingAddress: {
        fullName: 'Driss',
        phone: '+212 600',
        city: 'Casablanca',
        country: 'Morocco',
        line1: 'Street 1',
        postalCode: '20000',
      },
    },
    users: SEED_USERS,
    products: SEED_PRODUCTS,
    coupons: SEED_COUPONS,
    ordersCount: 5,
    mlmLevels: SEED_MLM_LEVELS,
    paymentGateways: SEED_PAYMENT_GATEWAYS,
    affiliateLinks: SEED_AFFILIATE_LINKS,
    settings: SEED_SETTINGS,
  });
  assert.equal(denied.ok, false);

  const admin = SEED_USERS.find((u) => u.id === 'u-admin')!;
  const emptyItems = buildAdminAssignedOrder({
    actor: admin,
    input: {
      clientId: 'u-driss',
      items: [],
      paymentMethod: 'cod',
      status: 'processing',
      shippingAddress: {
        fullName: 'Driss',
        phone: '+212 600',
        city: 'Casablanca',
        country: 'Morocco',
        line1: 'Street 1',
        postalCode: '20000',
      },
    },
    users: SEED_USERS,
    products: SEED_PRODUCTS,
    coupons: SEED_COUPONS,
    ordersCount: 5,
    mlmLevels: SEED_MLM_LEVELS,
    paymentGateways: SEED_PAYMENT_GATEWAYS,
    affiliateLinks: SEED_AFFILIATE_LINKS,
    settings: SEED_SETTINGS,
  });
  assert.equal(emptyItems.ok, false);
});
