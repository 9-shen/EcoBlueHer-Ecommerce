import { NextRequest, NextResponse } from 'next/server';
import {
  queryAdminCustomers,
  type AdminCustomersQueryParams,
} from '@/lib/customer-table-query';
import { sanitizeUsersForTransport } from '@/lib/security-utils';
import { SEED_ORDERS, SEED_USERS } from '@/lib/seed';
import type { Order, User } from '@/lib/types';

interface CustomersDatasetPayload {
  users?: User[];
  orders?: Order[];
}

function parseQueryFromUrl(url: URL): AdminCustomersQueryParams {
  const sp = url.searchParams;
  return {
    page: Math.max(1, Number(sp.get('page') ?? '1') || 1),
    pageSize: Math.max(1, Number(sp.get('pageSize') ?? '5') || 5),
    search: sp.get('search') ?? '',
    role: sp.get('role') ?? 'all',
    status: sp.get('status') ?? 'all',
  };
}

export async function GET(req: NextRequest) {
  const params = parseQueryFromUrl(new URL(req.url));
  const result = queryAdminCustomers(sanitizeUsersForTransport(SEED_USERS), SEED_ORDERS, params);
  return NextResponse.json({ result });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      query?: AdminCustomersQueryParams;
      dataset?: CustomersDatasetPayload;
    };
    const rawUsers = Array.isArray(body.dataset?.users) ? body.dataset.users : SEED_USERS;
    const users = sanitizeUsersForTransport(rawUsers);
    const orders = Array.isArray(body.dataset?.orders) ? body.dataset.orders : SEED_ORDERS;
    const result = queryAdminCustomers(users, orders, body.query ?? {});
    return NextResponse.json({ result });
  } catch {
    return NextResponse.json({ error: 'Invalid query request body' }, { status: 400 });
  }
}
