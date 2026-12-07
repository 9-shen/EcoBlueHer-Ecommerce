'use client';

import React, { useState } from 'react';
import { Building2, Check, Mail, Pencil, SlidersHorizontal, X } from 'lucide-react';
import {
  formatPayoutPreferenceSummary,
} from '@/lib/payout-preferences';
import { useApp } from '@/lib/store';
import type { PayoutPreference, PreferredPayoutMethodType } from '@/lib/types';

interface PayoutPreferenceCardProps {
  userId: string;
  userName?: string;
  preference?: PayoutPreference;
  /** Compact header variant for embedding above payout tables */
  compact?: boolean;
  /** Optional callback after successfully saving preference */
  onSaved?: (pref: PayoutPreference) => void;
}

const METHOD_OPTIONS: {
  id: PreferredPayoutMethodType;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'paypal',
    label: 'PayPal',
    hint: 'Receive payouts directly to your PayPal email',
    icon: Mail,
  },
  {
    id: 'wire_transfer',
    label: 'Wire Transfer',
    hint: 'Bank transfer via IBAN, RIB, and optional SWIFT',
    icon: Building2,
  },
  {
    id: 'custom',
    label: 'Custom',
    hint: 'Wise, Payoneer, CashPlus, or custom instructions',
    icon: SlidersHorizontal,
  },
];

export function PayoutPreferenceCard({
  userId,
  userName,
  preference,
  compact = false,
  onSaved,
}: PayoutPreferenceCardProps) {
  const { updatePayoutPreference } = useApp();
  const [editing, setEditing] = useState(false);
  const [method, setMethod] = useState<PreferredPayoutMethodType>(preference?.method ?? 'paypal');
  const [paypalEmail, setPaypalEmail] = useState(preference?.paypalEmail ?? '');
  const [bankName, setBankName] = useState(preference?.bankName ?? '');
  const [accountHolder, setAccountHolder] = useState(preference?.accountHolder ?? userName ?? '');
  const [ibanOrRib, setIbanOrRib] = useState(preference?.ibanOrRib ?? '');
  const [swiftCode, setSwiftCode] = useState(preference?.swiftCode ?? '');
  const [customMethodName, setCustomMethodName] = useState(preference?.customMethodName ?? '');
  const [customDetails, setCustomDetails] = useState(preference?.customDetails ?? '');
  const [error, setError] = useState('');

  const summary = formatPayoutPreferenceSummary(preference);

  const openEditor = () => {
    setMethod(preference?.method ?? 'paypal');
    setPaypalEmail(preference?.paypalEmail ?? '');
    setBankName(preference?.bankName ?? '');
    setAccountHolder(preference?.accountHolder ?? userName ?? '');
    setIbanOrRib(preference?.ibanOrRib ?? '');
    setSwiftCode(preference?.swiftCode ?? '');
    setCustomMethodName(preference?.customMethodName ?? '');
    setCustomDetails(preference?.customDetails ?? '');
    setError('');
    setEditing(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const payload: PayoutPreference =
      method === 'paypal'
        ? { method: 'paypal', paypalEmail }
        : method === 'wire_transfer'
          ? { method: 'wire_transfer', bankName, accountHolder, ibanOrRib, swiftCode }
          : { method: 'custom', customMethodName, customDetails };

    const res = updatePayoutPreference(userId, payload);
    if (!res.ok) {
      setError(res.error ?? 'Could not save preferred payout method.');
      return;
    }
    setEditing(false);
    onSaved?.(payload);
  };

  return (
    <section
      data-testid="payout-preference-card"
      className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 ${
        compact ? 'rounded-lg p-5' : 'rounded-xl p-6'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Preferred Payout Method
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Default destination used for Affiliate and Referral commission withdrawals.
          </p>
        </div>
        {!editing ? (
          <button
            type="button"
            onClick={openEditor}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded-md cursor-pointer whitespace-nowrap shrink-0"
          >
            <Pencil className="w-3.5 h-3.5" />
            {summary.configured ? 'Change Method' : 'Set Payout Method'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setError('');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            Cancel
          </button>
        )}
      </div>

      {!editing ? (
        <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="space-y-0.5 min-w-0">
            <p className="font-medium text-slate-900 dark:text-white">
              {summary.methodLabel}
              {preference?.updatedAt && (
                <span className="font-normal text-slate-400">
                  {' '}
                  · Updated {preference.updatedAt.slice(0, 10)}
                </span>
              )}
            </p>
            <p className="font-mono text-slate-600 dark:text-slate-300 break-all">
              {summary.destinationSummary}
            </p>
          </div>
          <span
            className={`text-xs font-medium whitespace-nowrap ${
              summary.configured
                ? 'text-teal-800 dark:text-teal-400'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {summary.configured ? 'Active Default' : 'Setup Needed'}
          </span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
          {/* Method Selector */}
          <div>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Select Payout Method
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {METHOD_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = method === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setMethod(opt.id);
                      setError('');
                    }}
                    aria-pressed={active}
                    className={`flex items-start gap-2.5 p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-teal-800 bg-teal-50/50 dark:bg-teal-950/30 dark:border-teal-600'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        active ? 'text-teal-800 dark:text-teal-400' : 'text-slate-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold text-slate-900 dark:text-white">
                        {opt.label}
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                        {opt.hint}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Method-specific Inputs */}
          {method === 'paypal' && (
            <div>
              <label
                htmlFor={`pref-paypal-${userId}`}
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                PayPal Email Address *
              </label>
              <input
                id={`pref-paypal-${userId}`}
                type="email"
                required
                value={paypalEmail}
                onChange={(e) => setPaypalEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>
          )}

          {method === 'wire_transfer' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor={`pref-bank-${userId}`}
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Bank Name *
                </label>
                <input
                  id={`pref-bank-${userId}`}
                  type="text"
                  required
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="Attijariwafa Bank / CIH Bank"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
                />
              </div>
              <div>
                <label
                  htmlFor={`pref-holder-${userId}`}
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Account Holder Name *
                </label>
                <input
                  id={`pref-holder-${userId}`}
                  type="text"
                  required
                  value={accountHolder}
                  onChange={(e) => setAccountHolder(e.target.value)}
                  placeholder="Full legal name"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
                />
              </div>
              <div>
                <label
                  htmlFor={`pref-iban-${userId}`}
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  IBAN / Moroccan RIB *
                </label>
                <input
                  id={`pref-iban-${userId}`}
                  type="text"
                  required
                  value={ibanOrRib}
                  onChange={(e) => setIbanOrRib(e.target.value)}
                  placeholder="MA64 0077 8000 ..."
                  className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
                />
              </div>
              <div>
                <label
                  htmlFor={`pref-swift-${userId}`}
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  SWIFT / BIC (Optional)
                </label>
                <input
                  id={`pref-swift-${userId}`}
                  type="text"
                  value={swiftCode}
                  onChange={(e) => setSwiftCode(e.target.value)}
                  placeholder="BCMAMAMC"
                  className="w-full px-3 py-2 text-sm font-mono uppercase bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
                />
              </div>
            </div>
          )}

          {method === 'custom' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor={`pref-custom-name-${userId}`}
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Custom Method Name *
                </label>
                <input
                  id={`pref-custom-name-${userId}`}
                  type="text"
                  required
                  value={customMethodName}
                  onChange={(e) => setCustomMethodName(e.target.value)}
                  placeholder="Wise, Payoneer, CashPlus, USDT..."
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
                />
              </div>
              <div>
                <label
                  htmlFor={`pref-custom-details-${userId}`}
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Account Details / Instructions *
                </label>
                <input
                  id={`pref-custom-details-${userId}`}
                  type="text"
                  required
                  value={customDetails}
                  onChange={(e) => setCustomDetails(e.target.value)}
                  placeholder="Account ID, handle, wallet address, or phone"
                  className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
                />
              </div>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded px-3 py-2"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setError('');
              }}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Save Preferred Method
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
