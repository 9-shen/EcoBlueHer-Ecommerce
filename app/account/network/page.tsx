'use client';

import React, { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { MlmTreeVisualizer } from '@/components/MlmTreeVisualizer';
import { buildMlmTree, formatMoney, summarizeMlmLevels } from '@/lib/commission-engine';
import { useApp } from '@/lib/store';

export default function AccountNetworkPage() {
  const { state, currentUser, currency, showToast } = useApp();
  const [copied, setCopied] = useState(false);

  const tree = useMemo(() => {
    if (!currentUser) return null;
    return buildMlmTree({
      rootUserId: currentUser.id,
      users: state.users,
      orders: state.orders,
      commissions: state.commissions,
      maxDepth: Math.max(3, state.mlmLevels.length + 1),
    });
  }, [currentUser, state.users, state.orders, state.commissions, state.mlmLevels.length]);

  const levelSummaries = useMemo(() => summarizeMlmLevels(tree), [tree]);

  if (!currentUser) return null;

  const sponsor = state.users.find((u) => u.id === currentUser.sponsorId);

  const handleCopyInvite = () => {
    const link = `${window.location.origin}/register?ref=${currentUser.referralCode}`;
    navigator.clipboard?.writeText(link).catch(() => {});
    setCopied(true);
    showToast('Referral invite link copied');
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900">Referral Program</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Sponsor: <span className="font-medium text-slate-900">{sponsor?.name ?? 'ecoblueher HQ'}</span> ·
            Earn commissions on qualifying downline product purchases across{' '}
            {state.mlmLevels.filter((l) => l.active).length} active tiers.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyInvite}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          Copy Sponsor Link ({currentUser.referralCode})
        </button>
      </div>

      {/* Level Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {state.mlmLevels
          .filter((l) => l.active)
          .map((lvl) => {
            const stat = levelSummaries.find((s) => s.level === lvl.level);
            return (
              <div key={lvl.id} className="bg-white border border-slate-200 rounded-lg p-5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Tier {lvl.level}</span>
                  <span className="font-mono font-semibold text-teal-800">
                    {lvl.type === 'percentage' ? `${lvl.value}%` : `${lvl.value} MAD`}
                  </span>
                </div>
                <p className="mt-2 font-mono tabular-nums text-xl font-semibold text-slate-900">
                  {stat?.memberCount ?? 0} {(stat?.memberCount ?? 0) === 1 ? 'member' : 'members'}
                </p>
                <div className="mt-2 pt-2 border-t border-slate-100 space-y-1 text-xs text-slate-500 font-mono tabular-nums">
                  <div className="flex justify-between">
                    <span>Sales</span>
                    <span className="text-slate-800">{formatMoney(stat?.salesVolume ?? 0, currency)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Earned</span>
                    <span className="text-teal-800 font-medium">
                      {formatMoney(stat?.commissionsEarned ?? 0, currency)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
      </div>

      {/* Referral Program Table */}
      <MlmTreeVisualizer
        tree={tree}
        currency={currency}
        title="Referral Program Directory"
        allUsers={state.users}
      />
    </div>
  );
}
