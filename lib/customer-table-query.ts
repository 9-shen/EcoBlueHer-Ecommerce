import type {
  CommissionRecord,
  Order,
  PayoutRequest,
  User,
  UserRole,
  WalletTransaction,
} from './types';
import type { CustomerDossier, CustomerDownlineEntry } from './admin-customer';

export type CustomerProfileTab =
  | 'overview'
  | 'orders'
  | 'affiliate'
  | 'mlm'
  | 'wallet'
  | 'payouts';

export type MlmSubView = 'downline' | 'commissions';

export const CUSTOMER_PROFILE_TABS: CustomerProfileTab[] = [
  'overview',
  'orders',
  'affiliate',
  'mlm',
  'wallet',
  'payouts',
];

export function normalizeCustomerTab(raw: string | null | undefined): CustomerProfileTab {
  if (raw && (CUSTOMER_PROFILE_TABS as string[]).includes(raw)) {
    return raw as CustomerProfileTab;
  }
  return 'overview';
}

export interface TableQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  paymentMethod?: string;
  rateType?: string;
  level?: string;
  txType?: string;
  payoutSource?: string;
  mlmSubView?: MlmSubView;
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
}

export function paginateSlice<T>(
  rows: T[],
  requestedPage = 1,
  requestedPageSize = 5
): PaginatedResult<T> {
  const pageSize = Math.max(1, Math.min(100, Math.floor(requestedPageSize) || 5));
  const totalItems = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.max(1, Math.min(totalPages, Math.floor(requestedPage) || 1));
  const start = (page - 1) * pageSize;
  const items = rows.slice(start, start + pageSize);

  return {
    items,
    page,
    pageSize,
    totalItems,
    totalPages,
    startIndex: totalItems === 0 ? 0 : start + 1,
    endIndex: totalItems === 0 ? 0 : start + items.length,
  };
}

export function queryCustomerOrders(
  orders: Order[],
  params: TableQueryParams
): PaginatedResult<Order> {
  const q = (params.search ?? '').trim().toLowerCase();
  const status = (params.status ?? 'all').trim();
  const paymentMethod = (params.paymentMethod ?? 'all').trim();

  const filtered = orders.filter((ord) => {
    if (status && status !== 'all' && ord.status !== status) return false;
    if (paymentMethod && paymentMethod !== 'all' && ord.paymentMethod !== paymentMethod) {
      return false;
    }
    if (!q) return true;
    const itemsText = ord.items.map((it) => `${it.title} ${it.sku}`).join(' ').toLowerCase();
    return (
      ord.number.toLowerCase().includes(q) ||
      itemsText.includes(q) ||
      (ord.affiliateCode?.toLowerCase().includes(q) ?? false)
    );
  });

  return paginateSlice(filtered, params.page, params.pageSize);
}

export function queryCustomerAffiliateCommissions(
  commissions: CommissionRecord[],
  params: TableQueryParams
): PaginatedResult<CommissionRecord> {
  const q = (params.search ?? '').trim().toLowerCase();
  const status = (params.status ?? 'all').trim();
  const rateType = (params.rateType ?? 'all').trim();

  const filtered = commissions.filter((c) => {
    if (status && status !== 'all' && c.status !== status) return false;
    if (rateType && rateType !== 'all' && c.type !== rateType) return false;
    if (!q) return true;
    return (
      c.orderNumber.toLowerCase().includes(q) ||
      c.policyApplied.toLowerCase().includes(q)
    );
  });

  return paginateSlice(filtered, params.page, params.pageSize);
}

export function queryCustomerDownline(
  downline: CustomerDownlineEntry[],
  params: TableQueryParams
): PaginatedResult<CustomerDownlineEntry> {
  const q = (params.search ?? '').trim().toLowerCase();
  const levelFilter = (params.level ?? 'all').trim();

  const filtered = downline.filter((member) => {
    if (levelFilter && levelFilter !== 'all') {
      if (levelFilter === '3+') {
        if (member.level < 3) return false;
      } else if (String(member.level) !== levelFilter) {
        return false;
      }
    }
    if (!q) return true;
    return (
      member.user.name.toLowerCase().includes(q) ||
      member.user.email.toLowerCase().includes(q) ||
      member.user.referralCode.toLowerCase().includes(q) ||
      member.sponsorName.toLowerCase().includes(q)
    );
  });

  return paginateSlice(filtered, params.page, params.pageSize);
}

export function queryCustomerMlmCommissions(
  commissions: CommissionRecord[],
  params: TableQueryParams
): PaginatedResult<CommissionRecord> {
  const q = (params.search ?? '').trim().toLowerCase();
  const status = (params.status ?? 'all').trim();
  const levelFilter = (params.level ?? 'all').trim();

  const filtered = commissions.filter((c) => {
    if (status && status !== 'all' && c.status !== status) return false;
    if (levelFilter && levelFilter !== 'all') {
      if (levelFilter === '3+') {
        if ((c.level ?? 0) < 3) return false;
      } else if (String(c.level ?? '') !== levelFilter) {
        return false;
      }
    }
    if (!q) return true;
    return (
      c.orderNumber.toLowerCase().includes(q) ||
      c.policyApplied.toLowerCase().includes(q)
    );
  });

  return paginateSlice(filtered, params.page, params.pageSize);
}

export function queryCustomerWallet(
  transactions: WalletTransaction[],
  params: TableQueryParams
): PaginatedResult<WalletTransaction> {
  const q = (params.search ?? '').trim().toLowerCase();
  const txType = (params.txType ?? 'all').trim();

  const filtered = transactions.filter((tx) => {
    if (txType && txType !== 'all' && tx.type !== txType) return false;
    if (!q) return true;
    return (
      tx.description.toLowerCase().includes(q) ||
      tx.referenceId.toLowerCase().includes(q)
    );
  });

  return paginateSlice(filtered, params.page, params.pageSize);
}

export function queryCustomerPayouts(
  payouts: PayoutRequest[],
  params: TableQueryParams
): PaginatedResult<PayoutRequest> {
  const q = (params.search ?? '').trim().toLowerCase();
  const status = (params.status ?? 'all').trim();
  const payoutSource = (params.payoutSource ?? 'all').trim();

  const filtered = payouts.filter((p) => {
    if (status && status !== 'all') {
      if (status === 'pending' || status === 'requested') {
        if (p.status !== 'pending' && p.status !== 'requested') return false;
      } else if (status === 'declined' || status === 'rejected') {
        if (p.status !== 'declined' && p.status !== 'rejected') return false;
      } else if (p.status !== status) {
        return false;
      }
    }
    if (payoutSource && payoutSource !== 'all' && (p.source ?? 'affiliate') !== payoutSource) {
      return false;
    }
    if (!q) return true;
    return (
      p.accountDetails.toLowerCase().includes(q) ||
      p.method.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q)
    );
  });

  return paginateSlice(filtered, params.page, params.pageSize);
}

export interface CustomerTabQueryResponse {
  tab: CustomerProfileTab;
  mlmSubView: MlmSubView;
  orders: PaginatedResult<Order>;
  affiliateCommissions: PaginatedResult<CommissionRecord>;
  downlineMembers: PaginatedResult<CustomerDownlineEntry>;
  mlmCommissions: PaginatedResult<CommissionRecord>;
  walletTransactions: PaginatedResult<WalletTransaction>;
  payoutRequests: PaginatedResult<PayoutRequest>;
}

export function executeCustomerTabQuery(
  dossier: CustomerDossier,
  tab: CustomerProfileTab,
  params: TableQueryParams
): CustomerTabQueryResponse {
  const mlmSubView: MlmSubView = params.mlmSubView === 'commissions' ? 'commissions' : 'downline';

  return {
    tab,
    mlmSubView,
    orders:
      tab === 'orders'
        ? queryCustomerOrders(dossier.orders, params)
        : paginateSlice(dossier.orders, 1, params.pageSize ?? 5),
    affiliateCommissions:
      tab === 'affiliate'
        ? queryCustomerAffiliateCommissions(dossier.affiliateCommissions, params)
        : paginateSlice(dossier.affiliateCommissions, 1, params.pageSize ?? 5),
    downlineMembers:
      tab === 'mlm' && mlmSubView === 'downline'
        ? queryCustomerDownline(dossier.downlineMembers, params)
        : paginateSlice(dossier.downlineMembers, 1, params.pageSize ?? 5),
    mlmCommissions:
      tab === 'mlm' && mlmSubView === 'commissions'
        ? queryCustomerMlmCommissions(dossier.mlmCommissions, params)
        : paginateSlice(dossier.mlmCommissions, 1, params.pageSize ?? 5),
    walletTransactions:
      tab === 'wallet'
        ? queryCustomerWallet(dossier.walletTransactions, params)
        : paginateSlice(dossier.walletTransactions, 1, params.pageSize ?? 5),
    payoutRequests:
      tab === 'payouts'
        ? queryCustomerPayouts(dossier.payoutRequests, params)
        : paginateSlice(dossier.payoutRequests, 1, params.pageSize ?? 5),
  };
}

export interface AdminCustomersQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  role?: 'all' | UserRole | string;
  status?: 'all' | 'active' | 'suspended' | string;
}

export interface AdminCustomerListRow {
  user: User;
  sponsorName: string | null;
  sponsorId: string | null;
  orderCount: number;
}

export function queryAdminCustomers(
  users: User[],
  orders: Order[],
  params: AdminCustomersQueryParams
): PaginatedResult<AdminCustomerListRow> {
  const q = (params.search ?? '').trim().toLowerCase();
  const role = (params.role ?? 'all').trim();
  const status = (params.status ?? 'all').trim();

  const userById = new Map<string, User>();
  for (const u of users) {
    userById.set(u.id, u);
  }

  const orderCountByUser = new Map<string, number>();
  for (const ord of orders) {
    if (!ord.userId) continue;
    orderCountByUser.set(ord.userId, (orderCountByUser.get(ord.userId) ?? 0) + 1);
  }

  const filtered = users.filter((u) => {
    if (role && role !== 'all' && u.role !== role) return false;
    if (status && status !== 'all' && u.status !== status) return false;
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.phone.toLowerCase().includes(q) ||
      u.referralCode.toLowerCase().includes(q)
    );
  });

  const enriched: AdminCustomerListRow[] = filtered.map((user) => {
    const sponsor = user.sponsorId ? userById.get(user.sponsorId) : undefined;
    return {
      user,
      sponsorName: sponsor ? sponsor.name : null,
      sponsorId: sponsor ? sponsor.id : null,
      orderCount: orderCountByUser.get(user.id) ?? 0,
    };
  });

  return paginateSlice(enriched, params.page ?? 1, params.pageSize ?? 5);
}

