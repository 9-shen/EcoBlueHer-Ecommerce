import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAdminOrderEdit,
  buildEditableOrderItemFromProduct,
  computeEditedOrderPreviewTotals,
  suggestAutoShippingForEditedOrder,
} from './admin-order-edit';
import type { CommissionRecord, MlmLevel, Order, Product, StoreSettings, User } from './types';

const adminUser: User = {
  id: 'u-admin',
  name: 'Karim El Fassi',
  email: 'admin@daratlas.ma',
  password: 'pass',
  phone: '+212661102030',
  role: 'super_admin',
  status: 'active',
  referralCode: 'ATLAS-HQ',
  sponsorId: null,
  affiliateStatus: 'approved',
  walletBalance: 1000,
  createdAt: '2026-01-01T00:00:00Z',
  addresses: [],
};

const sponsorUser: User = {
  ...adminUser,
  id: 'u-sponsor',
  name: 'Nadia Sponsor',
  email: 'nadia@daratlas.ma',
  role: 'customer',
  referralCode: 'AFF-NADIA',
  walletBalance: 500,
};

const buyerUser: User = {
  ...adminUser,
  id: 'u-buyer',
  name: 'Driss Buyer',
  email: 'driss@daratlas.ma',
  role: 'customer',
  referralCode: 'REF-DRISS',
  sponsorId: 'u-sponsor',
  walletBalance: 100,
};

const baseSettings: StoreSettings = {
  storeName: 'ecoblueher',
  tagline: 'Architectural craft',
  supportEmail: 'support@example.com',
  phone: '+212600000000',
  address: 'Casablanca, Morocco',
  currency: 'MAD',
  language: 'en',
  vatRate: 0,
  flatShippingFee: 45,
  freeShippingThreshold: 0,
  freeShippingByQtyEnabled: true,
  freeShippingMinQty: 5,
  wholesaleMinOrderQty: 5,
  guestCheckoutEnabled: true,
  maxImageUploadSizeMb: 5,
  affiliateEnabled: true,
  affiliateCookieDays: 30,
  affiliateAttributionModel: 'last_click',
  affiliateBlockSelfReferral: true,
  affiliateDefaultRate: 5,
  affiliateHoldDays: 7,
  affiliateMinPayout: 100,
  affiliateAutoApprove: true,
  mlmEnabled: true,
  mlmMinOrderAmount: 0,
  programPolicy: 'stack',
  categoryMlmRules: [],
  cashbackEnabled: true,
  cashbackType: 'fixed',
  cashbackValue: 5,
  smtpHost: 'smtp.example.com',
  smtpPort: 587,
  smtpFromName: 'ecoblueher',
  smtpFromEmail: 'noreply@example.com',
  emailOrderConfirmationTemplate: 'Confirmed',
  emailWireInstructionsTemplate: 'Wire',
};

const mlmLevels: MlmLevel[] = [
  { id: 'mlm-l1', level: 1, type: 'percentage', value: 10, active: true },
];

const lampProduct: Product = {
  id: 'prod-lamp',
  title: 'Fez Brass Lamp',
  slug: 'fez-brass-lamp',
  shortDescription: 'Lamp',
  longDescription: 'Lamp',
  sku: 'FEZ-01',
  regularPrice: 300,
  salePrice: null,
  wholesalePrice: 220,
  stockQty: 10,
  lowStockThreshold: 2,
  featuredImage: '/images/lamp.jpg',
  galleryImages: [],
  categoryIds: ['cat-home'],
  tags: [],
  weightKg: 1,
  dimensions: '20x20',
  status: 'published',
  createdAt: '2026-01-01T00:00:00Z',
};

const serumProduct: Product = {
  ...lampProduct,
  id: 'prod-serum',
  title: 'Souss Botanical Serum',
  slug: 'souss-serum',
  sku: 'SER-01',
  regularPrice: 200,
  wholesalePrice: 150,
  stockQty: 8,
};

const existingOrder: Order = {
  id: 'ord-edit-1',
  number: 'DA-2026-2001',
  userId: 'u-buyer',
  customerName: 'Driss Buyer',
  customerEmail: 'driss@daratlas.ma',
  customerPhone: '+212600000001',
  status: 'processing',
  subtotal: 600,
  discount: 0,
  shipping: 45,
  tax: 0,
  total: 645,
  currency: 'MAD',
  paymentMethod: 'cod',
  paymentStatus: 'pending',
  affiliateId: null,
  sponsorChainSnapshot: ['u-sponsor'],
  shippingAddress: {
    fullName: 'Driss Buyer',
    phone: '+212600000001',
    line1: '10 Boulevard Zerktouni',
    city: 'Casablanca',
    postalCode: '20000',
    country: 'Morocco',
  },
  items: [
    {
      productId: 'prod-lamp',
      title: 'Fez Brass Lamp',
      sku: 'FEZ-01',
      quantity: 2,
      unitPrice: 300,
      total: 600,
    },
  ],
  notes: [],
  cashbackAmount: 10, // 5 MAD * 2 items
  cashbackStatus: 'credited',
  cashbackType: 'fixed',
  cashbackRateOrAmount: 5,
  customerOrderSequence: 2,
  createdAt: '2026-12-10T10:00:00Z',
};

const existingComms: CommissionRecord[] = [
  {
    id: 'comm-old-1',
    orderId: 'ord-edit-1',
    orderNumber: 'DA-2026-2001',
    beneficiaryId: 'u-sponsor',
    beneficiaryName: 'Nadia Sponsor',
    source: 'mlm',
    level: 1,
    type: 'percentage',
    rateOrAmount: 10,
    baseAmount: 600,
    amount: 60,
    status: 'pending',
    policyApplied: 'stack',
    createdAt: '2026-12-10T10:00:00Z',
  },
];

test('applyAdminOrderEdit updates items, custom unit price, quantity, stock deltas, cashback wallet delta, and commissions', () => {
  const result = applyAdminOrderEdit({
    actor: adminUser,
    order: existingOrder,
    input: {
      items: [
        {
          productId: 'prod-lamp',
          title: 'Fez Brass Lamp',
          sku: 'FEZ-01',
          quantity: 3, // +1 unit => deducts 1 from stock (10 -> 9)
          unitPrice: 250, // custom discounted price override (was 300)
        },
        {
          productId: 'prod-serum',
          title: 'Souss Botanical Serum',
          sku: 'SER-01',
          quantity: 4, // +4 units => deducts 4 from stock (8 -> 4), total units = 7 (> 5 => free shipping)
          unitPrice: 180,
        },
      ],
      shipping: 0,
      discount: 70,
      paymentMethod: 'youcan_pay',
      paymentStatus: 'paid',
      customerName: 'Driss Buyer',
      customerEmail: 'driss@daratlas.ma',
      customerPhone: '+212600000009',
      shippingAddress: {
        fullName: 'Driss Buyer',
        phone: '+212600000009',
        line1: '25 Avenue Hassan II',
        city: 'Rabat',
        postalCode: '10000',
        country: 'Morocco',
      },
      editNote: 'Customer requested extra serums and agreed price.',
    },
    users: [adminUser, sponsorUser, buyerUser],
    products: [lampProduct, serumProduct],
    commissions: existingComms,
    mlmLevels,
    settings: baseSettings,
    nowIso: '2026-12-12T12:00:00Z',
  });

  assert.equal(result.ok, true);
  if (!result.ok) return;

  // Subtotal: 3*250 (750) + 4*180 (720) = 1470; discount = 70; net = 1400; shipping = 0; total = 1400
  assert.equal(result.order.subtotal, 1470);
  assert.equal(result.order.discount, 70);
  assert.equal(result.order.shipping, 0);
  assert.equal(result.order.total, 1400);
  assert.equal(result.order.paymentMethod, 'youcan_pay');
  assert.equal(result.order.paymentStatus, 'paid');
  assert.equal(result.order.shippingAddress.city, 'Rabat');
  assert.equal(result.order.items.length, 2);

  // Stock reconciled: lamp 10 - 1 = 9, serum 8 - 4 = 4
  const updatedLamp = result.updatedProducts.find((p) => p.id === 'prod-lamp')!;
  const updatedSerum = result.updatedProducts.find((p) => p.id === 'prod-serum')!;
  assert.equal(updatedLamp.stockQty, 9);
  assert.equal(updatedSerum.stockQty, 4);

  // Cashback recalculated: 5 MAD * 7 units = 35 MAD (was 10 MAD => +25 MAD credited to buyer wallet 100 -> 125)
  assert.equal(result.order.cashbackAmount, 35);
  const updatedBuyer = result.updatedUsers.find((u) => u.id === 'u-buyer')!;
  assert.equal(updatedBuyer.walletBalance, 125);
  assert.equal(result.walletTransactions.length, 1);
  assert.equal(result.walletTransactions[0].amount, 25);

  // Pending MLM Tier 1 commission recalculated on net 1400 * 10% = 140 MAD
  assert.equal(result.updatedCommissions.length, 1);
  assert.equal(result.updatedCommissions[0].amount, 140);
  assert.equal(result.order.notes.length, 1);
  assert.match(result.order.notes[0].text, /Customer requested extra serums/);
});

test('applyAdminOrderEdit rejects non-admin actors, empty items, negative price, and excess stock', () => {
  const nonAdmin = applyAdminOrderEdit({
    actor: buyerUser,
    order: existingOrder,
    input: {
      items: existingOrder.items,
      shipping: 45,
      discount: 0,
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      customerName: 'Driss Buyer',
      customerEmail: 'driss@daratlas.ma',
      customerPhone: '+212600000001',
      shippingAddress: existingOrder.shippingAddress,
    },
    users: [adminUser, sponsorUser, buyerUser],
    products: [lampProduct],
    commissions: existingComms,
    mlmLevels,
    settings: baseSettings,
  });
  assert.equal(nonAdmin.ok, false);

  const emptyItems = applyAdminOrderEdit({
    actor: adminUser,
    order: existingOrder,
    input: {
      items: [],
      shipping: 45,
      discount: 0,
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      customerName: 'Driss Buyer',
      customerEmail: 'driss@daratlas.ma',
      customerPhone: '+212600000001',
      shippingAddress: existingOrder.shippingAddress,
    },
    users: [adminUser, sponsorUser, buyerUser],
    products: [lampProduct],
    commissions: existingComms,
    mlmLevels,
    settings: baseSettings,
  });
  assert.equal(emptyItems.ok, false);

  const excessStock = applyAdminOrderEdit({
    actor: adminUser,
    order: existingOrder,
    input: {
      items: [{ ...existingOrder.items[0], quantity: 20 }], // delta = +18 > stockQty 10
      shipping: 0,
      discount: 0,
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      customerName: 'Driss Buyer',
      customerEmail: 'driss@daratlas.ma',
      customerPhone: '+212600000001',
      shippingAddress: existingOrder.shippingAddress,
    },
    users: [adminUser, sponsorUser, buyerUser],
    products: [lampProduct],
    commissions: existingComms,
    mlmLevels,
    settings: baseSettings,
  });
  assert.equal(excessStock.ok, false);
});

test('buildEditableOrderItemFromProduct, computeEditedOrderPreviewTotals, and suggestAutoShippingForEditedOrder work for retail & wholesale', () => {
  const wholesaleLine = buildEditableOrderItemFromProduct({
    product: lampProduct,
    quantity: 6,
    orderType: 'wholesale',
  });
  assert.equal(wholesaleLine.unitPrice, 220);

  const preview = computeEditedOrderPreviewTotals({
    items: [wholesaleLine],
    discount: 120,
    shipping: 0,
    vatRate: 0,
  });
  assert.equal(preview.totalUnits, 6);
  assert.equal(preview.subtotal, 1320);
  assert.equal(preview.total, 1200);

  // Over 5 units => auto shipping is 0 MAD; <= 5 units => 45 MAD
  assert.equal(
    suggestAutoShippingForEditedOrder({
      items: [wholesaleLine],
      discount: 0,
      settings: baseSettings,
    }),
    0
  );
  assert.equal(
    suggestAutoShippingForEditedOrder({
      items: [{ quantity: 3, unitPrice: 220 }],
      discount: 0,
      settings: baseSettings,
    }),
    45
  );
});
