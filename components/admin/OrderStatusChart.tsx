'use client';

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { BarChart3, PieChart as PieChartIcon } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMoney } from '@/lib/commission-engine';
import {
  buildOrderStatusDistribution,
  formatShortDateWindow,
  type OrderStatusDistributionDatum,
} from '@/lib/order-analytics';
import type { CurrencyCode, Order } from '@/lib/types';

interface OrderStatusChartProps {
  orders: Order[];
  currency: CurrencyCode;
  days?: number;
}

const emptySubscribe = () => () => {};

interface StatusTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: OrderStatusDistributionDatum }>;
  currency: CurrencyCode;
}

function StatusChartTooltip({ active, payload, currency }: StatusTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 shadow-md text-xs">
      <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
        <span
          aria-hidden="true"
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: item.color }}
        />
        <span>{item.label}</span>
      </div>
      <div className="mt-1.5 space-y-0.5 font-mono tabular-nums text-slate-600 dark:text-slate-300">
        <p>
          {item.count} {item.count === 1 ? 'order' : 'orders'} ({item.percentage}%)
        </p>
        <p className="text-slate-900 dark:text-white font-medium">
          {formatMoney(item.revenue, currency)}
        </p>
      </div>
    </div>
  );
}

export function OrderStatusChart({ orders, currency, days = 30 }: OrderStatusChartProps) {
  const [chartView, setChartView] = useState<'donut' | 'bar'>('donut');
  const [hoveredStatus, setHoveredStatus] = useState<string | null>(null);
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const distribution = useMemo(
    () => buildOrderStatusDistribution(orders, { days }),
    [orders, days]
  );

  const dateRangeLabel = useMemo(
    () => formatShortDateWindow(distribution.windowStartIso, distribution.windowEndIso),
    [distribution.windowStartIso, distribution.windowEndIso]
  );

  return (
    <section
      data-testid="order-status-chart-section"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Orders by Status (Last {days} Days)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {dateRangeLabel} · {distribution.totalOrders}{' '}
            {distribution.totalOrders === 1 ? 'order' : 'orders'} totaling{' '}
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200 font-medium">
              {formatMoney(distribution.totalRevenue, currency)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <div
            role="tablist"
            aria-label="Order status chart display mode"
            className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md"
          >
            <button
              type="button"
              role="tab"
              aria-selected={chartView === 'donut'}
              onClick={() => setChartView('donut')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                chartView === 'donut'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <PieChartIcon className="w-3.5 h-3.5" />
              Donut
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chartView === 'bar'}
              onClick={() => setChartView('bar')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                chartView === 'bar'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Bar
            </button>
          </div>

          <Link
            href="/admin/orders"
            className="text-xs font-medium text-teal-800 dark:text-teal-400 hover:underline whitespace-nowrap"
          >
            Manage orders →
          </Link>
        </div>
      </div>

      {distribution.totalOrders === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            No orders recorded in the last {days} days
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            New storefront and wholesale orders will appear here as soon as they are placed.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Recharts Visualization */}
          <div className="lg:col-span-5 relative h-64 w-full">
            {isClient ? (
              chartView === 'donut' ? (
                <>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={distribution.items}
                        dataKey="count"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={64}
                        outerRadius={96}
                        paddingAngle={2}
                        strokeWidth={0}
                        isAnimationActive={false}
                      >
                        {distribution.items.map((entry) => {
                          const dimmed =
                            hoveredStatus !== null && hoveredStatus !== entry.status;
                          return (
                            <Cell
                              key={entry.status}
                              fill={entry.color}
                              fillOpacity={dimmed ? 0.35 : 1}
                              onMouseEnter={() => setHoveredStatus(entry.status)}
                              onMouseLeave={() => setHoveredStatus(null)}
                            />
                          );
                        })}
                      </Pie>
                      <Tooltip
                        content={<StatusChartTooltip currency={currency} />}
                        wrapperStyle={{ zIndex: 20 }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span
                      data-testid="order-status-chart-total"
                      className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white leading-none"
                    >
                      {distribution.totalOrders}
                    </span>
                    <span className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {distribution.totalOrders === 1 ? 'order' : 'orders'}
                    </span>
                  </div>
                </>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={distribution.items}
                    margin={{ top: 10, right: 12, left: -18, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#e2e8f0"
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                      content={<StatusChartTooltip currency={currency} />}
                    />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}>
                      {distribution.items.map((entry) => {
                        const dimmed =
                          hoveredStatus !== null && hoveredStatus !== entry.status;
                        return (
                          <Cell
                            key={entry.status}
                            fill={entry.color}
                            fillOpacity={dimmed ? 0.35 : 1}
                            onMouseEnter={() => setHoveredStatus(entry.status)}
                            onMouseLeave={() => setHoveredStatus(null)}
                          />
                        );
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )
            ) : (
              <div className="h-full w-full rounded-md bg-slate-50 dark:bg-slate-800/40 animate-pulse" />
            )}
          </div>

          {/* Status Distribution Breakdown */}
          <div
            data-testid="order-status-breakdown"
            className="lg:col-span-7 divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-md overflow-hidden"
          >
            {distribution.items.map((item) => {
              const isHighlighted = hoveredStatus === item.status;
              return (
                <div
                  key={item.status}
                  onMouseEnter={() => setHoveredStatus(item.status)}
                  onMouseLeave={() => setHoveredStatus(null)}
                  className={`px-4 py-3 flex items-center justify-between gap-4 transition-colors ${
                    isHighlighted
                      ? 'bg-slate-50 dark:bg-slate-800/60'
                      : 'bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                          {item.label}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {item.count} {item.count === 1 ? 'order' : 'orders'} · {item.percentage}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.max(3, item.percentage)}%`,
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap shrink-0 w-28 text-right">
                    {formatMoney(item.revenue, currency)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
