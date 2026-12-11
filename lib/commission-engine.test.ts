import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMlmTree,
  calculateOrderCommissions,
  calculateOrderTotals,
  calculateProgramPayoutSummary,
  resolveSponsorChain,
  reverseOrderCommissions,
  simulateProductDownlineCommissions,
  summarizeMlmLevels,
} from './commission-engine';
import type { CommissionRecord, MlmLevel, Order, PayoutRequest, Product, StoreSettings, User } from './types';

const baseSettings: StoreSettings = {
  storeName: 'Dar Atlas',
  tagline: 'Architectural Objects & Botanicals',
  supportEmail: 'concierge@daratlas.ma',
  phone: '+212 522 48 91 00',
  address: 'Casablanca, Morocco',
  currency: 'MAD',
  language: 'en',
  vatRate: 0,
  flatShippingFee: 45,
  freeShippingThreshold: 0,
  freeShippingByQtyEnabled: true,
  freeShippingMinQty: 5,
  guestCheckoutEnabled: true,
  maxImageUploadSizeMb: 1,
  affiliateEnabled: true,
  affiliateCookieDays: 30,
  affiliateAttributionModel: 'last_click',
  affiliateBlockSelfReferral: true,
  affiliateDefaultRate: 8,
  affiliateHoldDays: 14,
  affiliateMinPayout: 200,
  affiliateAutoApprove: true,
  mlmEnabled: true,
  mlmMinOrderAmount: 100,
  programPolicy: 'stack',
  cashbackEnabled: true,
  cashbackType: 'fixed',
  cashbackValue: 5,
  smtpHost: 'smtp.daratlas.ma',
  smtpPort: 587,
  smtpFromName: 'Dar Atlas',
  smtpFromEmail: 'orders@daratlas.ma',
  emailOrderConfirmationTemplate: 'Thank you {customer_name} for order {order_number}.',
  emailWireInstructionsTemplate: 'Wire transfer for {order_number}.',
};

const makeUser = (id: string, name: string, sponsorId: string | null, affiliateStatus: User['affiliateStatus'] = 'approved'): User => ({
  id,
  name,
  email: `${id}@example.com`,
  password: 'pass',
  phone: '+212600000000',
  role: 'customer',
  status: 'active',
  referralCode: `REF-${id.toUpperCase()}`,
  sponsorId,
  affiliateStatus,
  walletBalance: 0,
  createdAt: '2026-01-01T00:00:00Z',
  addresses: [],
});

const defaultLevels: MlmLevel[] = [
  { id: 'l1', level: 1, type: 'percentage', value: 3, active: true },
  { id: 'l2', level: 2, type: 'percentage', value: 2, active: true },
  { id: 'l3', level: 3, type: 'percentage', value: 1, active: true },
];

const sampleProduct: Product = {
  id: 'p1',
  title: 'Atlas Brass Lantern',
  slug: 'atlas-brass-lantern',
  shortDescription: 'Hand-pierced brass lantern',
  longDescription: 'Full details',
  sku: 'DA-001',
  regularPrice: 1000,
  salePrice: null,
  stockQty: 10,
  lowStockThreshold: 3,
  featuredImage: '/images/test.jpg',
  galleryImages: [],
  categoryIds: ['c1'],
  tags: [],
  weightKg: 2,
  dimensions: '20x20x40',
  status: 'published',
  createdAt: '2026-01-01T00:00:00Z',
};

test('PRD MLM Example: Customer D buys 1,000 MAD -> C gets 30, B gets 20, A gets 10', () => {
  const users = [
    makeUser('A', 'Amina (L3)', null),
    makeUser('B', 'Bilal (L2)', 'A'),
    makeUser('C', 'Chaima (L1)', 'B'),
    makeUser('D', 'Driss (Buyer)', 'C'),
  ];

  const commissions = calculateOrderCommissions({
    order: {
      id: 'ord-1',
      number: 'DA-1001',
      userId: 'D',
      subtotal: 1000,
      discount: 0,
      affiliateId: null,
      items: [{ productId: 'p1', title: 'Atlas Brass Lantern', sku: 'DA-001', quantity: 1, unitPrice: 1000, total: 1000 }],
    },
    users,
    products: [sampleProduct],
    mlmLevels: defaultLevels,
    settings: baseSettings,
  });

  assert.equal(commissions.length, 3);
  assert.equal(commissions[0].beneficiaryId, 'C');
  assert.equal(commissions[0].level, 1);
  assert.equal(commissions[0].amount, 30);

  assert.equal(commissions[1].beneficiaryId, 'B');
  assert.equal(commissions[1].level, 2);
  assert.equal(commissions[1].amount, 20);

  assert.equal(commissions[2].beneficiaryId, 'A');
  assert.equal(commissions[2].level, 3);
  assert.equal(commissions[2].amount, 10);
});

test('Affiliate + MLM stacking vs Affiliate Priority vs MLM Only policies', () => {
  const users = [
    makeUser('A', 'Amina', null),
    makeUser('B', 'Bilal', 'A'),
    makeUser('AFF', 'External Affiliate', null, 'approved'),
  ];

  const order = {
    id: 'ord-2',
    number: 'DA-1002',
    userId: 'B',
    subtotal: 1000,
    discount: 0,
    affiliateId: 'AFF',
    items: [{ productId: 'p1', title: 'Atlas Brass Lantern', sku: 'DA-001', quantity: 1, unitPrice: 1000, total: 1000 }],
  };

  // Stack: both Affiliate (8% = 80) and MLM L1 (3% = 30) pay
  const stacked = calculateOrderCommissions({
    order,
    users,
    products: [sampleProduct],
    mlmLevels: defaultLevels,
    settings: { ...baseSettings, programPolicy: 'stack' },
  });
  assert.equal(stacked.length, 2);
  assert.equal(stacked.find((c) => c.source === 'affiliate')?.amount, 80);
  assert.equal(stacked.find((c) => c.source === 'mlm')?.amount, 30);

  // Affiliate priority: only Affiliate pays
  const affPriority = calculateOrderCommissions({
    order,
    users,
    products: [sampleProduct],
    mlmLevels: defaultLevels,
    settings: { ...baseSettings, programPolicy: 'affiliate_priority' },
  });
  assert.equal(affPriority.length, 1);
  assert.equal(affPriority[0].source, 'affiliate');

  // MLM only: only MLM pays
  const mlmOnly = calculateOrderCommissions({
    order,
    users,
    products: [sampleProduct],
    mlmLevels: defaultLevels,
    settings: { ...baseSettings, programPolicy: 'mlm_only' },
  });
  assert.equal(mlmOnly.length, 1);
  assert.equal(mlmOnly[0].source, 'mlm');
});

test('Self-referral block prevents affiliate earning on own purchase', () => {
  const users = [makeUser('AFF', 'Self Buyer', null, 'approved')];
  const order = {
    id: 'ord-3',
    number: 'DA-1003',
    userId: 'AFF',
    subtotal: 500,
    discount: 0,
    affiliateId: 'AFF',
    items: [{ productId: 'p1', title: 'Item', sku: 'DA-001', quantity: 1, unitPrice: 500, total: 500 }],
  };

  const blocked = calculateOrderCommissions({
    order,
    users,
    products: [sampleProduct],
    mlmLevels: defaultLevels,
    settings: { ...baseSettings, affiliateBlockSelfReferral: true },
  });
  assert.equal(blocked.length, 0);

  const allowed = calculateOrderCommissions({
    order,
    users,
    products: [sampleProduct],
    mlmLevels: defaultLevels,
    settings: { ...baseSettings, affiliateBlockSelfReferral: false },
  });
  assert.equal(allowed.length, 1);
  assert.equal(allowed[0].amount, 40);
});

test('Cycle detection prevents infinite loops in sponsor chain', () => {
  const cyclicUsers = [
    makeUser('U1', 'One', 'U2'),
    makeUser('U2', 'Two', 'U1'),
  ];
  const chain = resolveSponsorChain('U1', cyclicUsers, 5);
  assert.deepEqual(chain, ['U2']);
});

test('Refund reverses existing order commissions', () => {
  const users = [makeUser('A', 'Amina', null), makeUser('B', 'Bilal', 'A')];
  const generated = calculateOrderCommissions({
    order: {
      id: 'ord-4',
      number: 'DA-1004',
      userId: 'B',
      subtotal: 1000,
      discount: 0,
      affiliateId: null,
      items: [{ productId: 'p1', title: 'Item', sku: 'DA-001', quantity: 1, unitPrice: 1000, total: 1000 }],
    },
    users,
    products: [sampleProduct],
    mlmLevels: defaultLevels,
    settings: baseSettings,
  });

  const reversed = reverseOrderCommissions(generated, 'ord-4');
  assert.equal(reversed[0].status, 'reversed');
});

test('Order totals calculation handles coupons, free shipping threshold, and VAT', () => {
  const underThreshold = calculateOrderTotals({
    items: [{ unitPrice: 500, quantity: 1 }],
    coupon: { code: 'WELCOME10', type: 'percentage', value: 10, minOrderAmount: 200, active: true, expiresAt: '2027-01-01' },
    flatShippingFee: 45,
    freeShippingThreshold: 800,
    vatRate: 20,
    paymentFee: 15,
  });

  assert.equal(underThreshold.subtotal, 500);
  assert.equal(underThreshold.discount, 50);
  assert.equal(underThreshold.shipping, 45);
  assert.equal(underThreshold.tax, 90); // 20% of 450
  assert.equal(underThreshold.total, 600); // 450 + 45 + 90 + 15

  const freeShip = calculateOrderTotals({
    items: [{ unitPrice: 900, quantity: 1 }],
    flatShippingFee: 45,
    freeShippingThreshold: 800,
    vatRate: 20,
  });
  assert.equal(freeShip.shipping, 0);
  assert.equal(freeShip.freeShippingReason, 'amount');
  assert.equal(freeShip.total, 1080);
});

test('Order totals default to 0 VAT and support flexible shipping fee + free shipping over N items', () => {
  // 5 items is NOT over 5 -> charges flexible shipping fee (60 MAD), 0 VAT
  const exactFive = calculateOrderTotals({
    items: [
      { unitPrice: 100, quantity: 3 },
      { unitPrice: 200, quantity: 2 },
    ],
    flatShippingFee: 60,
    freeShippingThreshold: 0,
    freeShippingByQtyEnabled: true,
    freeShippingMinQty: 5,
    vatRate: 0,
  });
  assert.equal(exactFive.totalQuantity, 5);
  assert.equal(exactFive.tax, 0);
  assert.equal(exactFive.shipping, 60);
  assert.equal(exactFive.freeShippingReason, null);
  assert.equal(exactFive.total, 760);

  // 6 items IS over 5 -> free shipping by quantity, 0 VAT
  const overFive = calculateOrderTotals({
    items: [
      { unitPrice: 100, quantity: 4 },
      { unitPrice: 200, quantity: 2 },
    ],
    flatShippingFee: 60,
    freeShippingThreshold: 0,
    freeShippingByQtyEnabled: true,
    freeShippingMinQty: 5,
    vatRate: 0,
  });
  assert.equal(overFive.totalQuantity, 6);
  assert.equal(overFive.tax, 0);
  assert.equal(overFive.shipping, 0);
  assert.equal(overFive.freeShippingReason, 'quantity');
  assert.equal(overFive.total, 800);

  // Flexible custom threshold: over 3 items -> 4 items is free
  const overThree = calculateOrderTotals({
    items: [{ unitPrice: 120, quantity: 4 }],
    flatShippingFee: 35,
    freeShippingThreshold: 0,
    freeShippingByQtyEnabled: true,
    freeShippingMinQty: 3,
  });
  assert.equal(overThree.tax, 0);
  assert.equal(overThree.shipping, 0);
  assert.equal(overThree.freeShippingReason, 'quantity');
  assert.equal(overThree.total, 480);

  // Manual shippingOverride takes precedence over flat/free rules
  const overridden = calculateOrderTotals({
    items: [{ unitPrice: 120, quantity: 8 }],
    flatShippingFee: 35,
    freeShippingThreshold: 0,
    freeShippingByQtyEnabled: true,
    freeShippingMinQty: 5,
    shippingOverride: 25,
  });
  assert.equal(overridden.shipping, 25);
  assert.equal(overridden.total, 985);
});

test('MLM tree builder computes multi-level sales and summaries', () => {
  const users = [
    makeUser('A', 'Amina', null),
    makeUser('B', 'Bilal', 'A'),
    makeUser('C', 'Chaima', 'B'),
  ];
  const orders: Order[] = [
    {
      id: 'o1',
      number: 'DA-1',
      userId: 'C',
      customerName: 'Chaima',
      customerEmail: 'c@example.com',
      customerPhone: '0600',
      status: 'completed',
      subtotal: 1000,
      discount: 0,
      shipping: 0,
      tax: 200,
      total: 1200,
      currency: 'MAD',
      paymentMethod: 'cod',
      paymentStatus: 'paid',
      affiliateId: null,
      sponsorChainSnapshot: ['B', 'A'],
      shippingAddress: { fullName: 'Chaima', phone: '0600', city: 'Casablanca', country: 'Morocco', line1: 'Rue 1', postalCode: '20000' },
      items: [],
      notes: [],
      createdAt: '2026-11-01T10:00:00Z',
    },
  ];
  const tree = buildMlmTree({ rootUserId: 'A', users, orders, commissions: [], maxDepth: 4 });
  assert.ok(tree);
  assert.equal(tree.totalDownlineCount, 2);
  assert.equal(tree.teamSales, 1200);

  const summary = summarizeMlmLevels(tree);
  assert.equal(summary.length, 2);
  assert.equal(summary[1].level, 2);
  assert.equal(summary[1].salesVolume, 1200);
});

test('Program payout summary isolates Affiliate payouts from MLM commission payouts', () => {
  const commissions: CommissionRecord[] = [
    {
      id: 'c1',
      orderId: 'o1',
      orderNumber: 'DA-1',
      beneficiaryId: 'A',
      beneficiaryName: 'Amina',
      source: 'affiliate',
      level: null,
      type: 'percentage',
      rateOrAmount: 10,
      baseAmount: 1000,
      amount: 100,
      status: 'approved',
      policyApplied: 'stack',
      createdAt: '2026-11-01T00:00:00Z',
    },
    {
      id: 'c2',
      orderId: 'o2',
      orderNumber: 'DA-2',
      beneficiaryId: 'A',
      beneficiaryName: 'Amina',
      source: 'mlm',
      level: 1,
      type: 'percentage',
      rateOrAmount: 3,
      baseAmount: 2000,
      amount: 60,
      status: 'approved',
      policyApplied: 'stack',
      createdAt: '2026-11-02T00:00:00Z',
    },
    {
      id: 'c3',
      orderId: 'o3',
      orderNumber: 'DA-3',
      beneficiaryId: 'A',
      beneficiaryName: 'Amina',
      source: 'mlm',
      level: 2,
      type: 'percentage',
      rateOrAmount: 2,
      baseAmount: 1000,
      amount: 20,
      status: 'pending',
      policyApplied: 'stack',
      createdAt: '2026-11-03T00:00:00Z',
    },
  ];

  const payouts: PayoutRequest[] = [
    {
      id: 'p1',
      userId: 'A',
      userName: 'Amina',
      source: 'affiliate',
      amount: 80,
      method: 'bank_transfer',
      accountDetails: 'RIB 1',
      status: 'paid',
      createdAt: '2026-11-05T00:00:00Z',
    },
    {
      id: 'p2',
      userId: 'A',
      userName: 'Amina',
      source: 'mlm',
      amount: 50,
      method: 'paypal',
      accountDetails: 'a@example.com',
      status: 'requested',
      createdAt: '2026-11-06T00:00:00Z',
    },
  ];

  const affSummary = calculateProgramPayoutSummary({
    source: 'affiliate',
    commissions,
    payoutRequests: payouts,
    userId: 'A',
  });
  assert.equal(affSummary.approvedEarnings, 100);
  assert.equal(affSummary.paidPayouts, 80);
  assert.equal(affSummary.outstandingLiability, 0);

  const mlmSummary = calculateProgramPayoutSummary({
    source: 'mlm',
    commissions,
    payoutRequests: payouts,
    userId: 'A',
  });
  assert.equal(mlmSummary.approvedEarnings, 60);
  assert.equal(mlmSummary.pendingHold, 20);
  assert.equal(mlmSummary.requestedPayouts, 50);
  assert.equal(mlmSummary.outstandingLiability, 50);
});

test('Product-level fixed amount affiliate commission override calculates per-unit fixed reward', () => {
  const affiliate = makeUser('AFF', 'Nadia', null, 'approved');
  const buyer = makeUser('BUYER', 'Omar', null, 'none');

  const fixedProduct: Product = {
    ...sampleProduct,
    id: 'p-fixed',
    affiliateCommissionType: 'fixed',
    affiliateCommissionOverride: 75,
  };

  const order: Order = {
    id: 'ord-fixed',
    number: 'DA-FIXED-1',
    userId: 'BUYER',
    customerName: 'Omar',
    customerEmail: 'omar@example.com',
    customerPhone: '+212600',
    status: 'processing',
    subtotal: 2000,
    discount: 0,
    shipping: 0,
    tax: 400,
    total: 2400,
    currency: 'MAD',
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    affiliateId: 'AFF',
    sponsorChainSnapshot: [],
    shippingAddress: {
      fullName: 'Omar',
      phone: '+212600',
      city: 'Casablanca',
      country: 'Morocco',
      line1: '10 Rue Atlas',
      postalCode: '20000',
    },
    items: [
      {
        productId: 'p-fixed',
        title: fixedProduct.title,
        sku: fixedProduct.sku,
        quantity: 2,
        unitPrice: 1000,
        total: 2000,
      },
    ],
    notes: [],
    createdAt: '2026-12-01T10:00:00Z',
  };

  const commissions = calculateOrderCommissions({
    order,
    users: [affiliate, buyer],
    products: [fixedProduct],
    mlmLevels: defaultLevels,
    settings: { ...baseSettings, programPolicy: 'affiliate_only' },
  });

  assert.equal(commissions.length, 1);
  assert.equal(commissions[0].source, 'affiliate');
  assert.equal(commissions[0].type, 'fixed');
  assert.equal(commissions[0].rateOrAmount, 75);
  assert.equal(commissions[0].amount, 150);
});

test('Downline product purchase commissions scale per product unit for fixed tiers and respect product exclusion', () => {
  const users = [
    makeUser('A', 'Amina', null),
    makeUser('B', 'Bilal', 'A'),
    makeUser('C', 'Chaima', 'B'),
  ];
  const excludedProduct: Product = { ...sampleProduct, id: 'p-excl', mlmExcluded: true };
  const fixedLevels: MlmLevel[] = [
    { id: 'f1', level: 1, type: 'fixed', value: 25, active: true },
    { id: 'f2', level: 2, type: 'percentage', value: 2, active: true },
  ];

  // C buys 2 units of sampleProduct (2,000 MAD) + 1 excluded product (1,000 MAD)
  const commissions = calculateOrderCommissions({
    order: {
      id: 'ord-prod-1',
      number: 'DA-PROD-1',
      userId: 'C',
      subtotal: 3000,
      discount: 0,
      affiliateId: null,
      items: [
        { productId: 'p1', title: sampleProduct.title, sku: 'DA-001', quantity: 2, unitPrice: 1000, total: 2000 },
        { productId: 'p-excl', title: 'Excluded', sku: 'DA-EX', quantity: 1, unitPrice: 1000, total: 1000 },
      ],
    },
    users,
    products: [sampleProduct, excludedProduct],
    mlmLevels: fixedLevels,
    settings: baseSettings,
  });

  assert.equal(commissions.length, 2);
  // Tier 1 (Bilal): fixed 25 MAD x 2 eligible units = 50 MAD
  assert.equal(commissions[0].beneficiaryId, 'B');
  assert.equal(commissions[0].amount, 50);
  // Tier 2 (Amina): 2% of 2,000 MAD eligible products = 40 MAD
  assert.equal(commissions[1].beneficiaryId, 'A');
  assert.equal(commissions[1].amount, 40);

  // Simulator preview for 2 units purchased by C
  const sim = simulateProductDownlineCommissions({
    product: sampleProduct,
    quantity: 2,
    buyerId: 'C',
    users,
    levels: fixedLevels,
    minOrderAmount: 100,
  });
  assert.equal(sim.purchaseSubtotal, 2000);
  assert.equal(sim.excluded, false);
  assert.equal(sim.tiers[0].beneficiaryName, 'Bilal');
  assert.equal(sim.tiers[0].payout, 50);
  assert.equal(sim.tiers[1].beneficiaryName, 'Amina');
  assert.equal(sim.tiers[1].payout, 40);
  assert.equal(sim.totalPool, 90);

  // Simulator with excluded product returns 0 pool
  const simExcluded = simulateProductDownlineCommissions({
    product: excludedProduct,
    quantity: 1,
    buyerId: 'C',
    users,
    levels: defaultLevels,
    minOrderAmount: 100,
  });
  assert.equal(simExcluded.excluded, true);
  assert.equal(simExcluded.totalPool, 0);
});


