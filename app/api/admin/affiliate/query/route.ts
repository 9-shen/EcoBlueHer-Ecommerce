import { NextRequest, NextResponse } from 'next/server';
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
import type {
  AffiliateLink,
  CommissionRecord,
  Order,
  PayoutRequest,
  StoreSettings,
  User,
} from '@/lib/types';

interface AffiliateDatasetPayload {
  users?: User[];
  affiliateLinks?: AffiliateLink[];
  commissions?: CommissionRecord[];
  payoutRequests?: PayoutRequest[];
  orders?: Order[];
  settings?: StoreSettings;
}

function runAffiliateQuery(
  partnersQuery: AffiliatePartnersQueryParams,
  linksQuery: AffiliateLinksQueryParams,
  dataset?: AffiliateDatasetPayload
) {
  const rawUsers = Array.isArray(dataset?.users) ? dataset.users : SEED_USERS;
  const users = sanitizeUsersForTransport(rawUsers);
  const affiliateLinks = Array.isArray(dataset?.affiliateLinks)
    ? dataset.affiliateLinks
    : SEED_AFFILIATE_LINKS;
  const commissions = Array.isArray(dataset?.commissions)
    ? dataset.commissions
    : buildSeedCommissions();
  const payoutRequests = Array.isArray(dataset?.payoutRequests)
    ? dataset.payoutRequests
    : SEED_PAYOUT_REQUESTS;
  const orders = Array.isArray(dataset?.orders) ? dataset.orders : SEED_ORDERS;
  const settings = dataset?.settings ?? SEED_SETTINGS;

  const stats = calculateAffiliateProgramStats({
    users,
    affiliateLinks,
    commissions,
    payoutRequests,
    orders,
  });
  const partners = queryAffiliatePartners(users, affiliateLinks, commissions, settings, partnersQuery);
  const links = queryAffiliateTrackingLinks(affiliateLinks, users, linksQuery);

  return { stats, partners, links };
}

export async function GET(req: NextRequest) {
  const sp = new URL(req.url).searchParams;
  const payload = runAffiliateQuery(
    {
      page: Math.max(1, Number(sp.get('partnersPage') ?? '1') || 1),
      pageSize: Math.max(1, Number(sp.get('partnersPageSize') ?? '5') || 5),
      search: sp.get('partnersSearch') ?? '',
      status: sp.get('partnersStatus') ?? 'all',
    },
    {
      page: Math.max(1, Number(sp.get('linksPage') ?? '1') || 1),
      pageSize: Math.max(1, Number(sp.get('linksPageSize') ?? '5') || 5),
      search: sp.get('linksSearch') ?? '',
      targetType: sp.get('linksType') ?? 'all',
    }
  );
  return NextResponse.json(payload);
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      partnersQuery?: AffiliatePartnersQueryParams;
      linksQuery?: AffiliateLinksQueryParams;
      dataset?: AffiliateDatasetPayload;
    };
    const payload = runAffiliateQuery(
      body.partnersQuery ?? {},
      body.linksQuery ?? {},
      body.dataset
    );
    return NextResponse.json(payload);
  } catch {
    return NextResponse.json({ error: 'Invalid affiliate query request' }, { status: 400 });
  }
}
