import { calculateCashbackPayoutSummary } from './cashback';
import { calculateProgramPayoutSummary, formatMoney, roundMoney } from './commission-engine';
import type {
  CommissionRecord,
  Order,
  PayoutRequest,
  PayoutSource,
  ProgramWalletBalances,
  StoreSettings,
  User,
} from './types';

export interface ProgramBalanceDetail {
  source: PayoutSource;
  label: string;
  shortLabel: string;
  totalEarned: number;
  approvedOrCredited: number;
  pendingHold: number;
  requestedPayouts: number;
  approvedPayouts: number;
  inReviewPayouts: number;
  paidPayouts: number;
  availableToWithdraw: number;
  minPayout: number;
  canWithdraw: boolean;
}

export interface CustomerPayoutBalances {
  affiliate: ProgramBalanceDetail;
  mlm: ProgramBalanceDetail;
  cashback: ProgramBalanceDetail;
  bySource: Record<PayoutSource, ProgramBalanceDetail>;
  storeCredit: number;
  combinedShopWallet: number;
  totalWithdrawableAcrossPrograms: number;
  totalPendingHold: number;
  totalInReviewPayouts: number;
  totalPaidOut: number;
}

export interface WalletSpendBreakdown extends ProgramWalletBalances {
  storeCredit: number;
}

export function getProgramLabel(source: PayoutSource): string {
  switch (source) {
    case 'affiliate':
      return 'Affiliate';
    case 'mlm':
      return 'Referral';
    case 'cashback':
      return 'Cashback';
  }
}

export function getProgramMinPayout(
  source: PayoutSource,
  settings: Pick<StoreSettings, 'affiliateMinPayout'>
): number {
  const baseMin = Math.max(1, roundMoney(Number(settings.affiliateMinPayout) || 200));
  if (source === 'cashback') {
    return roundMoney(Math.min(50, baseMin));
  }
  return baseMin;
}

function clampNonNegative(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  return roundMoney(n);
}

/**
 * Deducts a spending amount across available buckets in waterfall order
 * (Store Credit -> Cashback -> Referral -> Affiliate) so each program's
 * remaining withdrawable balance stays reconciled with total wallet balance.
 */
function waterfallDeduct(
  buckets: WalletSpendBreakdown,
  amountToDeduct: number
): { remaining: WalletSpendBreakdown; deducted: WalletSpendBreakdown } {
  let left = clampNonNegative(amountToDeduct);
  const remaining: WalletSpendBreakdown = {
    storeCredit: clampNonNegative(buckets.storeCredit),
    cashback: clampNonNegative(buckets.cashback),
    mlm: clampNonNegative(buckets.mlm),
    affiliate: clampNonNegative(buckets.affiliate),
  };
  const deducted: WalletSpendBreakdown = {
    storeCredit: 0,
    cashback: 0,
    mlm: 0,
    affiliate: 0,
  };

  const order: (keyof WalletSpendBreakdown)[] = ['storeCredit', 'cashback', 'mlm', 'affiliate'];
  for (const key of order) {
    if (left <= 0) break;
    const take = roundMoney(Math.min(remaining[key], left));
    remaining[key] = roundMoney(remaining[key] - take);
    deducted[key] = take;
    left = roundMoney(left - take);
  }

  return { remaining, deducted };
}

/**
 * Computes independent withdrawable balances for Affiliate, Referral (MLM),
 * and Cashback, plus the combined Shop-with-Wallet balance that pools all earnings.
 */
export function calculateCustomerPayoutBalances(params: {
  user: Pick<User, 'id' | 'email' | 'walletBalance' | 'programBalances'>;
  orders: Order[];
  commissions: CommissionRecord[];
  payoutRequests: PayoutRequest[];
  settings: Pick<StoreSettings, 'affiliateMinPayout'>;
}): CustomerPayoutBalances {
  const { user, orders, commissions, payoutRequests, settings } = params;

  const affiliateSummary = calculateProgramPayoutSummary({
    commissions,
    payoutRequests,
    source: 'affiliate',
    userId: user.id,
  });

  const mlmSummary = calculateProgramPayoutSummary({
    commissions,
    payoutRequests,
    source: 'mlm',
    userId: user.id,
  });

  const cashbackSummary = calculateCashbackPayoutSummary({
    orders,
    payoutRequests,
    userId: user.id,
    userEmail: user.email,
  });

  const walletTotal = clampNonNegative(user.walletBalance);

  let affiliateAvailable: number;
  let mlmAvailable: number;
  let cashbackAvailable: number;

  if (user.programBalances) {
    affiliateAvailable = clampNonNegative(user.programBalances.affiliate);
    mlmAvailable = clampNonNegative(user.programBalances.mlm);
    cashbackAvailable = clampNonNegative(user.programBalances.cashback);

    const rawSum = roundMoney(affiliateAvailable + mlmAvailable + cashbackAvailable);
    if (rawSum > walletTotal) {
      const excess = roundMoney(rawSum - walletTotal);
      const { remaining } = waterfallDeduct(
        {
          storeCredit: 0,
          cashback: cashbackAvailable,
          mlm: mlmAvailable,
          affiliate: affiliateAvailable,
        },
        excess
      );
      affiliateAvailable = remaining.affiliate;
      mlmAvailable = remaining.mlm;
      cashbackAvailable = remaining.cashback;
    }
  } else {
    // Derive independent per-program available balances directly from ledger records
    const affLedger = clampNonNegative(
      affiliateSummary.approvedEarnings -
        (affiliateSummary.outstandingLiability + affiliateSummary.paidPayouts)
    );
    const mlmLedger = clampNonNegative(
      mlmSummary.approvedEarnings - (mlmSummary.outstandingLiability + mlmSummary.paidPayouts)
    );
    const cbLedger = clampNonNegative(
      cashbackSummary.creditedCashback -
        (cashbackSummary.outstandingLiability + cashbackSummary.paidPayouts)
    );

    const ledgerSum = roundMoney(affLedger + mlmLedger + cbLedger);
    if (ledgerSum > walletTotal) {
      const { remaining } = waterfallDeduct(
        {
          storeCredit: 0,
          cashback: cbLedger,
          mlm: mlmLedger,
          affiliate: affLedger,
        },
        roundMoney(ledgerSum - walletTotal)
      );
      affiliateAvailable = remaining.affiliate;
      mlmAvailable = remaining.mlm;
      cashbackAvailable = remaining.cashback;
    } else {
      affiliateAvailable = affLedger;
      mlmAvailable = mlmLedger;
      cashbackAvailable = cbLedger;
    }
  }

  const totalWithdrawableAcrossPrograms = roundMoney(
    affiliateAvailable + mlmAvailable + cashbackAvailable
  );
  const storeCredit = clampNonNegative(walletTotal - totalWithdrawableAcrossPrograms);
  const combinedShopWallet = roundMoney(totalWithdrawableAcrossPrograms + storeCredit);

  const affMin = getProgramMinPayout('affiliate', settings);
  const mlmMin = getProgramMinPayout('mlm', settings);
  const cbMin = getProgramMinPayout('cashback', settings);

  const affiliate: ProgramBalanceDetail = {
    source: 'affiliate',
    label: 'Affiliate Program',
    shortLabel: 'Affiliate',
    totalEarned: affiliateSummary.totalEarned,
    approvedOrCredited: affiliateSummary.approvedEarnings,
    pendingHold: affiliateSummary.pendingHold,
    requestedPayouts: affiliateSummary.requestedPayouts,
    approvedPayouts: affiliateSummary.approvedPayouts,
    inReviewPayouts: affiliateSummary.outstandingLiability,
    paidPayouts: affiliateSummary.paidPayouts,
    availableToWithdraw: affiliateAvailable,
    minPayout: affMin,
    canWithdraw: affiliateAvailable >= affMin,
  };

  const mlm: ProgramBalanceDetail = {
    source: 'mlm',
    label: 'Referral Program',
    shortLabel: 'Referral',
    totalEarned: mlmSummary.totalEarned,
    approvedOrCredited: mlmSummary.approvedEarnings,
    pendingHold: mlmSummary.pendingHold,
    requestedPayouts: mlmSummary.requestedPayouts,
    approvedPayouts: mlmSummary.approvedPayouts,
    inReviewPayouts: mlmSummary.outstandingLiability,
    paidPayouts: mlmSummary.paidPayouts,
    availableToWithdraw: mlmAvailable,
    minPayout: mlmMin,
    canWithdraw: mlmAvailable >= mlmMin,
  };

  const cashback: ProgramBalanceDetail = {
    source: 'cashback',
    label: 'Cashback Rewards',
    shortLabel: 'Cashback',
    totalEarned: cashbackSummary.totalEarned,
    approvedOrCredited: cashbackSummary.creditedCashback,
    pendingHold: cashbackSummary.pendingCashback,
    requestedPayouts: cashbackSummary.requestedPayouts,
    approvedPayouts: cashbackSummary.approvedPayouts,
    inReviewPayouts: cashbackSummary.outstandingLiability,
    paidPayouts: cashbackSummary.paidPayouts,
    availableToWithdraw: cashbackAvailable,
    minPayout: cbMin,
    canWithdraw: cashbackAvailable >= cbMin,
  };

  return {
    affiliate,
    mlm,
    cashback,
    bySource: {
      affiliate,
      mlm,
      cashback,
    },
    storeCredit,
    combinedShopWallet,
    totalWithdrawableAcrossPrograms,
    totalPendingHold: roundMoney(affiliate.pendingHold + mlm.pendingHold + cashback.pendingHold),
    totalInReviewPayouts: roundMoney(
      affiliate.inReviewPayouts + mlm.inReviewPayouts + cashback.inReviewPayouts
    ),
    totalPaidOut: roundMoney(affiliate.paidPayouts + mlm.paidPayouts + cashback.paidPayouts),
  };
}

/**
 * Validates a payout request strictly against the requested program's own
 * independent withdrawable balance and minimum threshold.
 */
export function validateProgramPayoutRequest(params: {
  source: PayoutSource;
  amount: number;
  accountDetails: string;
  balances: CustomerPayoutBalances;
}): { ok: true; normalizedAmount: number; source: PayoutSource } | { ok: false; error: string } {
  const { source, amount, accountDetails, balances } = params;
  const program = balances.bySource[source];
  const label = program.shortLabel;

  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Please enter a valid payout amount greater than zero.' };
  }

  const normalizedAmount = roundMoney(amount);

  if (normalizedAmount < program.minPayout) {
    return {
      ok: false,
      error: `Minimum ${label} payout threshold is ${formatMoney(program.minPayout, 'MAD')}.`,
    };
  }

  if (normalizedAmount > program.availableToWithdraw) {
    return {
      ok: false,
      error: `Requested amount exceeds your available ${label} balance (${formatMoney(
        program.availableToWithdraw,
        'MAD'
      )}). Each program can only be withdrawn from its own balance.`,
    };
  }

  if (!accountDetails.trim()) {
    return { ok: false, error: 'Please provide payout destination details.' };
  }

  return { ok: true, normalizedAmount, source };
}

/**
 * Applies a credit (+delta) or debit (-delta) to a specific program bucket
 * and keeps the combined walletBalance synchronized.
 */
export function applyProgramBalanceDelta(
  user: User,
  source: PayoutSource,
  delta: number
): { walletBalance: number; programBalances: ProgramWalletBalances } {
  const baseBuckets: ProgramWalletBalances = user.programBalances
    ? {
        affiliate: clampNonNegative(user.programBalances.affiliate),
        mlm: clampNonNegative(user.programBalances.mlm),
        cashback: clampNonNegative(user.programBalances.cashback),
      }
    : { affiliate: 0, mlm: 0, cashback: 0 };

  const nextProgramVal = clampNonNegative(baseBuckets[source] + delta);
  const nextProgramBalances: ProgramWalletBalances = {
    ...baseBuckets,
    [source]: nextProgramVal,
  };
  const nextWalletBalance = clampNonNegative(user.walletBalance + delta);

  return {
    walletBalance: nextWalletBalance,
    programBalances: nextProgramBalances,
  };
}

/**
 * Deducts a combined Shop-with-Wallet order payment across all available earnings
 * (Store Credit -> Cashback -> Referral -> Affiliate), allowing customers to spend
 * their full combined balance in checkout while keeping every program bucket exact.
 */
export function deductCombinedWalletForOrder(params: {
  user: Pick<User, 'walletBalance' | 'programBalances'>;
  amountToSpend: number;
}): {
  nextWalletBalance: number;
  nextProgramBalances: ProgramWalletBalances;
  breakdown: WalletSpendBreakdown;
} {
  const { user, amountToSpend } = params;
  const walletTotal = clampNonNegative(user.walletBalance);
  const rawBuckets: ProgramWalletBalances = user.programBalances
    ? {
        affiliate: clampNonNegative(user.programBalances.affiliate),
        mlm: clampNonNegative(user.programBalances.mlm),
        cashback: clampNonNegative(user.programBalances.cashback),
      }
    : { affiliate: 0, mlm: 0, cashback: 0 };

  const programSum = roundMoney(rawBuckets.affiliate + rawBuckets.mlm + rawBuckets.cashback);
  const storeCredit = clampNonNegative(walletTotal - programSum);

  const spend = roundMoney(Math.min(walletTotal, clampNonNegative(amountToSpend)));
  const { remaining, deducted } = waterfallDeduct(
    {
      storeCredit,
      cashback: rawBuckets.cashback,
      mlm: rawBuckets.mlm,
      affiliate: rawBuckets.affiliate,
    },
    spend
  );

  return {
    nextWalletBalance: clampNonNegative(walletTotal - spend),
    nextProgramBalances: {
      affiliate: remaining.affiliate,
      mlm: remaining.mlm,
      cashback: remaining.cashback,
    },
    breakdown: deducted,
  };
}

/**
 * Restores funds back into the user's combined wallet and program buckets when
 * an order paid (fully or partially) with wallet balance is cancelled or refunded.
 */
export function refundCombinedWalletForOrder(params: {
  user: Pick<User, 'walletBalance' | 'programBalances'>;
  refundAmount: number;
  breakdown?: Partial<WalletSpendBreakdown>;
}): {
  nextWalletBalance: number;
  nextProgramBalances: ProgramWalletBalances;
} {
  const { user, refundAmount, breakdown } = params;
  const amount = clampNonNegative(refundAmount);
  const baseBuckets: ProgramWalletBalances = user.programBalances
    ? {
        affiliate: clampNonNegative(user.programBalances.affiliate),
        mlm: clampNonNegative(user.programBalances.mlm),
        cashback: clampNonNegative(user.programBalances.cashback),
      }
    : { affiliate: 0, mlm: 0, cashback: 0 };

  const nextWalletBalance = roundMoney(clampNonNegative(user.walletBalance) + amount);

  if (breakdown) {
    return {
      nextWalletBalance,
      nextProgramBalances: {
        affiliate: roundMoney(baseBuckets.affiliate + clampNonNegative(breakdown.affiliate ?? 0)),
        mlm: roundMoney(baseBuckets.mlm + clampNonNegative(breakdown.mlm ?? 0)),
        cashback: roundMoney(baseBuckets.cashback + clampNonNegative(breakdown.cashback ?? 0)),
      },
    };
  }

  return {
    nextWalletBalance,
    nextProgramBalances: baseBuckets,
  };
}

/**
 * Hydrates missing programBalances for persisted localStorage users cleanly,
 * scaling seed ratios to the user's current walletBalance if they match a seed user.
 */
export function hydrateUserProgramBalances(
  user: User,
  seedUser?: User
): ProgramWalletBalances {
  if (user.programBalances) {
    return {
      affiliate: clampNonNegative(user.programBalances.affiliate),
      mlm: clampNonNegative(user.programBalances.mlm),
      cashback: clampNonNegative(user.programBalances.cashback),
    };
  }

  const wallet = clampNonNegative(user.walletBalance);
  if (wallet <= 0) {
    return { affiliate: 0, mlm: 0, cashback: 0 };
  }

  if (seedUser?.programBalances && seedUser.walletBalance > 0) {
    if (roundMoney(wallet) === roundMoney(seedUser.walletBalance)) {
      return { ...seedUser.programBalances };
    }
    const ratio = wallet / seedUser.walletBalance;
    const affiliate = roundMoney(seedUser.programBalances.affiliate * ratio);
    const mlm = roundMoney(seedUser.programBalances.mlm * ratio);
    const cashback = clampNonNegative(wallet - affiliate - mlm);
    return { affiliate, mlm, cashback };
  }

  return { affiliate: 0, mlm: 0, cashback: 0 };
}
