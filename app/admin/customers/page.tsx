import React from 'react';
import { AdminCustomersTable } from '@/components/admin/AdminCustomersTable';
import {
  queryAdminCustomers,
  type AdminCustomersQueryParams,
} from '@/lib/customer-table-query';
import { sanitizeUsersForTransport } from '@/lib/security-utils';
import { SEED_ORDERS, SEED_USERS } from '@/lib/seed';

export const dynamic = 'force-dynamic';

type RawSearchParams = Record<string, string | string[] | undefined>;

function firstString(val: string | string[] | undefined): string | undefined {
  return Array.isArray(val) ? val[0] : val;
}

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const sp = await searchParams;

  const initialParams: AdminCustomersQueryParams = {
    page: Math.max(1, Number(firstString(sp.page) ?? '1') || 1),
    pageSize: Math.max(1, Number(firstString(sp.pageSize) ?? '5') || 5),
    search: firstString(sp.search) ?? '',
    role: firstString(sp.role) ?? 'all',
    status: firstString(sp.status) ?? 'all',
  };

  const initialSsrResult = queryAdminCustomers(
    sanitizeUsersForTransport(SEED_USERS),
    SEED_ORDERS,
    initialParams
  );

  return (
    <AdminCustomersTable
      initialParams={initialParams}
      initialSsrResult={initialSsrResult}
    />
  );
}
