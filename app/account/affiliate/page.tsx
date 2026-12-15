'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, MousePointerClick, Plus, RotateCcw, Search } from 'lucide-react';
import {
  SearchableCombobox,
  type AsyncComboboxLoadParams,
} from '@/components/ui/SearchableCombobox';
import { TablePagination } from '@/components/ui/TablePagination';
import { queryAccountTrackingLinks } from '@/lib/account-table-query';
import {
  formatAffiliateCommissionLabel,
  formatMoney,
  getAffiliateDefaultCommissionType,
  getEffectiveProductPrice,
} from '@/lib/commission-engine';
import {
  queryAffiliateTargetOptions,
  type ComboboxOption,
  type ComboboxPageResult,
} from '@/lib/searchable-combobox';
import { useApp } from '@/lib/store';

export default function AccountAffiliatePage() {
  const {
    state,
    currentUser,
    currency,
    joinAffiliateProgram,
    createAffiliateLink,
    simulateAffiliateClick,
    showToast,
  } = useApp();

  const [targetType, setTargetType] = useState<'home' | 'category' | 'product'>('product');
  const [targetId, setTargetId] = useState(
    () => state.products.find((p) => p.status === 'published')?.id ?? state.products[0]?.id ?? ''
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Tracking Links table filters & pagination
  const [linkSearch, setLinkSearch] = useState('');
  const [linkTypeFilter, setLinkTypeFilter] = useState<'all' | 'home' | 'category' | 'product'>('all');
  const [linkActivityFilter, setLinkActivityFilter] = useState<'all' | 'with_clicks' | 'with_conversions'>('all');
  const [linkPage, setLinkPage] = useState(1);
  const [linkPageSize, setLinkPageSize] = useState(5);

  // Keep closed trigger label synced with live catalog without mounting full list
  const selectedTargetOption = useMemo<ComboboxOption | null>(() => {
    if (targetType === 'home') return null;

    if (targetType === 'category') {
      const cat = state.categories.find((c) => c.id === targetId);
      if (!cat) return null;
      const parent = cat.parentId
        ? state.categories.find((c) => c.id === cat.parentId)
        : null;
      return {
        value: cat.id,
        label: parent ? `${parent.name} / ${cat.name}` : cat.name,
        subtitle: `/${cat.slug}`,
      };
    }

    const prod = state.products.find((p) => p.id === targetId && p.status === 'published');
    if (!prod) return null;
    return {
      value: prod.id,
      label: prod.title,
      meta: formatMoney(getEffectiveProductPrice(prod), currency),
    };
  }, [targetType, targetId, state.products, state.categories, currency]);

  const loadAffiliateTargets = useCallback(
    async ({ query, limit, signal }: AsyncComboboxLoadParams): Promise<ComboboxPageResult> => {
      const activeType: 'product' | 'category' =
        targetType === 'category' ? 'category' : 'product';

      try {
        const res = await fetch('/api/affiliate/targets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            targetType: activeType,
            query,
            limit,
            currency,
            dataset: {
              products: state.products,
              categories: state.categories,
            },
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { result: ComboboxPageResult };
          return data.result;
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') throw err;
      }

      return queryAffiliateTargetOptions({
        targetType: activeType,
        products: state.products,
        categories: state.categories,
        query,
        limit,
        formatPrice: (amt) => formatMoney(amt, currency),
      });
    },
    [targetType, state.products, state.categories, currency]
  );

  const catalogSyncKey = `${targetType}:${state.products.length}:${state.categories.length}:${currency}`;

  const myLinks = useMemo(
    () =>
      currentUser
        ? state.affiliateLinks.filter((l) => l.affiliateId === currentUser.id)
        : [],
    [state.affiliateLinks, currentUser]
  );

  const pagedLinks = useMemo(
    () =>
      queryAccountTrackingLinks(myLinks, {
        search: linkSearch,
        targetType: linkTypeFilter,
        activity: linkActivityFilter,
        page: linkPage,
        pageSize: linkPageSize,
      }),
    [myLinks, linkSearch, linkTypeFilter, linkActivityFilter, linkPage, linkPageSize]
  );

  const hasLinkFilters =
    linkSearch.trim().length > 0 || linkTypeFilter !== 'all' || linkActivityFilter !== 'all';

  if (!currentUser) return null;

  const hasPartnerOverride = currentUser.affiliateCommissionOverride != null;
  const effectiveAffRate = hasPartnerOverride
    ? currentUser.affiliateCommissionOverride!
    : state.settings.affiliateDefaultRate;
  const effectiveAffType = hasPartnerOverride
    ? (currentUser.affiliateCommissionType ?? 'percentage')
    : getAffiliateDefaultCommissionType(state.settings);
  const effectiveAffLabel = formatAffiliateCommissionLabel(
    effectiveAffRate,
    effectiveAffType,
    currency
  );

  const totalClicks = myLinks.reduce((s, l) => s + l.clicks, 0);
  const totalConversions = myLinks.reduce((s, l) => s + l.conversions, 0);
  const totalRevenue = myLinks.reduce((s, l) => s + l.revenue, 0);
  const convRate = totalClicks > 0 ? ((totalConversions / totalClicks) * 100).toFixed(1) : '0.0';

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    createAffiliateLink({
      targetType,
      targetId: targetType === 'home' ? undefined : targetId,
    });
  };

  const handleCopy = (id: string, url: string) => {
    const full = `${window.location.origin}${url}`;
    navigator.clipboard?.writeText(full).catch(() => {});
    setCopiedId(id);
    showToast('Affiliate link copied');
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-medium text-slate-900">Affiliate Program</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Generate custom tracking links with {state.settings.affiliateCookieDays}-day cookie
          attribution ({state.settings.affiliateAttributionModel.replace('_', ' ')}).
        </p>
      </div>

      {currentUser.affiliateStatus !== 'approved' ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8">
          <h2 className="text-lg font-semibold text-slate-900">Activate Your Affiliate Partner Account</h2>
          <p className="mt-2 text-sm text-slate-600 max-w-2xl leading-relaxed">
            Share links to the homepage, curated categories, or individual products. When a visitor
            arrives via your link and purchases within {state.settings.affiliateCookieDays} days,
            you earn{' '}
            <strong className="font-mono text-slate-900">
              {effectiveAffLabel}
            </strong>{' '}
            {effectiveAffType === 'fixed'
              ? 'commission per referred item sold.'
              : 'commission on the net product total.'}
          </p>
          <button
            type="button"
            onClick={joinAffiliateProgram}
            className="mt-5 px-5 py-2.5 text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
          >
            Join Affiliate Program Now
          </button>
        </div>
      ) : (
        <>
          {/* KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <p className="text-xs text-slate-500">Commission Rate</p>
              <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-teal-800">
                {effectiveAffLabel}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <p className="text-xs text-slate-500">Total Clicks</p>
              <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-slate-900">
                {totalClicks}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <p className="text-xs text-slate-500">Conversions</p>
              <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-slate-900">
                {totalConversions} <span className="text-xs font-normal text-slate-500">({convRate}%)</span>
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <p className="text-xs text-slate-500">Referred Revenue</p>
              <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-slate-900">
                {formatMoney(totalRevenue, currency)}
              </p>
            </div>
          </div>

          {/* Link Generator */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900">Tracking Link Generator</h2>
            <form onSubmit={handleGenerate} className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div>
                <label htmlFor="aff-target-type" className="block text-xs font-medium text-slate-700 mb-1">
                  Destination Type
                </label>
                <select
                  id="aff-target-type"
                  value={targetType}
                  onChange={(e) => {
                    const next = e.target.value as 'home' | 'category' | 'product';
                    setTargetType(next);
                    if (next === 'product') {
                      setTargetId(
                        state.products.find((p) => p.status === 'published')?.id ?? ''
                      );
                    }
                    if (next === 'category') {
                      setTargetId(state.categories[0]?.id ?? '');
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white"
                >
                  <option value="home">Storefront Homepage</option>
                  <option value="category">Category Page</option>
                  <option value="product">Specific Product</option>
                </select>
              </div>

              <div>
                <label htmlFor="aff-target-item" className="block text-xs font-medium text-slate-700 mb-1">
                  Target Destination
                </label>
                {targetType === 'home' ? (
                  <input
                    id="aff-target-item"
                    disabled
                    value={`/?ref=${currentUser.referralCode}`}
                    className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-md text-slate-500"
                  />
                ) : (
                  <SearchableCombobox
                    id="aff-target-item"
                    testId="aff-target-combobox"
                    value={targetId}
                    selectedOption={selectedTargetOption}
                    asyncLoader={loadAffiliateTargets}
                    syncKey={catalogSyncKey}
                    onChange={(nextId) => setTargetId(nextId)}
                    placeholder={
                      targetType === 'category'
                        ? 'Select a category...'
                        : 'Select a product...'
                    }
                    searchPlaceholder={
                      targetType === 'category'
                        ? 'Search category by name or slug...'
                        : 'Search product by name, SKU, or category...'
                    }
                    emptyMessage={
                      targetType === 'category'
                        ? 'No matching categories found.'
                        : 'No matching published products found.'
                    }
                    pageSize={6}
                    triggerClassName="text-sm py-2"
                  />
                )}
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Generate Link
              </button>
            </form>
          </section>

          {/* Links Performance Table */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Your Tracking Links ({myLinks.length})
                </h2>
              </div>

              {myLinks.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={linkSearch}
                      onChange={(e) => {
                        setLinkSearch(e.target.value);
                        setLinkPage(1);
                      }}
                      placeholder="Search destination or URL..."
                      aria-label="Search tracking links"
                      data-testid="affiliate-links-search"
                      className="pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md w-48 focus:outline-none focus:border-teal-700"
                    />
                  </div>

                  <select
                    value={linkTypeFilter}
                    onChange={(e) => {
                      setLinkTypeFilter(e.target.value as 'all' | 'home' | 'category' | 'product');
                      setLinkPage(1);
                    }}
                    aria-label="Filter tracking links by destination type"
                    data-testid="affiliate-links-type-filter"
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                  >
                    <option value="all">All Destinations</option>
                    <option value="product">Products</option>
                    <option value="category">Categories</option>
                    <option value="home">Homepage</option>
                  </select>

                  <select
                    value={linkActivityFilter}
                    onChange={(e) => {
                      setLinkActivityFilter(
                        e.target.value as 'all' | 'with_clicks' | 'with_conversions'
                      );
                      setLinkPage(1);
                    }}
                    aria-label="Filter tracking links by performance"
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                  >
                    <option value="all">All Activity</option>
                    <option value="with_clicks">Has Clicks</option>
                    <option value="with_conversions">Has Conversions</option>
                  </select>

                  {hasLinkFilters && (
                    <button
                      type="button"
                      onClick={() => {
                        setLinkSearch('');
                        setLinkTypeFilter('all');
                        setLinkActivityFilter('all');
                        setLinkPage(1);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  )}
                </div>
              )}
            </div>

            {myLinks.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Generate your first link above to begin tracking clicks and conversions.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-5 font-medium">Destination</th>
                        <th className="py-3 px-4 font-medium">Tracking URL</th>
                        <th className="py-3 px-4 font-medium text-right">Clicks</th>
                        <th className="py-3 px-4 font-medium text-right">Conv.</th>
                        <th className="py-3 px-4 font-medium text-right">Commission</th>
                        <th className="py-3 px-5 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pagedLinks.items.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 px-5 text-center text-xs text-slate-500">
                            No tracking links match your current filters.
                          </td>
                        </tr>
                      ) : (
                        pagedLinks.items.map((link) => (
                          <tr key={link.id}>
                            <td className="py-3 px-5">
                              <p className="font-medium text-slate-900">{link.targetLabel}</p>
                              <p className="text-xs text-slate-500 capitalize">{link.targetType}</p>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-600 max-w-[220px] truncate">
                              {link.url}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-900">
                              {link.clicks}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-900">
                              {link.conversions}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-right font-medium text-teal-800">
                              {formatMoney(link.commissionEarned, currency)}
                            </td>
                            <td className="py-3 px-5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleCopy(link.id, link.url)}
                                  aria-label={`Copy link for ${link.targetLabel}`}
                                  className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded cursor-pointer"
                                >
                                  {copiedId === link.id ? (
                                    <Check className="w-3.5 h-3.5 text-teal-700" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => simulateAffiliateClick(link.id)}
                                  aria-label={`Simulate click on ${link.targetLabel}`}
                                  title="Simulate test click"
                                  className="p-1.5 text-slate-600 hover:text-teal-800 border border-slate-200 rounded cursor-pointer"
                                >
                                  <MousePointerClick className="w-3.5 h-3.5" />
                                </button>
                                <a
                                  href={link.url}
                                  aria-label={`Visit ${link.targetLabel} referral link`}
                                  className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  meta={pagedLinks}
                  onPageChange={setLinkPage}
                  onPageSizeChange={(n) => {
                    setLinkPageSize(n);
                    setLinkPage(1);
                  }}
                  testId="affiliate-links-pagination"
                />
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
