import { NextRequest, NextResponse } from 'next/server';
import { buildCustomerDossier } from '@/lib/admin-customer';
import {
  executeCustomerTabQuery,
  normalizeCustomerTab,
  type MlmSubView,
  type TableQueryParams,
} from '@/lib/customer-table-query';
import {
  buildSeedCommissions,
  SEED_AFFILIATE_LINKS,
  SEED_MLM_LEVELS,
  SEED_ORDERS,
  SEED_PAYOUT_REQUESTS,
  SEED_SETTINGS,
  SEED_USERS,
  SEED_WALLET_TRANSACTIONS,
} from '@/lib/seed';
import { sanitizeUsersForTransport } from '@/lib/security-utils';
import type {
  AffiliateLink,
  CommissionRecord,
  MlmLevel,
  Order,
  PayoutRequest,
  StoreSettings,
  User,
  WalletTransaction,
} from '@/lib/types';

interface ServerDatasetPayload {
  users?: User[];
  orders?: Order[];
  commissions?: CommissionRecord[];
  affiliateLinks?: AffiliateLink[];
  walletTransactions?: WalletTransaction[];
  payoutRequests?: PayoutRequest[];
  mlmLevels?: MlmLevel[];
  settings?: StoreSettings;
}

function parseQueryParamsFromUrl(url: URL): {
  tab: ReturnType<typeof normalizeCustomerTab>;
  query: TableQueryParams;
} {
  const sp = url.searchParams;
  const tab = normalizeCustomerTab(sp.get('tab'));
  const page = Number(sp.get('page') ?? '1') || 1;
  const pageSize = Number(sp.get('pageSize') ?? '5') || 5;
  const mlmSubView: MlmSubView =
    sp.get('mlmSubView') === 'commissions' ? 'commissions' : 'downline';

  return {
    tab,
    query: {
      page,
      pageSize,
      search: sp.get('search') ?? '',
      status: sp.get('status') ?? 'all',
      paymentMethod: sp.get('paymentMethod') ?? 'all',
      rateType: sp.get('rateType') ?? 'all',
      level: sp.get('level') ?? 'all',
      txType: sp.get('txType') ?? 'all',
      payoutSource: sp.get('payoutSource') ?? 'all',
      mlmSubView,
    },
  };
}

function runServerQuery(
  customerId: string,
  tabRaw: string | undefined,
  query: TableQueryParams,
  dataset?: ServerDatasetPayload
) {
  const rawUsers = Array.isArray(dataset?.users) ? dataset.users : SEED_USERS;
  const users = sanitizeUsersForTransport(rawUsers);
  const orders = Array.isArray(dataset?.orders) ? dataset.orders : SEED_ORDERS;
  const commissions = Array.isArray(dataset?.commissions)
    ? dataset.commissions
    : buildSeedCommissions();
  const affiliateLinks = Array.isArray(dataset?.affiliateLinks)
    ? dataset.affiliateLinks
    : SEED_AFFILIATE_LINKS;
  const walletTransactions = Array.isArray(dataset?.walletTransactions)
    ? dataset.walletTransactions
    : SEED_WALLET_TRANSACTIONS;
  const payoutRequests = Array.isArray(dataset?.payoutRequests)
    ? dataset.payoutRequests
    : SEED_PAYOUT_REQUESTS;
  const mlmLevels = Array.isArray(dataset?.mlmLevels) ? dataset.mlmLevels : SEED_MLM_LEVELS;
  const settings = dataset?.settings ?? SEED_SETTINGS;

  const dossier = buildCustomerDossier({
    userId: customerId,
    users,
    orders,
    commissions,
    affiliateLinks,
    walletTransactions,
    payoutRequests,
    mlmLevels,
    settings,
  });

  if (!dossier) return null;

  const tab = normalizeCustomerTab(tabRaw);
  const result = executeCustomerTabQuery(dossier, tab, query);

  return {
    dossier,
    result,
  };
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { tab, query } = parseQueryParamsFromUrl(new URL(req.url));
  const payload = runServerQuery(id, tab, query);

  if (!payload) {
    return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
  }

  return NextResponse.json(payload);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const body = (await req.json()) as {
      tab?: string;
      query?: TableQueryParams;
      dataset?: ServerDatasetPayload;
    };
    const payload = runServerQuery(id, body.tab, body.query ?? {}, body.dataset);

    if (!payload) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
    }

    return NextResponse.json(payload);
  } catch {
    return NextResponse.json({ error: 'Invalid query request body' }, { status: 400 });
  }
}
