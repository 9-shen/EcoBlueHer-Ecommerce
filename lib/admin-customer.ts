import {
  buildMlmTree,
  calculateProgramPayoutSummary,
  getAffiliateDefaultCommissionType,
  resolveSponsorChain,
  roundMoney,
  summarizeMlmLevels,
  type ProgramPayoutSummary,
} from './commission-engine';
import type {
  Address,
  AffiliateLink,
  AffiliateStatus,
  CommissionRecord,
  CommissionValueType,
  MlmLevel,
  MlmTreeNode,
  Order,
  PayoutRequest,
  StoreSettings,
  User,
  UserRole,
  WalletTransaction,
} from './types';

export interface SaveCustomerInput {
  id?: string;
  name: string;
  email: string;
  phone: string;
  password?: string;
  role: UserRole;
  status: 'active' | 'suspended';
  referralCode?: string;
  sponsorId: string | null;
  affiliateStatus: AffiliateStatus;
  affiliateCommissionOverride?: number | null;
  walletAdjustment?: number;
  walletAdjustmentReason?: string;
  primaryAddress?: {
    line1: string;
    city: string;
    postalCode: string;
    country: string;
  };
}

export function countSuperAdmins(users: User[]): number {
  return users.filter((u) => u.role === 'super_admin' && u.status === 'active').length;
}

export function canDeleteCustomer(
  target: User,
  actor: User | null | undefined,
  allUsers: User[]
): { allowed: boolean; reason?: string } {
  if (actor && target.id === actor.id) {
    return { allowed: false, reason: 'You cannot delete your own signed-in account.' };
  }
  if (target.role === 'super_admin' && countSuperAdmins(allUsers) <= 1) {
    return { allowed: false, reason: 'The last active Super Admin account cannot be deleted.' };
  }
  return { allowed: true };
}

export function canSuspendCustomer(
  target: User,
  actor: User | null | undefined,
  allUsers: User[]
): { allowed: boolean; reason?: string } {
  if (target.status === 'suspended') {
    return { allowed: true };
  }
  if (actor && target.id === actor.id) {
    return { allowed: false, reason: 'You cannot suspend your own signed-in account.' };
  }
  if (target.role === 'super_admin' && countSuperAdmins(allUsers) <= 1) {
    return { allowed: false, reason: 'The last active Super Admin account cannot be suspended.' };
  }
  return { allowed: true };
}

/**
 * Checks whether setting `candidateSponsorId` as `userId`'s sponsor would create a cycle.
 */
export function wouldCreateSponsorCycle(
  userId: string,
  candidateSponsorId: string | null,
  users: User[]
): boolean {
  if (!candidateSponsorId) return false;
  if (candidateSponsorId === userId) return true;
  const byId = new Map(users.map((u) => [u.id, u]));
  const visited = new Set<string>([userId]);
  let curr: string | null = candidateSponsorId;
  while (curr) {
    if (visited.has(curr)) return true;
    visited.add(curr);
    curr = byId.get(curr)?.sponsorId ?? null;
  }
  return false;
}

export function saveCustomerRecord(params: {
  input: SaveCustomerInput;
  actor: User | null;
  users: User[];
  nowIso?: string;
}):
  | { ok: false; error: string }
  | {
      ok: true;
      user: User;
      users: User[];
      walletTransaction: WalletTransaction | null;
      isNew: boolean;
    } {
  const { input, actor, users, nowIso = new Date().toISOString() } = params;
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.trim();

  if (!name) return { ok: false, error: 'Customer name is required.' };
  if (!email || !email.includes('@')) {
    return { ok: false, error: 'A valid email address is required.' };
  }

  const emailConflict = users.find(
    (u) => u.email.toLowerCase() === email && u.id !== input.id
  );
  if (emailConflict) {
    return { ok: false, error: `Another account already uses "${email}".` };
  }

  const stamp = Date.parse(nowIso) || Date.now();
  const rawOverride =
    input.affiliateCommissionOverride != null && Number.isFinite(input.affiliateCommissionOverride)
      ? Math.max(0, Math.min(80, input.affiliateCommissionOverride))
      : undefined;

  const adjustment =
    input.walletAdjustment != null && Number.isFinite(input.walletAdjustment)
      ? roundMoney(input.walletAdjustment)
      : 0;

  if (input.id) {
    const existing = users.find((u) => u.id === input.id);
    if (!existing) {
      return { ok: false, error: 'Customer account not found.' };
    }

    if (
      existing.role === 'super_admin' &&
      (input.role !== 'super_admin' || input.status !== 'active') &&
      countSuperAdmins(users) <= 1
    ) {
      return {
        ok: false,
        error: 'Cannot demote or suspend the last active Super Admin account.',
      };
    }

    if (actor && existing.id === actor.id && input.status === 'suspended') {
      return { ok: false, error: 'You cannot suspend your own signed-in account.' };
    }

    const nextSponsorId = input.sponsorId || null;
    if (nextSponsorId && !users.some((u) => u.id === nextSponsorId)) {
      return { ok: false, error: 'Selected referral sponsor does not exist.' };
    }
    if (wouldCreateSponsorCycle(existing.id, nextSponsorId, users)) {
      return {
        ok: false,
        error: 'Invalid sponsor selection: assigning this sponsor would create a circular referral loop.',
      };
    }

    const nextBalance = roundMoney(Math.max(0, existing.walletBalance + adjustment));
    const walletTransaction: WalletTransaction | null =
      adjustment !== 0
        ? {
            id: `wt-adj-${stamp}`,
            userId: existing.id,
            type: adjustment > 0 ? 'credit' : 'debit',
            amount: adjustment,
            description:
              input.walletAdjustmentReason?.trim() ||
              `Manual wallet adjustment by ${actor?.name ?? 'Admin'}`,
            referenceId: `admin-adj-${stamp}`,
            balanceAfter: nextBalance,
            createdAt: nowIso,
          }
        : null;

    let nextAddresses: Address[] = existing.addresses;
    if (input.primaryAddress && (input.primaryAddress.line1.trim() || input.primaryAddress.city.trim())) {
      const updatedPrimary: Address = {
        id: existing.addresses[0]?.id ?? `addr-${stamp}`,
        label: existing.addresses[0]?.label ?? 'Primary',
        fullName: name,
        phone: phone || existing.phone,
        line1: input.primaryAddress.line1.trim(),
        city: input.primaryAddress.city.trim(),
        postalCode: input.primaryAddress.postalCode.trim() || '20000',
        country: input.primaryAddress.country.trim() || 'Morocco',
      };
      nextAddresses =
        existing.addresses.length > 0
          ? [updatedPrimary, ...existing.addresses.slice(1)]
          : [updatedPrimary];
    }

    const updatedUser: User = {
      ...existing,
      name,
      email,
      phone,
      password: input.password?.trim() ? input.password.trim() : existing.password,
      role: input.role,
      status: input.status,
      referralCode: input.referralCode?.trim().toUpperCase() || existing.referralCode,
      sponsorId: nextSponsorId,
      affiliateStatus: input.affiliateStatus,
      affiliateCommissionOverride: rawOverride,
      walletBalance: nextBalance,
      addresses: nextAddresses,
    };

    return {
      ok: true,
      user: updatedUser,
      users: users.map((u) => (u.id === existing.id ? updatedUser : u)),
      walletTransaction,
      isNew: false,
    };
  }

  // Creating a new customer
  const sponsorId = input.sponsorId || null;
  if (sponsorId && !users.some((u) => u.id === sponsorId)) {
    return { ok: false, error: 'Selected referral sponsor does not exist.' };
  }

  const baseCode =
    input.referralCode?.trim().toUpperCase() ||
    `REF-${name
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 6)
      .toUpperCase() || 'USER'}${String(stamp).slice(-3)}`;

  const initialBalance = roundMoney(Math.max(0, adjustment));
  const newUserId = `u-${stamp}`;
  const addresses: Address[] =
    input.primaryAddress && (input.primaryAddress.line1.trim() || input.primaryAddress.city.trim())
      ? [
          {
            id: `addr-${stamp}`,
            label: 'Primary',
            fullName: name,
            phone,
            line1: input.primaryAddress.line1.trim(),
            city: input.primaryAddress.city.trim(),
            postalCode: input.primaryAddress.postalCode.trim() || '20000',
            country: input.primaryAddress.country.trim() || 'Morocco',
          },
        ]
      : [];

  const newUser: User = {
    id: newUserId,
    name,
    email,
    password: input.password?.trim() || 'password123',
    phone,
    role: input.role,
    status: input.status,
    referralCode: baseCode,
    sponsorId,
    affiliateStatus: input.affiliateStatus,
    affiliateCommissionOverride: rawOverride,
    walletBalance: initialBalance,
    createdAt: nowIso,
    addresses,
  };

  const walletTransaction: WalletTransaction | null =
    initialBalance > 0
      ? {
          id: `wt-init-${stamp}`,
          userId: newUserId,
          type: 'credit',
          amount: initialBalance,
          description:
            input.walletAdjustmentReason?.trim() ||
            `Opening wallet credit by ${actor?.name ?? 'Admin'}`,
          referenceId: `admin-init-${stamp}`,
          balanceAfter: initialBalance,
          createdAt: nowIso,
        }
      : null;

  return {
    ok: true,
    user: newUser,
    users: [...users, newUser],
    walletTransaction,
    isNew: true,
  };
}

export function toggleCustomerStatusRecord(params: {
  targetId: string;
  actor: User | null;
  users: User[];
}):
  | { ok: false; error: string }
  | { ok: true; updatedUser: User; users: User[] } {
  const { targetId, actor, users } = params;
  const target = users.find((u) => u.id === targetId);
  if (!target) return { ok: false, error: 'Customer not found.' };

  const check = canSuspendCustomer(target, actor, users);
  if (!check.allowed) {
    return { ok: false, error: check.reason ?? 'Action not permitted.' };
  }

  const nextStatus = target.status === 'active' ? 'suspended' : 'active';
  const updatedUser: User = { ...target, status: nextStatus };
  return {
    ok: true,
    updatedUser,
    users: users.map((u) => (u.id === targetId ? updatedUser : u)),
  };
}

/**
 * Deletes a customer safely while preserving MLM tree integrity by re-linking
 * any direct downline users to the deleted user's sponsor.
 */
export function deleteCustomerSafely(params: {
  targetId: string;
  actor: User | null;
  users: User[];
}):
  | { ok: false; error: string }
  | {
      ok: true;
      deletedUser: User;
      users: User[];
      relinkedDownlineCount: number;
    } {
  const { targetId, actor, users } = params;
  const target = users.find((u) => u.id === targetId);
  if (!target) return { ok: false, error: 'Customer not found.' };

  const check = canDeleteCustomer(target, actor, users);
  if (!check.allowed) {
    return { ok: false, error: check.reason ?? 'Cannot delete this account.' };
  }

  let relinkedDownlineCount = 0;
  const nextUsers = users
    .filter((u) => u.id !== targetId)
    .map((u) => {
      if (u.sponsorId === targetId) {
        relinkedDownlineCount += 1;
        return { ...u, sponsorId: target.sponsorId };
      }
      return u;
    });

  return {
    ok: true,
    deletedUser: target,
    users: nextUsers,
    relinkedDownlineCount,
  };
}

export interface CustomerUplineEntry {
  level: number;
  user: User;
}

export interface CustomerDownlineEntry {
  level: number;
  user: User;
  sponsorName: string;
  personalSales: number;
  commissionsGenerated: number;
}

export interface CustomerDossier {
  user: User;
  orders: Order[];
  totalSpent: number;
  effectiveAffiliateRate: number;
  effectiveAffiliateCommissionType: CommissionValueType;
  affiliateSummary: ProgramPayoutSummary;
  mlmSummary: ProgramPayoutSummary;
  combinedCommissionsEarned: number;
  affiliateLinks: AffiliateLink[];
  affiliateClicks: number;
  affiliateConversions: number;
  affiliateRevenue: number;
  affiliateCommissions: CommissionRecord[];
  mlmCommissions: CommissionRecord[];
  upline: CustomerUplineEntry[];
  mlmTree: MlmTreeNode | null;
  mlmLevelBreakdown: {
    level: number;
    memberCount: number;
    salesVolume: number;
    commissionsEarned: number;
  }[];
  downlineMembers: CustomerDownlineEntry[];
  directDownlineCount: number;
  totalDownlineCount: number;
  teamSalesVolume: number;
  walletTransactions: WalletTransaction[];
  payoutRequests: PayoutRequest[];
}

export function buildCustomerDossier(params: {
  userId: string;
  users: User[];
  orders: Order[];
  commissions: CommissionRecord[];
  affiliateLinks: AffiliateLink[];
  walletTransactions: WalletTransaction[];
  payoutRequests: PayoutRequest[];
  mlmLevels: MlmLevel[];
  settings: StoreSettings;
}): CustomerDossier | null {
  const {
    userId,
    users,
    orders,
    commissions,
    affiliateLinks,
    walletTransactions,
    payoutRequests,
    mlmLevels,
    settings,
  } = params;

  const userMap = new Map(users.map((u) => [u.id, u]));
  const user = userMap.get(userId);
  if (!user) return null;

  const customerOrders = orders
    .filter((o) => o.userId === user.id)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const totalSpent = roundMoney(
    customerOrders
      .filter((o) => !['cancelled', 'refunded', 'failed'].includes(o.status))
      .reduce((sum, o) => sum + o.total, 0)
  );

  const hasAffOverride = user.affiliateCommissionOverride != null;
  const effectiveAffiliateRate = hasAffOverride
    ? user.affiliateCommissionOverride!
    : settings.affiliateDefaultRate;
  const effectiveAffiliateCommissionType: CommissionValueType = hasAffOverride
    ? (user.affiliateCommissionType ?? 'percentage')
    : getAffiliateDefaultCommissionType(settings);

  const affiliateSummary = calculateProgramPayoutSummary({
    source: 'affiliate',
    commissions,
    payoutRequests,
    userId: user.id,
  });

  const mlmSummary = calculateProgramPayoutSummary({
    source: 'mlm',
    commissions,
    payoutRequests,
    userId: user.id,
  });

  const combinedCommissionsEarned = roundMoney(
    affiliateSummary.totalEarned + mlmSummary.totalEarned
  );

  const userLinks = affiliateLinks.filter((l) => l.affiliateId === user.id);
  const affiliateClicks = userLinks.reduce((s, l) => s + l.clicks, 0);
  const affiliateConversions = userLinks.reduce((s, l) => s + l.conversions, 0);
  const affiliateRevenue = roundMoney(userLinks.reduce((s, l) => s + l.revenue, 0));

  const affiliateCommissions = commissions
    .filter((c) => c.beneficiaryId === user.id && c.source === 'affiliate')
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const mlmCommissions = commissions
    .filter((c) => c.beneficiaryId === user.id && c.source === 'mlm')
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const maxDepth = Math.max(5, ...mlmLevels.map((l) => l.level));
  const uplineIds = resolveSponsorChain(user.id, users, maxDepth);
  const upline: CustomerUplineEntry[] = uplineIds
    .map((id, idx) => {
      const u = userMap.get(id);
      return u ? { level: idx + 1, user: u } : null;
    })
    .filter((entry): entry is CustomerUplineEntry => entry !== null);

  const mlmTree = buildMlmTree({
    rootUserId: user.id,
    users,
    orders,
    commissions,
    maxDepth,
  });

  const mlmLevelBreakdown = summarizeMlmLevels(mlmTree);
  const downlineMembers: CustomerDownlineEntry[] = [];

  if (mlmTree) {
    const walk = (node: MlmTreeNode) => {
      if (node.level > 0) {
        const sp = node.user.sponsorId ? userMap.get(node.user.sponsorId) : null;
        downlineMembers.push({
          level: node.level,
          user: node.user,
          sponsorName: sp ? sp.name : 'Root',
          personalSales: node.personalSales,
          commissionsGenerated: node.commissionsGenerated,
        });
      }
      for (const child of node.children) {
        walk(child);
      }
    };
    walk(mlmTree);
    downlineMembers.sort((a, b) => a.level - b.level || b.personalSales - a.personalSales);
  }

  const userWalletTxs = walletTransactions
    .filter((t) => t.userId === user.id)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const userPayouts = payoutRequests
    .filter((p) => p.userId === user.id)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  return {
    user,
    orders: customerOrders,
    totalSpent,
    effectiveAffiliateRate,
    effectiveAffiliateCommissionType,
    affiliateSummary,
    mlmSummary,
    combinedCommissionsEarned,
    affiliateLinks: userLinks,
    affiliateClicks,
    affiliateConversions,
    affiliateRevenue,
    affiliateCommissions,
    mlmCommissions,
    upline,
    mlmTree,
    mlmLevelBreakdown,
    downlineMembers,
    directDownlineCount: mlmTree?.directCount ?? 0,
    totalDownlineCount: mlmTree?.totalDownlineCount ?? 0,
    teamSalesVolume: mlmTree?.teamSales ?? 0,
    walletTransactions: userWalletTxs,
    payoutRequests: userPayouts,
  };
}
