import test from 'node:test';
import assert from 'node:assert/strict';
import { queryAccountPayouts } from './account-table-query';
import type { PayoutRequest } from './types';
import {
  calculateWalletCheckoutApplication,
  computeSequentialOrderWalletBalances,
  formatPaymentMethodLabel,
  formatPayoutSourceLabel,
} from './wallet-payment';

test('full wallet payment covers 100% of base order total with zero gateway fee', () => {
  const result = calculateWalletCheckoutApplication({
    baseOrderTotal: 450,
    gatewayFee: 15,
    paymentMethod: 'wallet',
    useWalletBalance: false,
    walletBalance: 864.5,
    hasAccount: true,
  });

  assert.equal(result.ok, true);
  assert.equal(result.effectivePaymentMethod, 'wallet');
  assert.equal(result.effectivePaymentFee, 0);
  assert.equal(result.orderTotal, 450);
  assert.equal(result.walletApplied, 450);
  assert.equal(result.amountDue, 0);
  assert.equal(result.remainingWalletBalance, 414.5);
  assert.equal(result.isFullWalletPayment, true);
  assert.equal(result.canPayFullyWithWallet, true);
});

test('selecting wallet directly with insufficient balance returns a clear validation error', () => {
  const result = calculateWalletCheckoutApplication({
    baseOrderTotal: 1200,
    gatewayFee: 0,
    paymentMethod: 'wallet',
    useWalletBalance: false,
    walletBalance: 350,
    hasAccount: true,
  });

  assert.equal(result.ok, false);
  assert.match(result.error ?? '', /Insufficient wallet balance/i);
  assert.match(result.error ?? '', /850\.00 MAD/);
  assert.equal(result.walletApplied, 0);
  assert.equal(result.canPayFullyWithWallet, false);
});

test('toggling wallet credit with partial balance reduces remaining due on chosen gateway', () => {
  const result = calculateWalletCheckoutApplication({
    baseOrderTotal: 1000,
    gatewayFee: 15,
    paymentMethod: 'cod',
    useWalletBalance: true,
    walletBalance: 320.5,
    hasAccount: true,
  });

  assert.equal(result.ok, true);
  assert.equal(result.effectivePaymentMethod, 'cod');
  assert.equal(result.effectivePaymentFee, 15);
  assert.equal(result.orderTotal, 1015);
  assert.equal(result.walletApplied, 320.5);
  assert.equal(result.amountDue, 694.5);
  assert.equal(result.remainingWalletBalance, 0);
  assert.equal(result.isFullWalletPayment, false);
  assert.equal(result.canPayFullyWithWallet, false);
});

test('toggling wallet credit when balance covers full base total upgrades to full wallet payment without gateway fee', () => {
  const result = calculateWalletCheckoutApplication({
    baseOrderTotal: 500,
    gatewayFee: 15,
    paymentMethod: 'cod',
    useWalletBalance: true,
    walletBalance: 600,
    hasAccount: true,
  });

  assert.equal(result.ok, true);
  assert.equal(result.effectivePaymentMethod, 'wallet');
  assert.equal(result.effectivePaymentFee, 0);
  assert.equal(result.orderTotal, 500);
  assert.equal(result.walletApplied, 500);
  assert.equal(result.amountDue, 0);
  assert.equal(result.remainingWalletBalance, 100);
  assert.equal(result.isFullWalletPayment, true);
});

test('guest customers cannot apply wallet balance', () => {
  const direct = calculateWalletCheckoutApplication({
    baseOrderTotal: 300,
    gatewayFee: 0,
    paymentMethod: 'wallet',
    useWalletBalance: false,
    walletBalance: 500,
    hasAccount: false,
  });
  assert.equal(direct.ok, false);
  assert.match(direct.error ?? '', /sign in/i);

  const toggled = calculateWalletCheckoutApplication({
    baseOrderTotal: 300,
    gatewayFee: 15,
    paymentMethod: 'cod',
    useWalletBalance: true,
    walletBalance: 500,
    hasAccount: false,
  });
  assert.equal(toggled.ok, true);
  assert.equal(toggled.walletApplied, 0);
  assert.equal(toggled.amountDue, 315);
});

test('sequential wallet debit + cashback credit computes exact running balances', () => {
  const balances = computeSequentialOrderWalletBalances({
    startingBalance: 864.5,
    walletDebit: 340,
    cashbackCredit: 25,
  });

  assert.equal(balances.balanceAfterDebit, 524.5);
  assert.equal(balances.finalBalance, 549.5);
});

test('label formatters and payout query handle cashback source and wallet payment method', () => {
  assert.equal(formatPaymentMethodLabel('wallet'), 'Wallet Balance');
  assert.equal(formatPaymentMethodLabel('youcan_pay'), 'YouCan Pay');
  assert.equal(formatPayoutSourceLabel('cashback'), 'Cashback');
  assert.equal(formatPayoutSourceLabel('cashback', 'full'), 'Cashback Payout');
  assert.equal(formatPayoutSourceLabel('mlm'), 'Referral Tier');
  assert.equal(formatPayoutSourceLabel('affiliate'), 'Affiliate');

  const payouts: PayoutRequest[] = [
    {
      id: 'p1',
      userId: 'u-nadia',
      userName: 'Nadia Benali',
      source: 'affiliate',
      amount: 200,
      method: 'paypal',
      accountDetails: 'nadia@example.com',
      status: 'paid',
      createdAt: '2026-12-01T10:00:00Z',
    },
    {
      id: 'p2',
      userId: 'u-nadia',
      userName: 'Nadia Benali',
      source: 'cashback',
      amount: 250,
      method: 'paypal',
      accountDetails: 'nadia@example.com',
      status: 'pending',
      createdAt: '2026-12-06T10:00:00Z',
    },
  ];

  const cashbackOnly = queryAccountPayouts(payouts, { source: 'cashback' });
  assert.equal(cashbackOnly.totalItems, 1);
  assert.equal(cashbackOnly.items[0].id, 'p2');
});
