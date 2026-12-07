import { roundMoney } from './commission-engine';
import type { PaymentMethod, PayoutSource } from './types';

export interface WalletCheckoutInput {
  /** Order total before any payment gateway handling fee (subtotal - discount + shipping + tax). */
  baseOrderTotal: number;
  /** Selected external gateway handling fee (0 for wallet, wire, paypal, youcan_pay; e.g. 15 MAD for COD). */
  gatewayFee: number;
  /** Currently selected payment method in the checkout form. */
  paymentMethod: PaymentMethod;
  /** Whether the customer opted to apply their wallet balance alongside another gateway. */
  useWalletBalance: boolean;
  /** Customer's current withdrawable wallet balance (MAD). */
  walletBalance: number;
  /** Whether a customer account is signed in. */
  hasAccount: boolean;
}

export interface WalletCheckoutResult {
  ok: boolean;
  error?: string;
  /** Effective payment method persisted on the order ('wallet' if 100% covered by wallet). */
  effectivePaymentMethod: PaymentMethod;
  /** Effective gateway fee charged (0 when 100% paid via wallet). */
  effectivePaymentFee: number;
  /** Total order value including effective gateway fee. */
  orderTotal: number;
  /** Amount deducted from the customer's wallet balance. */
  walletApplied: number;
  /** Remaining amount due via the external payment gateway (0 when fully covered by wallet). */
  amountDue: number;
  /** Customer's wallet balance immediately after deducting walletApplied (before any new cashback credit). */
  remainingWalletBalance: number;
  /** True when wallet covers 100% of the order. */
  isFullWalletPayment: boolean;
  /** True when the customer has enough wallet balance to pay the entire order directly. */
  canPayFullyWithWallet: boolean;
}

export function calculateWalletCheckoutApplication(
  input: WalletCheckoutInput
): WalletCheckoutResult {
  const safeBaseTotal = Math.max(0, roundMoney(input.baseOrderTotal));
  const safeGatewayFee = Math.max(0, roundMoney(input.gatewayFee));
  const safeWallet = input.hasAccount ? Math.max(0, roundMoney(input.walletBalance)) : 0;
  const canPayFullyWithWallet = input.hasAccount && safeBaseTotal > 0 && safeWallet >= safeBaseTotal;

  // Case 1: Customer explicitly selected Wallet Balance as the payment method
  if (input.paymentMethod === 'wallet') {
    if (!input.hasAccount) {
      return {
        ok: false,
        error: 'Please sign in to pay with your wallet balance.',
        effectivePaymentMethod: 'wallet',
        effectivePaymentFee: 0,
        orderTotal: safeBaseTotal,
        walletApplied: 0,
        amountDue: safeBaseTotal,
        remainingWalletBalance: 0,
        isFullWalletPayment: false,
        canPayFullyWithWallet: false,
      };
    }

    if (safeWallet < safeBaseTotal) {
      const shortfall = roundMoney(safeBaseTotal - safeWallet);
      return {
        ok: false,
        error: `Insufficient wallet balance (${safeWallet.toFixed(2)} MAD available). Select another payment method and apply your wallet credit to cover the remaining ${shortfall.toFixed(2)} MAD.`,
        effectivePaymentMethod: 'wallet',
        effectivePaymentFee: 0,
        orderTotal: safeBaseTotal,
        walletApplied: 0,
        amountDue: safeBaseTotal,
        remainingWalletBalance: safeWallet,
        isFullWalletPayment: false,
        canPayFullyWithWallet: false,
      };
    }

    return {
      ok: true,
      effectivePaymentMethod: 'wallet',
      effectivePaymentFee: 0,
      orderTotal: safeBaseTotal,
      walletApplied: safeBaseTotal,
      amountDue: 0,
      remainingWalletBalance: roundMoney(safeWallet - safeBaseTotal),
      isFullWalletPayment: true,
      canPayFullyWithWallet: true,
    };
  }

  // Case 2: Customer chose another gateway and toggled "Apply Wallet Balance"
  if (input.useWalletBalance && input.hasAccount && safeWallet > 0 && safeBaseTotal > 0) {
    // If wallet covers 100% of the base order total, upgrade cleanly to full wallet payment (0 gateway fee)
    if (safeWallet >= safeBaseTotal) {
      return {
        ok: true,
        effectivePaymentMethod: 'wallet',
        effectivePaymentFee: 0,
        orderTotal: safeBaseTotal,
        walletApplied: safeBaseTotal,
        amountDue: 0,
        remainingWalletBalance: roundMoney(safeWallet - safeBaseTotal),
        isFullWalletPayment: true,
        canPayFullyWithWallet: true,
      };
    }

    // Partial wallet credit applied against external gateway total
    const totalWithFee = roundMoney(safeBaseTotal + safeGatewayFee);
    const walletApplied = Math.min(safeWallet, totalWithFee);
    const amountDue = roundMoney(Math.max(0, totalWithFee - walletApplied));

    return {
      ok: true,
      effectivePaymentMethod: input.paymentMethod,
      effectivePaymentFee: safeGatewayFee,
      orderTotal: totalWithFee,
      walletApplied,
      amountDue,
      remainingWalletBalance: roundMoney(safeWallet - walletApplied),
      isFullWalletPayment: false,
      canPayFullyWithWallet: false,
    };
  }

  // Case 3: Standard external gateway payment without wallet deduction
  const totalWithFee = roundMoney(safeBaseTotal + safeGatewayFee);
  return {
    ok: true,
    effectivePaymentMethod: input.paymentMethod,
    effectivePaymentFee: safeGatewayFee,
    orderTotal: totalWithFee,
    walletApplied: 0,
    amountDue: totalWithFee,
    remainingWalletBalance: safeWallet,
    isFullWalletPayment: false,
    canPayFullyWithWallet,
  };
}

export interface SequentialWalletOrderResult {
  balanceAfterDebit: number;
  finalBalance: number;
}

/**
 * Computes exact sequential running balances when an order both deducts wallet credit
 * and immediately credits a cashback reward in the same checkout transaction.
 */
export function computeSequentialOrderWalletBalances(params: {
  startingBalance: number;
  walletDebit: number;
  cashbackCredit: number;
}): SequentialWalletOrderResult {
  const safeStart = Math.max(0, roundMoney(params.startingBalance));
  const safeDebit = Math.max(0, roundMoney(params.walletDebit));
  const safeCredit = Math.max(0, roundMoney(params.cashbackCredit));
  const balanceAfterDebit = roundMoney(Math.max(0, safeStart - safeDebit));
  const finalBalance = roundMoney(balanceAfterDebit + safeCredit);
  return {
    balanceAfterDebit,
    finalBalance,
  };
}

export function formatPaymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case 'wallet':
      return 'Wallet Balance';
    case 'youcan_pay':
      return 'YouCan Pay';
    case 'cod':
      return 'Cash on Delivery';
    case 'wire':
      return 'Bank Wire Transfer';
    case 'paypal':
      return 'PayPal';
    default:
      return String(method).replace('_', ' ');
  }
}

export function formatPayoutSourceLabel(source?: PayoutSource, variant: 'short' | 'full' = 'short'): string {
  if (source === 'cashback') {
    return variant === 'full' ? 'Cashback Payout' : 'Cashback';
  }
  if (source === 'mlm') {
    return variant === 'full' ? 'Referral Payout' : 'Referral Tier';
  }
  return variant === 'full' ? 'Affiliate Payout' : 'Affiliate';
}
