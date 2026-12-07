import { paginateSlice, type PaginatedResult } from './customer-table-query';
import { filterOrdersByTab, type OrderFilterTab } from './order-status';
import { isDeclinedPayoutStatus, isPendingPayoutStatus } from './payout-preferences';
import type {
  AffiliateLink,
  CommissionRecord,
  MlmTreeNode,
  Order,
  PayoutRequest,
  WalletTransaction,
} from './types';

export interface AccountOrdersQuery {
  search?: string;
  statusTab?: OrderFilterTab;
  status?: string;
  paymentMethod?: string;
  page?: number;
  pageSize?: number;
}

export function queryAccountOrders(
  orders: Order[],
  query: AccountOrdersQuery = {}
): PaginatedResult<Order> {
  const {
    search = '',
    statusTab = 'all',
    status = 'all',
    paymentMethod = 'all',
    page = 1,
    pageSize = 5,
  } = query;

  let filtered = statusTab !== 'all' ? filterOrdersByTab(orders, statusTab) : orders;

  if (status !== 'all') {
    filtered = filtered.filter((o) => o.status === status);
  }
  if (paymentMethod !== 'all') {
    filtered = filtered.filter((o) => o.paymentMethod === paymentMethod);
  }

  const q = search.trim().toLowerCase();
  if (q) {
    filtered = filtered.filter(
      (o) =>
        o.number.toLowerCase().includes(q) ||
        o.status.toLowerCase().includes(q) ||
        o.paymentMethod.toLowerCase().includes(q) ||
        o.items.some((it) => it.title.toLowerCase().includes(q))
    );
  }

  return paginateSlice(filtered, page, pageSize);
}

export interface AccountTrackingLinksQuery {
  search?: string;
  targetType?: 'all' | 'home' | 'category' | 'product';
  activity?: 'all' | 'with_clicks' | 'with_conversions';
  page?: number;
  pageSize?: number;
}

export function queryAccountTrackingLinks(
  links: AffiliateLink[],
  query: AccountTrackingLinksQuery = {}
): PaginatedResult<AffiliateLink> {
  const {
    search = '',
    targetType = 'all',
    activity = 'all',
    page = 1,
    pageSize = 5,
  } = query;

  let filtered = links;

  if (targetType !== 'all') {
    filtered = filtered.filter((l) => l.targetType === targetType);
  }
  if (activity === 'with_clicks') {
    filtered = filtered.filter((l) => l.clicks > 0);
  } else if (activity === 'with_conversions') {
    filtered = filtered.filter((l) => l.conversions > 0);
  }

  const q = search.trim().toLowerCase();
  if (q) {
    filtered = filtered.filter(
      (l) =>
        l.targetLabel.toLowerCase().includes(q) ||
        l.url.toLowerCase().includes(q) ||
        l.shortCode.toLowerCase().includes(q) ||
        l.targetType.toLowerCase().includes(q)
    );
  }

  return paginateSlice(filtered, page, pageSize);
}

export interface AccountPayoutsQuery {
  search?: string;
  status?: string;
  method?: string;
  source?: 'all' | 'affiliate' | 'mlm' | 'cashback';
  page?: number;
  pageSize?: number;
}

export function queryAccountPayouts(
  payouts: PayoutRequest[],
  query: AccountPayoutsQuery = {}
): PaginatedResult<PayoutRequest> {
  const {
    search = '',
    status = 'all',
    method = 'all',
    source = 'all',
    page = 1,
    pageSize = 5,
  } = query;

  let filtered = payouts;

  if (source !== 'all') {
    filtered = filtered.filter((p) => (p.source ?? 'affiliate') === source);
  }

  if (status !== 'all') {
    if (status === 'pending') {
      filtered = filtered.filter((p) => isPendingPayoutStatus(p.status));
    } else if (status === 'declined') {
      filtered = filtered.filter((p) => isDeclinedPayoutStatus(p.status));
    } else {
      filtered = filtered.filter((p) => p.status === status);
    }
  }

  if (method !== 'all') {
    if (method === 'wire_transfer') {
      filtered = filtered.filter((p) => p.method === 'wire_transfer' || p.method === 'bank_transfer');
    } else {
      filtered = filtered.filter((p) => p.method === method);
    }
  }

  const q = search.trim().toLowerCase();
  if (q) {
    filtered = filtered.filter(
      (p) =>
        p.accountDetails.toLowerCase().includes(q) ||
        p.method.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.status.toLowerCase().includes(q)
    );
  }

  return paginateSlice(filtered, page, pageSize);
}

export interface AccountCommissionsQuery {
  search?: string;
  status?: string;
  source?: 'all' | 'affiliate' | 'mlm';
  level?: string;
  rateType?: string;
  page?: number;
  pageSize?: number;
}

export function queryAccountCommissions(
  commissions: CommissionRecord[],
  query: AccountCommissionsQuery = {}
): PaginatedResult<CommissionRecord> {
  const {
    search = '',
    status = 'all',
    source = 'all',
    level = 'all',
    rateType = 'all',
    page = 1,
    pageSize = 5,
  } = query;

  let filtered = commissions;

  if (source !== 'all') {
    filtered = filtered.filter((c) => c.source === source);
  }
  if (status !== 'all') {
    filtered = filtered.filter((c) => c.status === status);
  }
  if (rateType !== 'all') {
    filtered = filtered.filter((c) => c.type === rateType);
  }
  if (level !== 'all') {
    if (level === '3+') {
      filtered = filtered.filter((c) => (c.level ?? 0) >= 3);
    } else {
      filtered = filtered.filter((c) => String(c.level ?? '') === level);
    }
  }

  const q = search.trim().toLowerCase();
  if (q) {
    filtered = filtered.filter(
      (c) =>
        c.orderNumber.toLowerCase().includes(q) ||
        c.status.toLowerCase().includes(q) ||
        c.source.toLowerCase().includes(q)
    );
  }

  return paginateSlice(filtered, page, pageSize);
}

export interface AccountWalletQuery {
  search?: string;
  txType?: string;
  page?: number;
  pageSize?: number;
}

export function queryAccountWalletTransactions(
  transactions: WalletTransaction[],
  query: AccountWalletQuery = {}
): PaginatedResult<WalletTransaction> {
  const { search = '', txType = 'all', page = 1, pageSize = 5 } = query;

  let filtered = transactions;

  if (txType !== 'all') {
    filtered = filtered.filter((tx) => tx.type === txType);
  }

  const q = search.trim().toLowerCase();
  if (q) {
    filtered = filtered.filter(
      (tx) =>
        tx.description.toLowerCase().includes(q) ||
        tx.referenceId.toLowerCase().includes(q) ||
        tx.type.toLowerCase().includes(q)
    );
  }

  return paginateSlice(filtered, page, pageSize);
}

export interface NetworkTableQuery {
  search?: string;
  level?: string;
  affiliateStatus?: string;
  page?: number;
  pageSize?: number;
}

export function queryNetworkTableNodes(
  nodes: MlmTreeNode[],
  query: NetworkTableQuery = {}
): PaginatedResult<MlmTreeNode> {
  const {
    search = '',
    level = 'all',
    affiliateStatus = 'all',
    page = 1,
    pageSize = 5,
  } = query;

  const q = search.trim().toLowerCase();
  const filtered = nodes.filter((n) => {
    if (level !== 'all' && n.level !== Number(level)) return false;
    if (affiliateStatus !== 'all' && n.user.affiliateStatus !== affiliateStatus) return false;
    if (!q) return true;
    return (
      n.user.name.toLowerCase().includes(q) ||
      n.user.email.toLowerCase().includes(q) ||
      n.user.referralCode.toLowerCase().includes(q)
    );
  });

  return paginateSlice(filtered, page, pageSize);
}
