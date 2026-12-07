import React from 'react';
import { AdminCustomerDetailView } from '@/components/admin/AdminCustomerDetailView';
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

export const dynamic = 'force-dynamic';

type RawSearchParams = Record<string, string | string[] | undefined>;

function firstString(val: string | string[] | undefined): string | undefined {
  return Array.isArray(val) ? val[0] : val;
}

export default async function AdminCustomerDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { id } = await params;
  const sp = await searchParams;

  const initialTab = normalizeCustomerTab(firstString(sp.tab));
  const initialMlmSubView: MlmSubView =
    firstString(sp.mlmSubView) === 'commissions' ? 'commissions' : 'downline';

  const initialParams: TableQueryParams = {
    page: Math.max(1, Number(firstString(sp.page) ?? '1') || 1),
    pageSize: Math.max(1, Number(firstString(sp.pageSize) ?? '5') || 5),
    search: firstString(sp.search) ?? '',
    status: firstString(sp.status) ?? 'all',
    paymentMethod: firstString(sp.paymentMethod) ?? 'all',
    rateType: firstString(sp.rateType) ?? 'all',
    level: firstString(sp.level) ?? 'all',
    txType: firstString(sp.txType) ?? 'all',
    payoutSource: firstString(sp.payoutSource) ?? 'all',
    mlmSubView: initialMlmSubView,
  };

  // True Server-Side Rendering (SSR) of the initial dossier & paginated table slice
  const initialSsrDossier = buildCustomerDossier({
    userId: id,
    users: sanitizeUsersForTransport(SEED_USERS),
    orders: SEED_ORDERS,
    commissions: buildSeedCommissions(),
    affiliateLinks: SEED_AFFILIATE_LINKS,
    walletTransactions: SEED_WALLET_TRANSACTIONS,
    payoutRequests: SEED_PAYOUT_REQUESTS,
    mlmLevels: SEED_MLM_LEVELS,
    settings: SEED_SETTINGS,
  });

  const initialSsrQuery = initialSsrDossier
    ? executeCustomerTabQuery(initialSsrDossier, initialTab, initialParams)
    : null;

  return (
    <AdminCustomerDetailView
      customerId={id}
      initialTab={initialTab}
      initialParams={initialParams}
      initialSsrDossier={initialSsrDossier}
      initialSsrQuery={initialSsrQuery}
    />
  );
}
