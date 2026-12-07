import { getCustomerCashbackStats, type CustomerCashbackStats } from './cashback';
import {
  buildMlmTree,
  calculateProgramPayoutSummary,
  roundMoney,
} from './commission-engine';
import type {
  AffiliateLink,
  AffiliateStatus,
  CommissionRecord,
  MlmLevel,
  Order,
  PayoutRequest,
  StoreSettings,
  User,
} from './types';

export interface CustomerReferralStats {
  totalEarned: number;
  approvedEarnings: number;
  pendingHold: number;
  paidPayouts: number;
  outstandingPayouts: number;
  commissionCount: number;
  directMembers: number;
  totalDownlineMembers: number;
  teamSales: number;
  activeTiersCount: number;
}

export interface CustomerAffiliateStats {
  totalEarned: number;
  approvedEarnings: number;
  pendingHold: number;
  paidPayouts: number;
  outstandingPayouts: number;
  commissionCount: number;
  linkCount: number;
  totalClicks: number;
  totalConversions: number;
  conversionRate: number;
  referredRevenue: number;
  effectiveRatePercent: number;
  status: AffiliateStatus;
}

export interface CustomerEarningsStats {
  cashback: CustomerCashbackStats;
  referral: CustomerReferralStats;
  affiliate: CustomerAffiliateStats;
}

/**
 * Aggregates Cashback, Referral Network, and Affiliate Program statistics for
 * a signed-in customer on the Earnings & Wallet dashboard.
 */
export function getCustomerEarningsStats(params: {
  user: User;
  users: User[];
  orders: Order[];
  commissions: CommissionRecord[];
  payoutRequests: PayoutRequest[];
  affiliateLinks: AffiliateLink[];
  mlmLevels: MlmLevel[];
  settings: StoreSettings;
}): CustomerEarningsStats {
  const {
    user,
    users,
    orders,
    commissions,
    payoutRequests,
    affiliateLinks,
    mlmLevels,
    settings,
  } = params;

  // 1. Cashback Stats
  const cashback = getCustomerCashbackStats({
    orders,
    userId: user.id,
    userEmail: user.email,
    settings,
  });

  // 2. Referral Network Stats
  const referralSummary = calculateProgramPayoutSummary({
    source: 'mlm',
    commissions,
    payoutRequests,
    userId: user.id,
  });
  const activeReferralComms = commissions.filter(
    (c) => c.beneficiaryId === user.id && c.source === 'mlm' && c.status !== 'reversed'
  );
  const activeTiersCount = mlmLevels.filter((l) => l.active).length;
  const maxDepth = Math.max(3, mlmLevels.length + 1);
  const tree = buildMlmTree({
    rootUserId: user.id,
    users,
    orders,
    commissions,
    maxDepth,
  });

  const referral: CustomerReferralStats = {
    totalEarned: referralSummary.totalEarned,
    approvedEarnings: referralSummary.approvedEarnings,
    pendingHold: referralSummary.pendingHold,
    paidPayouts: referralSummary.paidPayouts,
    outstandingPayouts: referralSummary.outstandingLiability,
    commissionCount: activeReferralComms.length,
    directMembers: tree?.directCount ?? 0,
    totalDownlineMembers: tree?.totalDownlineCount ?? 0,
    teamSales: roundMoney(tree?.teamSales ?? 0),
    activeTiersCount,
  };

  // 3. Affiliate Program Stats
  const affiliateSummary = calculateProgramPayoutSummary({
    source: 'affiliate',
    commissions,
    payoutRequests,
    userId: user.id,
  });
  const activeAffiliateComms = commissions.filter(
    (c) => c.beneficiaryId === user.id && c.source === 'affiliate' && c.status !== 'reversed'
  );
  const myLinks = affiliateLinks.filter((l) => l.affiliateId === user.id);
  const totalClicks = myLinks.reduce((sum, link) => sum + link.clicks, 0);
  const totalConversions = myLinks.reduce((sum, link) => sum + link.conversions, 0);
  const referredRevenue = roundMoney(myLinks.reduce((sum, link) => sum + link.revenue, 0));
  const conversionRate =
    totalClicks > 0 ? Math.round((totalConversions / totalClicks) * 1000) / 10 : 0;
  const effectiveRatePercent =
    typeof user.affiliateCommissionOverride === 'number' &&
    Number.isFinite(user.affiliateCommissionOverride)
      ? user.affiliateCommissionOverride
      : settings.affiliateDefaultRate;

  const affiliate: CustomerAffiliateStats = {
    totalEarned: affiliateSummary.totalEarned,
    approvedEarnings: affiliateSummary.approvedEarnings,
    pendingHold: affiliateSummary.pendingHold,
    paidPayouts: affiliateSummary.paidPayouts,
    outstandingPayouts: affiliateSummary.outstandingLiability,
    commissionCount: activeAffiliateComms.length,
    linkCount: myLinks.length,
    totalClicks,
    totalConversions,
    conversionRate,
    referredRevenue,
    effectiveRatePercent,
    status: user.affiliateStatus,
  };

  return {
    cashback,
    referral,
    affiliate,
  };
}
