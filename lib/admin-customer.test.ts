import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCustomerDossier,
  canDeleteCustomer,
  deleteCustomerSafely,
  saveCustomerRecord,
  toggleCustomerStatusRecord,
  wouldCreateSponsorCycle,
} from './admin-customer.ts';
import {
  buildSeedCommissions,
  SEED_AFFILIATE_LINKS,
  SEED_MLM_LEVELS,
  SEED_ORDERS,
  SEED_PAYOUT_REQUESTS,
  SEED_SETTINGS,
  SEED_USERS,
  SEED_WALLET_TRANSACTIONS,
} from './seed.ts';

test('canDeleteCustomer protects active signed-in admin and last super_admin', () => {
  const admin = SEED_USERS.find((u) => u.id === 'u-admin')!;
  const driss = SEED_USERS.find((u) => u.id === 'u-driss')!;

  assert.equal(canDeleteCustomer(admin, admin, SEED_USERS).allowed, false);
  assert.equal(canDeleteCustomer(driss, admin, SEED_USERS).allowed, true);
});

test('wouldCreateSponsorCycle detects direct and indirect MLM sponsor loops', () => {
  // Seed hierarchy: u-admin -> u-nadia -> u-salma -> u-meriem -> u-driss
  assert.equal(wouldCreateSponsorCycle('u-nadia', 'u-nadia', SEED_USERS), true);
  assert.equal(wouldCreateSponsorCycle('u-nadia', 'u-driss', SEED_USERS), true);
  assert.equal(wouldCreateSponsorCycle('u-driss', 'u-nadia', SEED_USERS), false);
  assert.equal(wouldCreateSponsorCycle('u-driss', null, SEED_USERS), false);
});

test('saveCustomerRecord creates a new customer and updates an existing customer with wallet credit', () => {
  const admin = SEED_USERS.find((u) => u.id === 'u-admin')!;

  const created = saveCustomerRecord({
    actor: admin,
    users: SEED_USERS,
    nowIso: '2026-12-02T12:00:00.000Z',
    input: {
      name: 'Amine Benjelloun',
      email: 'amine@daratlas.ma',
      phone: '+212 660 11 22 33',
      role: 'customer',
      status: 'active',
      sponsorId: 'u-nadia',
      affiliateStatus: 'approved',
      affiliateCommissionOverride: 12,
      walletAdjustment: 150,
      walletAdjustmentReason: 'VIP welcome bonus',
      primaryAddress: {
        line1: '10 Rue Zerktouni',
        city: 'Casablanca',
        postalCode: '20100',
        country: 'Morocco',
      },
    },
  });

  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.equal(created.isNew, true);
  assert.equal(created.user.walletBalance, 150);
  assert.equal(created.user.addresses.length, 1);
  assert.equal(created.walletTransaction?.amount, 150);

  // Duplicate email is rejected
  const dup = saveCustomerRecord({
    actor: admin,
    users: created.users,
    input: {
      name: 'Duplicate',
      email: 'amine@daratlas.ma',
      phone: '+212 600',
      role: 'customer',
      status: 'active',
      sponsorId: null,
      affiliateStatus: 'none',
    },
  });
  assert.equal(dup.ok, false);

  // Editing existing customer applies wallet adjustment and updates fields
  const edited = saveCustomerRecord({
    actor: admin,
    users: created.users,
    nowIso: '2026-12-02T12:10:00.000Z',
    input: {
      id: created.user.id,
      name: 'Amine Benjelloun-Updated',
      email: 'amine@daratlas.ma',
      phone: '+212 660 99 88 77',
      role: 'manager',
      status: 'active',
      sponsorId: 'u-youssef',
      affiliateStatus: 'approved',
      walletAdjustment: -50,
      walletAdjustmentReason: 'Manual correction',
    },
  });
  assert.equal(edited.ok, true);
  if (!edited.ok) return;
  assert.equal(edited.user.name, 'Amine Benjelloun-Updated');
  assert.equal(edited.user.role, 'manager');
  assert.equal(edited.user.walletBalance, 100);
  assert.equal(edited.walletTransaction?.type, 'debit');
});

test('toggleCustomerStatusRecord suspends and reactivates customer while blocking self-suspend', () => {
  const admin = SEED_USERS.find((u) => u.id === 'u-admin')!;

  const selfBlock = toggleCustomerStatusRecord({
    targetId: 'u-admin',
    actor: admin,
    users: SEED_USERS,
  });
  assert.equal(selfBlock.ok, false);

  const suspended = toggleCustomerStatusRecord({
    targetId: 'u-driss',
    actor: admin,
    users: SEED_USERS,
  });
  assert.equal(suspended.ok, true);
  if (!suspended.ok) return;
  assert.equal(suspended.updatedUser.status, 'suspended');

  const reactivated = toggleCustomerStatusRecord({
    targetId: 'u-driss',
    actor: admin,
    users: suspended.users,
  });
  assert.equal(reactivated.ok, true);
  if (!reactivated.ok) return;
  assert.equal(reactivated.updatedUser.status, 'active');
});

test('deleteCustomerSafely removes customer and re-links direct downline to parent sponsor', () => {
  const admin = SEED_USERS.find((u) => u.id === 'u-admin')!;
  // u-salma's sponsor is u-nadia, and u-salma sponsors u-meriem and u-hamza
  const res = deleteCustomerSafely({
    targetId: 'u-salma',
    actor: admin,
    users: SEED_USERS,
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.relinkedDownlineCount, 2);
  assert.equal(res.users.some((u) => u.id === 'u-salma'), false);
  assert.equal(res.users.find((u) => u.id === 'u-meriem')?.sponsorId, 'u-nadia');
  assert.equal(res.users.find((u) => u.id === 'u-hamza')?.sponsorId, 'u-nadia');
});

test('buildCustomerDossier aggregates orders, affiliate commissions, MLM commissions, upline, and downline', () => {
  const commissions = buildSeedCommissions();
  const dossier = buildCustomerDossier({
    userId: 'u-nadia',
    users: SEED_USERS,
    orders: SEED_ORDERS,
    commissions,
    affiliateLinks: SEED_AFFILIATE_LINKS,
    walletTransactions: SEED_WALLET_TRANSACTIONS,
    payoutRequests: SEED_PAYOUT_REQUESTS,
    mlmLevels: SEED_MLM_LEVELS,
    settings: SEED_SETTINGS,
  });

  assert.ok(dossier);
  assert.equal(dossier.user.id, 'u-nadia');
  assert.equal(dossier.upline.length, 1);
  assert.equal(dossier.upline[0].user.id, 'u-admin');
  assert.equal(dossier.directDownlineCount, 2); // Salma & Omar
  assert.ok(dossier.totalDownlineCount >= 4); // Salma, Omar, Meriem, Hamza, Driss
  assert.ok(dossier.affiliateSummary.totalEarned > 0);
  assert.ok(dossier.mlmSummary.totalEarned > 0);
  assert.equal(
    dossier.combinedCommissionsEarned,
    Math.round((dossier.affiliateSummary.totalEarned + dossier.mlmSummary.totalEarned) * 100) / 100
  );
  assert.ok(dossier.orders.length >= 1);
  assert.ok(dossier.totalSpent > 0);
});
