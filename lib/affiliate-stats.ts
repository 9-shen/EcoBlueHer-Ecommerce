import { getAffiliateDefaultCommissionType } from './commission-engine';
import { paginateSlice, type PaginatedResult } from './customer-table-query';
import { isPendingPayoutStatus } from './payout-preferences';
import type {
  AffiliateLink,
  AffiliateStatus,
  CommissionRecord,
  CommissionValueType,
  Order,
  PayoutRequest,
  StoreSettings,
  User,
} from './types';

export interface AffiliateTopPartner {
  userId: string;
  name: string;
  referralCode: string;
  clicks: number;
  conversions: number;
  revenue: number;
  commissionEarned: number;
}

export interface AffiliateProgramStats {
  totalPartners: number;
  approvedPartners: number;
  pendingPartners: number;
  suspendedPartners: number;
  totalLinks: number;
  totalClicks: number;
  totalUniqueVisitors: number;
  totalConversions: number;
  conversionRate: number;
  trackedRevenue: number;
  totalLinkCommission: number;
  approvedOrderCommissions: number;
  pendingOrderCommissions: number;
  reversedOrderCommissions: number;
  affiliatePayoutsPaid: number;
  affiliatePayoutsPending: number;
  affiliateOrdersCount: number;
  topPartner: AffiliateTopPartner | null;
}

export interface AffiliatePartnerRow {
  user: User;
  effectiveRate: number;
  effectiveCommissionType: CommissionValueType;
  linkCount: number;
  clicks: number;
  conversions: number;
  revenue: number;
  commissionEarned: number;
}

export interface AffiliateLinkRow {
  link: AffiliateLink;
  partnerName: string;
  partnerCode: string;
  conversionRate: number;
}

export interface AffiliatePartnersQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: 'all' | AffiliateStatus | string;
}

export interface AffiliateLinksQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  targetType?: 'all' | 'product' | 'category' | 'home' | string;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function calculateAffiliateProgramStats(input: {
  users: User[];
  affiliateLinks: AffiliateLink[];
  commissions: CommissionRecord[];
  payoutRequests: PayoutRequest[];
  orders: Order[];
}): AffiliateProgramStats {
  const { users, affiliateLinks, commissions, payoutRequests, orders } = input;

  const partners = users.filter((u) => u.affiliateStatus !== 'none');
  const approvedPartners = partners.filter((u) => u.affiliateStatus === 'approved').length;
  const pendingPartners = partners.filter((u) => u.affiliateStatus === 'pending').length;
  const suspendedPartners = partners.filter((u) => u.affiliateStatus === 'suspended').length;

  let totalClicks = 0;
  let totalUniqueVisitors = 0;
  let totalConversions = 0;
  let trackedRevenue = 0;
  let totalLinkCommission = 0;

  const partnerPerf = new Map<
    string,
    { clicks: number; conversions: number; revenue: number; commissionEarned: number }
  >();

  for (const link of affiliateLinks) {
    totalClicks += link.clicks;
    totalUniqueVisitors += link.uniqueVisitors;
    totalConversions += link.conversions;
    trackedRevenue += link.revenue;
    totalLinkCommission += link.commissionEarned;

    const existing = partnerPerf.get(link.affiliateId) ?? {
      clicks: 0,
      conversions: 0,
      revenue: 0,
      commissionEarned: 0,
    };
    existing.clicks += link.clicks;
    existing.conversions += link.conversions;
    existing.revenue += link.revenue;
    existing.commissionEarned += link.commissionEarned;
    partnerPerf.set(link.affiliateId, existing);
  }

  let approvedOrderCommissions = 0;
  let pendingOrderCommissions = 0;
  let reversedOrderCommissions = 0;

  for (const c of commissions) {
    if (c.source !== 'affiliate') continue;
    if (c.status === 'approved' || c.status === 'paid') {
      approvedOrderCommissions += c.amount;
    } else if (c.status === 'pending') {
      pendingOrderCommissions += c.amount;
    } else if (c.status === 'reversed') {
      reversedOrderCommissions += c.amount;
    }
  }

  let affiliatePayoutsPaid = 0;
  let affiliatePayoutsPending = 0;
  for (const p of payoutRequests) {
    if ((p.source ?? 'affiliate') !== 'affiliate') continue;
    if (p.status === 'paid') {
      affiliatePayoutsPaid += p.amount;
    } else if (isPendingPayoutStatus(p.status) || p.status === 'approved') {
      affiliatePayoutsPending += p.amount;
    }
  }

  const affiliateOrdersCount = orders.filter(
    (o) => Boolean(o.affiliateCode) && o.status !== 'cancelled' && o.status !== 'refunded'
  ).length;

  let topPartner: AffiliateTopPartner | null = null;
  for (const partner of partners) {
    const perf = partnerPerf.get(partner.id);
    if (!perf) continue;
    if (!topPartner || perf.commissionEarned > topPartner.commissionEarned) {
      topPartner = {
        userId: partner.id,
        name: partner.name,
        referralCode: partner.referralCode,
        clicks: perf.clicks,
        conversions: perf.conversions,
        revenue: round2(perf.revenue),
        commissionEarned: round2(perf.commissionEarned),
      };
    }
  }

  const conversionRate = totalClicks > 0 ? round2((totalConversions / totalClicks) * 100) : 0;

  return {
    totalPartners: partners.length,
    approvedPartners,
    pendingPartners,
    suspendedPartners,
    totalLinks: affiliateLinks.length,
    totalClicks,
    totalUniqueVisitors,
    totalConversions,
    conversionRate,
    trackedRevenue: round2(trackedRevenue),
    totalLinkCommission: round2(totalLinkCommission),
    approvedOrderCommissions: round2(approvedOrderCommissions),
    pendingOrderCommissions: round2(pendingOrderCommissions),
    reversedOrderCommissions: round2(reversedOrderCommissions),
    affiliatePayoutsPaid: round2(affiliatePayoutsPaid),
    affiliatePayoutsPending: round2(affiliatePayoutsPending),
    affiliateOrdersCount,
    topPartner,
  };
}

export function queryAffiliatePartners(
  users: User[],
  affiliateLinks: AffiliateLink[],
  commissions: CommissionRecord[],
  settings: StoreSettings,
  params: AffiliatePartnersQueryParams
): PaginatedResult<AffiliatePartnerRow> {
  const q = (params.search ?? '').trim().toLowerCase();
  const status = (params.status ?? 'all').trim();

  const statsByUser = new Map<
    string,
    { linkCount: number; clicks: number; conversions: number; revenue: number; linkComm: number }
  >();

  for (const link of affiliateLinks) {
    const cur = statsByUser.get(link.affiliateId) ?? {
      linkCount: 0,
      clicks: 0,
      conversions: 0,
      revenue: 0,
      linkComm: 0,
    };
    cur.linkCount += 1;
    cur.clicks += link.clicks;
    cur.conversions += link.conversions;
    cur.revenue += link.revenue;
    cur.linkComm += link.commissionEarned;
    statsByUser.set(link.affiliateId, cur);
  }

  const orderCommByUser = new Map<string, number>();
  for (const c of commissions) {
    if (c.source !== 'affiliate' || c.status === 'reversed') continue;
    orderCommByUser.set(c.beneficiaryId, (orderCommByUser.get(c.beneficiaryId) ?? 0) + c.amount);
  }

  const filtered = users.filter((u) => {
    if (u.affiliateStatus === 'none') return false;
    if (status && status !== 'all' && u.affiliateStatus !== status) return false;
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.referralCode.toLowerCase().includes(q)
    );
  });

  const defaultCommissionType = getAffiliateDefaultCommissionType(settings);
  const rows: AffiliatePartnerRow[] = filtered.map((user) => {
    const st = statsByUser.get(user.id);
    const orderComm = orderCommByUser.get(user.id) ?? 0;
    const totalCommission = st && st.linkComm > 0 ? st.linkComm : orderComm;
    const hasOverride = user.affiliateCommissionOverride != null;
    return {
      user,
      effectiveRate: hasOverride ? user.affiliateCommissionOverride! : settings.affiliateDefaultRate,
      effectiveCommissionType: hasOverride
        ? (user.affiliateCommissionType ?? 'percentage')
        : defaultCommissionType,
      linkCount: st?.linkCount ?? 0,
      clicks: st?.clicks ?? 0,
      conversions: st?.conversions ?? 0,
      revenue: round2(st?.revenue ?? 0),
      commissionEarned: round2(totalCommission),
    };
  });

  return paginateSlice(rows, params.page ?? 1, params.pageSize ?? 5);
}

export function queryAffiliateTrackingLinks(
  affiliateLinks: AffiliateLink[],
  users: User[],
  params: AffiliateLinksQueryParams
): PaginatedResult<AffiliateLinkRow> {
  const q = (params.search ?? '').trim().toLowerCase();
  const targetType = (params.targetType ?? 'all').trim();

  const userById = new Map<string, User>();
  for (const u of users) {
    userById.set(u.id, u);
  }

  const enriched: AffiliateLinkRow[] = affiliateLinks.map((link) => {
    const partner = userById.get(link.affiliateId);
    return {
      link,
      partnerName: partner?.name ?? 'Partner',
      partnerCode: partner?.referralCode ?? '—',
      conversionRate: link.clicks > 0 ? round2((link.conversions / link.clicks) * 100) : 0,
    };
  });

  const filtered = enriched.filter((row) => {
    if (targetType && targetType !== 'all' && row.link.targetType !== targetType) return false;
    if (!q) return true;
    return (
      row.link.targetLabel.toLowerCase().includes(q) ||
      row.link.url.toLowerCase().includes(q) ||
      row.link.shortCode.toLowerCase().includes(q) ||
      row.partnerName.toLowerCase().includes(q) ||
      row.partnerCode.toLowerCase().includes(q)
    );
  });

  return paginateSlice(filtered, params.page ?? 1, params.pageSize ?? 5);
}
