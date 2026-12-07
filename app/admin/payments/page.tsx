'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { formatMoney } from '@/lib/commission-engine';
import {
  formatPayoutMethodLabel,
  formatPayoutStatusLabel,
  getPayoutStatusTone,
  isDeclinedPayoutStatus,
  isPendingPayoutStatus,
} from '@/lib/payout-preferences';
import { useApp } from '@/lib/store';
import type { PaymentGatewayConfig } from '@/lib/types';

export default function AdminPaymentsPage() {
  const { state, currency, updatePaymentGateway, updatePayoutStatus } = useApp();
  const [editingGw, setEditingGw] = useState<PaymentGatewayConfig | null>(null);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
          Payments & Payouts
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Configure Cash on Delivery, Bank Wire Transfer, YouCan Pay, and PayPal, and process
          partner withdrawal requests.
        </p>
      </div>

      {/* Payment Gateways */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Payment Gateways
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {state.paymentGateways.map((gw) => (
            <div
              key={gw.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {gw.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">{gw.description}</p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={gw.enabled}
                      onChange={(e) =>
                        updatePaymentGateway({ ...gw, enabled: e.target.checked })
                      }
                      aria-label={`Enable ${gw.title}`}
                      className="rounded border-slate-300"
                    />
                    <span>{gw.enabled ? 'Enabled' : 'Disabled'}</span>
                  </label>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 font-mono">
                  <span>Fee: {formatMoney(gw.fee, currency)}</span>
                  <span>
                    Range: {gw.minAmount}–{gw.maxAmount} MAD
                  </span>
                  {(gw.id === 'paypal' || gw.id === 'youcan_pay') && (
                    <span>Mode: {gw.sandboxMode ? 'Sandbox' : 'Live'}</span>
                  )}
                </div>
                {gw.details && (
                  <p className="mt-2 text-xs font-mono text-slate-600 dark:text-slate-400">
                    {gw.details}
                  </p>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setEditingGw({ ...gw })}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded-md cursor-pointer"
                >
                  Configure Gateway
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Gateway Edit Inline Panel */}
      {editingGw && (
        <section className="bg-white dark:bg-slate-900 border border-teal-700/50 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Configure {editingGw.title}
            </h3>
            <button
              type="button"
              onClick={() => setEditingGw(null)}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="gw-fee" className="block text-xs font-medium mb-1">
                Handling Fee (MAD)
              </label>
              <input
                id="gw-fee"
                type="number"
                min="0"
                value={editingGw.fee}
                onChange={(e) => setEditingGw({ ...editingGw, fee: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              />
            </div>
            {(editingGw.id === 'paypal' || editingGw.id === 'youcan_pay') && (
              <>
                <div>
                  <label htmlFor="gw-pubkey" className="block text-xs font-medium mb-1">
                    Public Key / Client ID
                  </label>
                  <input
                    id="gw-pubkey"
                    type="text"
                    value={editingGw.publicKey ?? ''}
                    onChange={(e) => setEditingGw({ ...editingGw, publicKey: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingGw.sandboxMode}
                      onChange={(e) =>
                        setEditingGw({ ...editingGw, sandboxMode: e.target.checked })
                      }
                    />
                    Sandbox / Test Mode
                  </label>
                </div>
              </>
            )}
            {editingGw.id === 'wire' && (
              <div className="sm:col-span-2">
                <label htmlFor="gw-wire-details" className="block text-xs font-medium mb-1">
                  Bank Transfer RIB / IBAN Instructions
                </label>
                <input
                  id="gw-wire-details"
                  type="text"
                  value={editingGw.details ?? ''}
                  onChange={(e) => setEditingGw({ ...editingGw, details: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingGw(null)}
              className="px-4 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                updatePaymentGateway(editingGw);
                setEditingGw(null);
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
            >
              Save Gateway
            </button>
          </div>
        </section>
      )}

      {/* Payout Requests Queue */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              All Partner Payout Requests
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Combined payout ledger. Use the dedicated tabs to audit Affiliate, Referral, or
              Cashback payouts separately.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/admin/affiliate-payouts"
              className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded-md whitespace-nowrap"
            >
              Affiliate Payouts
            </Link>
            <Link
              href="/admin/mlm-payouts"
              className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded-md whitespace-nowrap"
            >
              Referral Payouts
            </Link>
            <Link
              href="/admin/cashback-payouts"
              className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded-md whitespace-nowrap"
            >
              Cashback Payouts
            </Link>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-5 font-medium">Partner</th>
                <th className="py-3 px-4 font-medium">Program</th>
                <th className="py-3 px-4 font-medium">Method & Destination</th>
                <th className="py-3 px-4 font-medium">Requested</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Amount</th>
                <th className="py-3 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {state.payoutRequests.map((req) => {
                const pending = isPendingPayoutStatus(req.status);
                const declined = isDeclinedPayoutStatus(req.status);
                return (
                  <tr key={req.id}>
                    <td className="py-3 px-5 font-medium text-slate-900 dark:text-slate-100">
                      {req.userName}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {req.source === 'mlm'
                        ? 'Referral Tier'
                        : req.source === 'cashback'
                          ? 'Cashback'
                          : 'Affiliate'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      <span>{formatPayoutMethodLabel(req.method)}</span>
                      <span className="block text-slate-400 font-mono">{req.accountDetails}</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">
                      {req.createdAt.slice(0, 10)}
                    </td>
                    <td className={`py-3 px-4 text-xs font-medium ${getPayoutStatusTone(req.status)}`}>
                      {formatPayoutStatusLabel(req.status)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right font-semibold text-slate-900 dark:text-white">
                      {formatMoney(req.amount, currency)}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap space-x-1.5">
                      {(pending || declined) && (
                        <button
                          type="button"
                          onClick={() => updatePayoutStatus(req.id, 'approved')}
                          className="px-2.5 py-1 text-xs font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 rounded cursor-pointer"
                        >
                          Approve
                        </button>
                      )}
                      {req.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => updatePayoutStatus(req.id, 'paid')}
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded cursor-pointer"
                        >
                          Mark Paid
                        </button>
                      )}
                      {!pending && (
                        <button
                          type="button"
                          onClick={() => updatePayoutStatus(req.id, 'pending')}
                          className="px-2.5 py-1 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 rounded cursor-pointer"
                        >
                          Pending
                        </button>
                      )}
                      {!declined && req.status !== 'paid' && (
                        <button
                          type="button"
                          onClick={() => updatePayoutStatus(req.id, 'declined')}
                          className="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded cursor-pointer"
                        >
                          Decline
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
