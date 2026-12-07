'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Package, Plus, Trash2 } from 'lucide-react';
import { MlmTreeVisualizer } from '@/components/MlmTreeVisualizer';
import { SearchableCombobox } from '@/components/ui/SearchableCombobox';
import {
  buildMlmTree,
  formatMoney,
  getEffectiveProductPrice,
  simulateProductDownlineCommissions,
} from '@/lib/commission-engine';
import type { ComboboxOption } from '@/lib/searchable-combobox';
import { useApp } from '@/lib/store';
import type { CommissionProgramPolicy, MlmLevel } from '@/lib/types';

export default function AdminReferralNetworkPage() {
  const { state, currency, saveMlmLevels, updateSettings } = useApp();

  const [levels, setLevels] = useState<MlmLevel[]>(state.mlmLevels);
  const [policy, setPolicy] = useState<CommissionProgramPolicy>(state.settings.programPolicy);
  const [minOrder, setMinOrder] = useState(String(state.settings.mlmMinOrderAmount));
  const [selectedRootId, setSelectedRootId] = useState('u-admin');

  // Product Purchase Commission Simulator state
  const publishedProducts = useMemo(
    () => state.products.filter((p) => p.status === 'published'),
    [state.products]
  );
  const [simProductId, setSimProductId] = useState<string>(
    () => state.products[0]?.id ?? ''
  );
  const [simQty, setSimQty] = useState<string>('1');
  const [simBuyerId, setSimBuyerId] = useState<string>(() => {
    const deepBuyer = state.users.find((u) => u.id === 'u-driss') ?? state.users.find((u) => u.sponsorId);
    return deepBuyer?.id ?? 'generic';
  });

  const handleAddLevel = () => {
    const nextNum = levels.length + 1;
    setLevels([
      ...levels,
      { id: `mlm-l${Date.now()}`, level: nextNum, type: 'percentage', value: 0.5, active: true },
    ]);
  };

  const handleUpdateLevel = (idx: number, patch: Partial<MlmLevel>) => {
    setLevels((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  const handleRemoveLevel = (idx: number) => {
    setLevels((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    saveMlmLevels(levels);
    updateSettings({
      programPolicy: policy,
      mlmMinOrderAmount: Math.max(0, Number(minOrder) || 0),
    });
  };

  const fullTree = useMemo(
    () =>
      buildMlmTree({
        rootUserId: selectedRootId,
        users: state.users,
        orders: state.orders,
        commissions: state.commissions,
        maxDepth: Math.max(5, levels.length + 1),
      }),
    [selectedRootId, state.users, state.orders, state.commissions, levels.length]
  );

  const selectedProduct = useMemo(
    () =>
      state.products.find((p) => p.id === simProductId) ??
      publishedProducts[0] ??
      state.products[0] ??
      null,
    [state.products, publishedProducts, simProductId]
  );

  const simulation = useMemo(
    () =>
      simulateProductDownlineCommissions({
        product: selectedProduct,
        quantity: Math.max(1, Number(simQty) || 1),
        buyerId: simBuyerId === 'generic' ? null : simBuyerId,
        users: state.users,
        levels,
        minOrderAmount: Math.max(0, Number(minOrder) || 0),
      }),
    [selectedProduct, simQty, simBuyerId, state.users, levels, minOrder]
  );

  const downlineBuyers = useMemo(
    () => state.users.filter((u) => Boolean(u.sponsorId)),
    [state.users]
  );

  const productOptions = useMemo<ComboboxOption[]>(
    () =>
      state.products.map((prod) => ({
        value: prod.id,
        label: prod.title,
        subtitle: `SKU ${prod.sku}`,
        meta: formatMoney(getEffectiveProductPrice(prod), currency),
        badge: prod.mlmExcluded ? 'Excluded' : undefined,
        keywords: [prod.slug, prod.sku],
      })),
    [state.products, currency]
  );

  const downlineBuyerOptions = useMemo<ComboboxOption[]>(
    () => [
      ...downlineBuyers.map((u) => ({
        value: u.id,
        label: u.name,
        subtitle: u.email,
        meta: u.referralCode,
        keywords: [u.phone],
      })),
      {
        value: 'generic',
        label: 'Any Downline Member',
        subtitle: 'Preview all active tiers without a specific buyer',
        meta: 'All Tiers',
        keywords: ['generic', 'all', 'preview'],
      },
    ],
    [downlineBuyers]
  );

  const rootMemberOptions = useMemo<ComboboxOption[]>(
    () =>
      state.users.map((u) => ({
        value: u.id,
        label: u.name,
        subtitle: u.email,
        meta: u.referralCode,
        keywords: [u.role, u.phone],
      })),
    [state.users]
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
            Referral Network
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Configure tiered downline product-purchase commissions, choose Affiliate + Referral
            stacking rules, simulate product payouts, and explore the referral network.
          </p>
        </div>

        <Link
          href="/admin/mlm-payouts"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          Manage Referral Payouts
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Tier Config Editor */}
        <form
          onSubmit={handleSaveConfig}
          className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Referral Commission Tiers
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Calculated automatically on every qualifying product purchase made by a downline
                member.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddLevel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded-md cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Tier
            </button>
          </div>

          <div className="space-y-2.5">
            {levels.map((lvl, idx) => (
              <div
                key={lvl.id}
                className="grid grid-cols-12 gap-2.5 items-center p-3 rounded-md border border-slate-200 dark:border-slate-800"
              >
                <div className="col-span-3 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200">
                  Tier {idx + 1}
                  {idx === 0 && (
                    <span className="block font-sans font-normal text-[11px] text-slate-500">
                      Direct sponsor
                    </span>
                  )}
                </div>

                <div className="col-span-3">
                  <select
                    value={lvl.type}
                    onChange={(e) =>
                      handleUpdateLevel(idx, {
                        type: e.target.value as 'percentage' | 'fixed',
                      })
                    }
                    aria-label={`Tier ${idx + 1} commission type`}
                    className="w-full px-2 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed / Unit (MAD)</option>
                  </select>
                </div>

                <div className="col-span-3">
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={lvl.value}
                    onChange={(e) => handleUpdateLevel(idx, { value: Number(e.target.value) })}
                    aria-label={`Tier ${idx + 1} commission value`}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                  />
                </div>

                <div className="col-span-2">
                  <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={lvl.active}
                      onChange={(e) => handleUpdateLevel(idx, { active: e.target.checked })}
                    />
                    Active
                  </label>
                </div>

                <div className="col-span-1 text-right">
                  <button
                    type="button"
                    disabled={levels.length <= 1}
                    onClick={() => handleRemoveLevel(idx)}
                    aria-label={`Remove Tier ${idx + 1}`}
                    className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label htmlFor="referral-policy" className="block text-xs font-medium mb-1">
                Affiliate & Referral Policy
              </label>
              <select
                id="referral-policy"
                value={policy}
                onChange={(e) => setPolicy(e.target.value as CommissionProgramPolicy)}
                className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              >
                <option value="stack">Stack (Pay Both Affiliate & Referral)</option>
                <option value="affiliate_priority">
                  Affiliate Priority (Referral only if no Affiliate)
                </option>
                <option value="mlm_only">Referral Network Only</option>
                <option value="affiliate_only">Affiliate Only</option>
              </select>
            </div>

            <div>
              <label htmlFor="referral-min-order" className="block text-xs font-medium mb-1">
                Minimum Qualifying Purchase (MAD)
              </label>
              <input
                id="referral-min-order"
                type="number"
                min="0"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
            >
              Save Referral Rules
            </button>
          </div>
        </form>

        {/* Product Purchase Commission Simulator */}
        <section
          data-testid="product-commission-simulator"
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Product Purchase Commission Simulator
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Preview exact upline tier commissions when a downline member purchases a product.
              </p>
            </div>
            <Package className="w-4 h-4 text-teal-800 dark:text-teal-400 shrink-0 mt-1" />
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-12 gap-2.5">
              <div className="col-span-9">
                <label htmlFor="sim-product" className="block text-xs font-medium mb-1">
                  Purchased Product
                </label>
                <SearchableCombobox
                  id="sim-product"
                  testId="sim-product-combobox"
                  value={selectedProduct?.id ?? ''}
                  options={productOptions}
                  onChange={setSimProductId}
                  placeholder="Select a product..."
                  searchPlaceholder="Search product by name or SKU..."
                  emptyMessage="No matching products found."
                  pageSize={6}
                />
              </div>

              <div className="col-span-3">
                <label htmlFor="sim-qty" className="block text-xs font-medium mb-1">
                  Qty
                </label>
                <input
                  id="sim-qty"
                  type="number"
                  min="1"
                  max="99"
                  value={simQty}
                  onChange={(e) => setSimQty(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label htmlFor="sim-buyer" className="block text-xs font-medium mb-1">
                Downline Buyer
              </label>
              <SearchableCombobox
                id="sim-buyer"
                testId="sim-buyer-combobox"
                value={simBuyerId}
                options={downlineBuyerOptions}
                onChange={setSimBuyerId}
                placeholder="Select downline buyer..."
                searchPlaceholder="Search member by name, email, or code..."
                emptyMessage="No matching downline members found."
                pageSize={6}
              />
            </div>
          </div>

          <div className="px-3.5 py-2.5 rounded-md bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-300">
              Qualifying Product Purchase ({simulation.quantity} ×{' '}
              {formatMoney(simulation.unitPrice, currency)})
            </span>
            <span
              data-testid="sim-purchase-subtotal"
              className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100"
            >
              {formatMoney(simulation.purchaseSubtotal, currency)}
            </span>
          </div>

          {simulation.excluded && (
            <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-md px-3 py-2">
              This product is currently excluded from Referral Network commissions in its product
              settings.
            </p>
          )}

          {!simulation.excluded && simulation.belowMinOrder && (
            <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-md px-3 py-2">
              Purchase subtotal is below the minimum qualifying threshold (
              {formatMoney(Math.max(0, Number(minOrder) || 0), currency)}).
            </p>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {simulation.tiers.map((row) => (
              <div
                key={row.level}
                data-testid={`sim-tier-row-${row.level}`}
                className="py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-slate-700 dark:text-slate-200 font-medium">
                    Tier {row.level} (
                    {row.type === 'percentage' ? `${row.value}%` : `${row.value} MAD/unit`})
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {simBuyerId === 'generic'
                      ? `Upline Sponsor Level ${row.level}`
                      : row.beneficiaryName
                        ? `${row.beneficiaryName} · ${row.beneficiaryCode}`
                        : 'No upline sponsor at this tier'}
                  </p>
                </div>
                <span className="font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-400 whitespace-nowrap">
                  {formatMoney(row.payout, currency)}
                </span>
              </div>
            ))}
            <div className="pt-3 flex items-center justify-between font-semibold text-sm">
              <span>Total Referral Commission Pool</span>
              <span
                data-testid="sim-total-pool"
                className="font-mono tabular-nums text-slate-900 dark:text-white"
              >
                {formatMoney(simulation.totalPool, currency)}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Full Network Members Table */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Organization Network Directory
          </h2>
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="tree-root-select" className="text-slate-500 whitespace-nowrap">
              Inspect Root Member:
            </label>
            <div className="w-60">
              <SearchableCombobox
                id="tree-root-select"
                testId="tree-root-combobox"
                value={selectedRootId}
                options={rootMemberOptions}
                onChange={setSelectedRootId}
                placeholder="Select root member..."
                searchPlaceholder="Search member by name, email, or code..."
                emptyMessage="No matching members found."
                align="right"
                popoverWidthClass="w-72"
                pageSize={6}
              />
            </div>
          </div>
        </div>

        <MlmTreeVisualizer tree={fullTree} currency={currency} />
      </div>
    </div>
  );
}
