import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminOrderDetailView,
  canCustomerViewOrder,
  getOrderProductPreviews,
} from './order-detail';
import type { CommissionRecord, Order, Product, User } from './types';

const makeUser = (id: string, name: string, sponsorId: string | null): User => ({
  id,
  name,
  email: `${id}@example.com`,
  password: 'pass',
  phone: '+212600000000',
  role: 'customer',
  status: 'active',
  referralCode: `REF-${id.toUpperCase()}`,
  sponsorId,
  affiliateStatus: 'approved',
  walletBalance: 120,
  createdAt: '2026-01-01T00:00:00Z',
  addresses: [],
});

const productA: Product = {
  id: 'prod-1',
  title: 'Fez Brass Lamp',
  slug: 'fez-brass-lamp',
  shortDescription: 'Lamp',
  longDescription: 'Lamp details',
  sku: 'FEZ-01',
  regularPrice: 300,
  salePrice: null,
  stockQty: 10,
  lowStockThreshold: 2,
  featuredImage: '/images/lamp.jpg',
  galleryImages: [],
  categoryIds: ['cat-1'],
  tags: [],
  weightKg: 1.5,
  dimensions: '20x20',
  status: 'published',
  createdAt: '2026-01-01T00:00:00Z',
};

test('buildAdminOrderDetailView resolves product images, per-item cashback, affiliate, and ordered 3-tier upline chain', () => {
  const users = [
    makeUser('u-l3', 'Amina L3', null),
    makeUser('u-l2', 'Bilal L2', 'u-l3'),
    makeUser('u-l1', 'Chaima L1', 'u-l2'),
    makeUser('u-aff', 'Nadia Affiliate', null),
    makeUser('u-buyer', 'Driss Buyer', 'u-l1'),
  ];

  const order: Order = {
    id: 'ord-test-1',
    number: 'DA-2026-9001',
    userId: 'u-buyer',
    customerName: 'Driss Buyer',
    customerEmail: 'u-buyer@example.com',
    customerPhone: '+212611111111',
    status: 'completed',
    subtotal: 1800,
    discount: 0,
    shipping: 0,
    tax: 0,
    total: 1800,
    currency: 'MAD',
    paymentMethod: 'cod',
    paymentStatus: 'paid',
    affiliateId: 'u-aff',
    affiliateCode: 'REF-U-AFF',
    sponsorChainSnapshot: ['u-l1', 'u-l2', 'u-l3'],
    shippingAddress: {
      fullName: 'Driss Buyer',
      phone: '+212611111111',
      city: 'Casablanca',
      country: 'Morocco',
      line1: '10 Boulevard Zerktouni',
      postalCode: '20000',
    },
    items: [
      {
        productId: 'prod-1',
        title: 'Fez Brass Lamp',
        sku: 'FEZ-01',
        quantity: 6,
        unitPrice: 300,
        total: 1800,
      },
    ],
    notes: [],
    cashbackAmount: 30, // 5 MAD x 6 items
    cashbackStatus: 'credited',
    cashbackType: 'fixed',
    cashbackRateOrAmount: 5,
    customerOrderSequence: 2,
    createdAt: '2026-12-01T10:00:00Z',
  };

  const commissions: CommissionRecord[] = [
    {
      id: 'c-aff',
      orderId: 'ord-test-1',
      orderNumber: 'DA-2026-9001',
      beneficiaryId: 'u-aff',
      beneficiaryName: 'Nadia Affiliate',
      source: 'affiliate',
      level: null,
      type: 'percentage',
      rateOrAmount: 8,
      baseAmount: 1800,
      amount: 144,
      status: 'approved',
      policyApplied: 'stack',
      createdAt: '2026-12-01T10:00:00Z',
    },
    {
      id: 'c-l1',
      orderId: 'ord-test-1',
      orderNumber: 'DA-2026-9001',
      beneficiaryId: 'u-l1',
      beneficiaryName: 'Chaima L1',
      source: 'mlm',
      level: 1,
      type: 'percentage',
      rateOrAmount: 3,
      baseAmount: 1800,
      amount: 54,
      status: 'approved',
      policyApplied: 'stack',
      createdAt: '2026-12-01T10:00:00Z',
    },
    {
      id: 'c-l2',
      orderId: 'ord-test-1',
      orderNumber: 'DA-2026-9001',
      beneficiaryId: 'u-l2',
      beneficiaryName: 'Bilal L2',
      source: 'mlm',
      level: 2,
      type: 'percentage',
      rateOrAmount: 2,
      baseAmount: 1800,
      amount: 36,
      status: 'approved',
      policyApplied: 'stack',
      createdAt: '2026-12-01T10:00:00Z',
    },
    {
      id: 'c-l3',
      orderId: 'ord-test-1',
      orderNumber: 'DA-2026-9001',
      beneficiaryId: 'u-l3',
      beneficiaryName: 'Amina L3',
      source: 'mlm',
      level: 3,
      type: 'percentage',
      rateOrAmount: 1,
      baseAmount: 1800,
      amount: 18,
      status: 'approved',
      policyApplied: 'stack',
      createdAt: '2026-12-01T10:00:00Z',
    },
  ];

  const view = buildAdminOrderDetailView({
    order,
    users,
    products: [productA],
    commissions,
    settings: {
      freeShippingByQtyEnabled: true,
      freeShippingMinQty: 5,
      freeShippingThreshold: 0,
    },
  });

  assert.equal(view.customer?.id, 'u-buyer');
  assert.equal(view.affiliateUser?.id, 'u-aff');
  assert.equal(view.affiliateCommission?.amount, 144);
  assert.equal(view.uplineChain.length, 3);
  assert.equal(view.uplineChain[0].level, 1);
  assert.equal(view.uplineChain[0].user?.name, 'Chaima L1');
  assert.equal(view.uplineChain[0].commission?.amount, 54);
  assert.equal(view.uplineChain[2].level, 3);
  assert.equal(view.uplineChain[2].user?.name, 'Amina L3');
  assert.equal(view.items.length, 1);
  assert.equal(view.items[0].imageSrc, '/images/lamp.jpg');
  assert.equal(view.items[0].slug, 'fez-brass-lamp');
  assert.equal(view.items[0].cashbackShare, 30);
  assert.equal(view.totalUnits, 6);
  assert.equal(view.totalAffiliateCommission, 144);
  assert.equal(view.totalMlmCommission, 108);
  assert.equal(view.totalCashback, 30);
  assert.equal(view.totalRewardsCost, 282);
  assert.equal(view.netAfterRewards, 1518);
  assert.equal(view.freeShippingLabel, 'Free (Over 5 items)');
});

test('buildAdminOrderDetailView aggregates multiple category-scoped commissions on the same upline tier', () => {
  const users = [makeUser('u-l1', 'Chaima L1', null), makeUser('u-buyer', 'Driss Buyer', 'u-l1')];
  const order: Order = {
    id: 'ord-mixed-detail',
    number: 'DA-2026-9099',
    userId: 'u-buyer',
    customerName: 'Driss Buyer',
    customerEmail: 'u-buyer@example.com',
    customerPhone: '+212611111111',
    status: 'processing',
    subtotal: 1100,
    discount: 0,
    shipping: 45,
    tax: 0,
    total: 1145,
    currency: 'MAD',
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    affiliateId: null,
    sponsorChainSnapshot: ['u-l1'],
    shippingAddress: {
      fullName: 'Driss Buyer',
      phone: '+212611111111',
      city: 'Casablanca',
      country: 'Morocco',
      line1: '10 Boulevard Zerktouni',
      postalCode: '20000',
    },
    items: [
      { productId: 'prod-1', title: 'Fez Brass Lamp', sku: 'FEZ-01', quantity: 1, unitPrice: 1100, total: 1100 },
    ],
    notes: [],
    createdAt: '2026-12-02T10:00:00Z',
  };

  const commissions: CommissionRecord[] = [
    {
      id: 'c-nat-l1',
      orderId: 'ord-mixed-detail',
      orderNumber: 'DA-2026-9099',
      beneficiaryId: 'u-l1',
      beneficiaryName: 'Chaima L1',
      source: 'mlm',
      level: 1,
      type: 'percentage',
      rateOrAmount: 10,
      baseAmount: 500,
      amount: 50,
      status: 'pending',
      policyApplied: 'stack',
      categoryId: 'cat-natural',
      categoryName: 'Natural Products',
      createdAt: '2026-12-02T10:00:00Z',
    },
    {
      id: 'c-tech-l1',
      orderId: 'ord-mixed-detail',
      orderNumber: 'DA-2026-9099',
      beneficiaryId: 'u-l1',
      beneficiaryName: 'Chaima L1',
      source: 'mlm',
      level: 1,
      type: 'fixed',
      rateOrAmount: 15,
      baseAmount: 600,
      amount: 30,
      status: 'pending',
      policyApplied: 'stack',
      categoryId: 'cat-electronics',
      categoryName: 'Electronics',
      createdAt: '2026-12-02T10:00:00Z',
    },
  ];

  const view = buildAdminOrderDetailView({
    order,
    users,
    products: [productA],
    commissions,
    settings: {
      freeShippingByQtyEnabled: true,
      freeShippingMinQty: 5,
      freeShippingThreshold: 0,
    },
  });

  assert.equal(view.uplineChain.length, 1);
  assert.equal(view.uplineChain[0].commissions.length, 2);
  assert.equal(view.uplineChain[0].totalAmount, 80);
  assert.equal(view.totalMlmCommission, 80);
});

test('canCustomerViewOrder enforces customer ownership by userId or case-insensitive email', () => {
  const user = { id: 'u-nadia', email: 'Nadia@DarAtlas.ma' };
  assert.equal(
    canCustomerViewOrder({ userId: 'u-nadia', customerEmail: 'other@example.com' }, user),
    true
  );
  assert.equal(
    canCustomerViewOrder({ userId: null, customerEmail: 'nadia@daratlas.ma' }, user),
    true
  );
  assert.equal(
    canCustomerViewOrder({ userId: 'u-driss', customerEmail: 'driss@daratlas.ma' }, user),
    false
  );
  assert.equal(
    canCustomerViewOrder({ userId: 'u-nadia', customerEmail: 'nadia@daratlas.ma' }, null),
    false
  );
});

test('getOrderProductPreviews resolves variation image first and falls back to product featuredImage', () => {
  const variableProduct: Product = {
    ...productA,
    id: 'prod-var',
    featuredImage: '/images/default-kaftan.jpg',
    variations: [
      {
        id: 'var-indigo',
        sku: 'KAF-IND',
        attributes: { Color: 'Indigo' },
        regularPrice: 420,
        salePrice: null,
        stockQty: 5,
        enabled: true,
        image: '/images/indigo-kaftan.jpg',
      },
    ],
  };

  const previews = getOrderProductPreviews(
    {
      items: [
        {
          productId: 'prod-var',
          variationId: 'var-indigo',
          variationLabel: 'Color: Indigo',
          title: 'Essaouira Kaftan',
          sku: 'KAF-IND',
          quantity: 2,
          unitPrice: 420,
          total: 840,
        },
        {
          productId: 'prod-1',
          title: 'Fez Brass Lamp',
          sku: 'FEZ-01',
          quantity: 1,
          unitPrice: 300,
          total: 300,
        },
      ],
    },
    [variableProduct, productA]
  );

  assert.equal(previews.length, 2);
  assert.equal(previews[0].imageSrc, '/images/indigo-kaftan.jpg');
  assert.equal(previews[0].quantity, 2);
  assert.equal(previews[1].imageSrc, '/images/lamp.jpg');
  assert.equal(previews[1].slug, 'fez-brass-lamp');
});

