import { roundMoney } from './commission-engine';
import type {
  PayoutMethod,
  PayoutPreference,
  PayoutRequest,
  PayoutStatus,
  PreferredPayoutMethodType,
  User,
  WalletTransaction,
} from './types';

export function isPendingPayoutStatus(status: PayoutStatus): boolean {
  return status === 'pending' || status === 'requested';
}

export function isDeclinedPayoutStatus(status: PayoutStatus): boolean {
  return status === 'declined' || status === 'rejected';
}

export function formatPayoutMethodLabel(method: PayoutMethod | PreferredPayoutMethodType): string {
  switch (method) {
    case 'paypal':
      return 'PayPal';
    case 'wire_transfer':
      return 'Wire Transfer';
    case 'bank_transfer':
      return 'Wire Transfer';
    case 'custom':
      return 'Custom Method';
    case 'wallet_credit':
      return 'Store Credit';
    default:
      return String(method).replace('_', ' ');
  }
}

export function formatPayoutStatusLabel(status: PayoutStatus): string {
  switch (status) {
    case 'pending':
    case 'requested':
      return 'Pending';
    case 'approved':
      return 'Approved';
    case 'paid':
      return 'Paid';
    case 'declined':
    case 'rejected':
      return 'Declined';
    default:
      return status;
  }
}

export function getPayoutStatusTone(status: PayoutStatus): string {
  switch (status) {
    case 'paid':
      return 'text-teal-800 dark:text-teal-400';
    case 'approved':
      return 'text-sky-700 dark:text-sky-400';
    case 'declined':
    case 'rejected':
      return 'text-red-700 dark:text-red-400';
    case 'pending':
    case 'requested':
    default:
      return 'text-amber-700 dark:text-amber-400';
  }
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validatePayoutPreference(
  input: PayoutPreference
): { ok: true; normalized: PayoutPreference } | { ok: false; error: string } {
  const nowIso = new Date().toISOString();

  if (input.method === 'paypal') {
    const email = (input.paypalEmail ?? '').trim().toLowerCase();
    if (!email || !SIMPLE_EMAIL_RE.test(email)) {
      return { ok: false, error: 'Please enter a valid PayPal email address.' };
    }
    return {
      ok: true,
      normalized: {
        method: 'paypal',
        paypalEmail: email,
        updatedAt: nowIso,
      },
    };
  }

  if (input.method === 'wire_transfer') {
    const bankName = (input.bankName ?? '').trim();
    const accountHolder = (input.accountHolder ?? '').trim();
    const ibanOrRib = (input.ibanOrRib ?? '').trim();
    const swiftCode = (input.swiftCode ?? '').trim().toUpperCase();

    if (!bankName) {
      return { ok: false, error: 'Please enter your bank name for wire transfer.' };
    }
    if (!accountHolder) {
      return { ok: false, error: 'Please enter the account holder name.' };
    }
    if (ibanOrRib.length < 8) {
      return { ok: false, error: 'Please enter a valid IBAN or RIB account number.' };
    }

    return {
      ok: true,
      normalized: {
        method: 'wire_transfer',
        bankName,
        accountHolder,
        ibanOrRib,
        swiftCode: swiftCode || undefined,
        updatedAt: nowIso,
      },
    };
  }

  if (input.method === 'custom') {
    const customMethodName = (input.customMethodName ?? '').trim();
    const customDetails = (input.customDetails ?? '').trim();

    if (!customMethodName) {
      return {
        ok: false,
        error: 'Please enter a custom payout method name (e.g., Wise, Payoneer, CashPlus).',
      };
    }
    if (!customDetails) {
      return { ok: false, error: 'Please enter your custom payout account details or instructions.' };
    }

    return {
      ok: true,
      normalized: {
        method: 'custom',
        customMethodName,
        customDetails,
        updatedAt: nowIso,
      },
    };
  }

  return { ok: false, error: 'Unsupported payout method.' };
}

export function formatPayoutPreferenceSummary(pref?: PayoutPreference): {
  configured: boolean;
  methodLabel: string;
  destinationSummary: string;
  prefillMethod: PayoutMethod;
  prefillDetails: string;
} {
  if (!pref) {
    return {
      configured: false,
      methodLabel: 'Not configured',
      destinationSummary: 'No preferred payout method saved yet.',
      prefillMethod: 'paypal',
      prefillDetails: '',
    };
  }

  if (pref.method === 'paypal') {
    const email = pref.paypalEmail ?? '';
    return {
      configured: Boolean(email),
      methodLabel: 'PayPal',
      destinationSummary: email || 'PayPal email not set',
      prefillMethod: 'paypal',
      prefillDetails: email,
    };
  }

  if (pref.method === 'wire_transfer') {
    const parts = [
      pref.bankName,
      pref.ibanOrRib ? `IBAN/RIB ${pref.ibanOrRib}` : '',
      pref.swiftCode ? `SWIFT ${pref.swiftCode}` : '',
      pref.accountHolder ? `Holder: ${pref.accountHolder}` : '',
    ].filter(Boolean);
    const summary = parts.join(' · ');
    return {
      configured: Boolean(pref.bankName && pref.ibanOrRib),
      methodLabel: 'Wire Transfer',
      destinationSummary: summary || 'Wire details incomplete',
      prefillMethod: 'wire_transfer',
      prefillDetails: summary,
    };
  }

  const label = pref.customMethodName || 'Custom Method';
  const summary = [pref.customMethodName, pref.customDetails].filter(Boolean).join(' · ');
  return {
    configured: Boolean(pref.customMethodName && pref.customDetails),
    methodLabel: `Custom (${label})`,
    destinationSummary: summary || 'Custom details incomplete',
    prefillMethod: 'custom',
    prefillDetails: summary,
  };
}

export interface PayoutTransitionResult {
  changed: boolean;
  users: User[];
  payoutRequests: PayoutRequest[];
  walletTransactions: WalletTransaction[];
  walletDelta: number;
}

/**
 * Pure state machine for updating a payout request status (Pending, Approved, Paid, Declined/Rejected)
 * with consistent wallet refund / re-reservation accounting.
 */
export function applyPayoutStatusTransition(params: {
  payoutId: string;
  nextStatus: PayoutStatus;
  users: User[];
  payoutRequests: PayoutRequest[];
  walletTransactions: WalletTransaction[];
  nowIso?: string;
}): PayoutTransitionResult {
  const {
    payoutId,
    nextStatus,
    users,
    payoutRequests,
    walletTransactions,
    nowIso = new Date().toISOString(),
  } = params;

  const target = payoutRequests.find((r) => r.id === payoutId);
  if (!target || target.status === nextStatus) {
    return {
      changed: false,
      users,
      payoutRequests,
      walletTransactions,
      walletDelta: 0,
    };
  }

  const wasDeclined = isDeclinedPayoutStatus(target.status);
  const willBeDeclined = isDeclinedPayoutStatus(nextStatus);

  let nextUsers = users;
  let nextTxs = walletTransactions;
  let walletDelta = 0;

  if (!wasDeclined && willBeDeclined) {
    // Refund funds back into user's wallet and specific program bucket when declining a payout
    walletDelta = roundMoney(target.amount);
    const sourceKey = target.source ?? 'affiliate';
    nextUsers = users.map((u) => {
      if (u.id !== target.userId) return u;
      const nextBal = roundMoney(u.walletBalance + target.amount);
      const nextProgramBalances = u.programBalances
        ? {
            ...u.programBalances,
            [sourceKey]: roundMoney(Math.max(0, u.programBalances[sourceKey] + target.amount)),
          }
        : undefined;
      nextTxs = [
        {
          id: `wt-dec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId: u.id,
          type: 'credit',
          amount: roundMoney(target.amount),
          description: `Payout request ${target.id} declined — returned to wallet`,
          referenceId: target.id,
          balanceAfter: nextBal,
          createdAt: nowIso,
        },
        ...nextTxs,
      ];
      return {
        ...u,
        walletBalance: nextBal,
        ...(nextProgramBalances ? { programBalances: nextProgramBalances } : {}),
      };
    });
  } else if (wasDeclined && !willBeDeclined) {
    // Re-opening a declined payout to Pending / Approved / Paid re-deducts the payout amount
    walletDelta = -roundMoney(target.amount);
    const sourceKey = target.source ?? 'affiliate';
    nextUsers = users.map((u) => {
      if (u.id !== target.userId) return u;
      const nextBal = roundMoney(Math.max(0, u.walletBalance - target.amount));
      const nextProgramBalances = u.programBalances
        ? {
            ...u.programBalances,
            [sourceKey]: roundMoney(Math.max(0, u.programBalances[sourceKey] - target.amount)),
          }
        : undefined;
      nextTxs = [
        {
          id: `wt-reopen-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId: u.id,
          type: 'payout',
          amount: -roundMoney(target.amount),
          description: `Payout request ${target.id} reopened as ${formatPayoutStatusLabel(nextStatus)}`,
          referenceId: target.id,
          balanceAfter: nextBal,
          createdAt: nowIso,
        },
        ...nextTxs,
      ];
      return {
        ...u,
        walletBalance: nextBal,
        ...(nextProgramBalances ? { programBalances: nextProgramBalances } : {}),
      };
    });
  }

  const nextRequests = payoutRequests.map((p) => {
    if (p.id !== payoutId) return p;
    const processedAt =
      nextStatus === 'paid' || willBeDeclined
        ? nowIso
        : isPendingPayoutStatus(nextStatus)
          ? undefined
          : p.processedAt;
    return {
      ...p,
      status: nextStatus,
      processedAt,
    };
  });

  return {
    changed: true,
    users: nextUsers,
    payoutRequests: nextRequests,
    walletTransactions: nextTxs,
    walletDelta,
  };
}
