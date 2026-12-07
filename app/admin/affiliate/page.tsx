import React from 'react';
import { AdminAffiliateDashboard } from '@/components/admin/AdminAffiliateDashboard';
import {
  calculateAffiliateProgramStats,
  queryAffiliatePartners,
  queryAffiliateTrackingLinks,
  type AffiliateLinksQueryParams,
  type AffiliatePartnersQueryParams,
} from '@/lib/affiliate-stats';
import {
  buildSeedCommissions,
  SEED_AFFILIATE_LINKS,
  SEED_ORDERS,
  SEED_PAYOUT_REQUESTS,
  SEED_SETTINGS,
  SEED_USERS,
} from '@/lib/seed';
import { sanitizeUsersForTransport } from '@/lib/security-utils';

export const dynamic = 'force-dynamic';

type RawSearchParams = Record<string, string | string[] | undefined>;

function firstString(val: string | string[] | undefined): string | undefined {
  return Array.isArray(val) ? val[0] : val;
}

export default async function AdminAffiliatePage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const sp = await searchParams;

  const initialPartnersParams: AffiliatePartnersQueryParams = {
    page: Math.max(1, Number(firstString(sp.partnersPage) ?? '1') || 1),
    pageSize: Math.max(1, Number(firstString(sp.partnersPageSize) ?? '5') || 5),
    search: firstString(sp.partnersSearch) ?? '',
    status: firstString(sp.partnersStatus) ?? 'all',
  };

  const initialLinksParams: AffiliateLinksQueryParams = {
    page: Math.max(1, Number(firstString(sp.linksPage) ?? '1') || 1),
    pageSize: Math.max(1, Number(firstString(sp.linksPageSize) ?? '5') || 5),
    search: firstString(sp.linksSearch) ?? '',
    targetType: firstString(sp.linksType) ?? 'all',
  };

  const commissions = buildSeedCommissions();
  const safeUsers = sanitizeUsersForTransport(SEED_USERS);

  const initialSsrStats = calculateAffiliateProgramStats({
    users: safeUsers,
    affiliateLinks: SEED_AFFILIATE_LINKS,
    commissions,
    payoutRequests: SEED_PAYOUT_REQUESTS,
    orders: SEED_ORDERS,
  });

  const initialSsrPartners = queryAffiliatePartners(
    safeUsers,
    SEED_AFFILIATE_LINKS,
    commissions,
    SEED_SETTINGS,
    initialPartnersParams
  );

  const initialSsrLinks = queryAffiliateTrackingLinks(
    SEED_AFFILIATE_LINKS,
    safeUsers,
    initialLinksParams
  );

  return (
    <AdminAffiliateDashboard
      initialPartnersParams={initialPartnersParams}
      initialLinksParams={initialLinksParams}
      initialSsrStats={initialSsrStats}
      initialSsrPartners={initialSsrPartners}
      initialSsrLinks={initialSsrLinks}
    />
  );
}
