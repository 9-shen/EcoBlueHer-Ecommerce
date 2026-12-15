'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Save, UserPlus } from 'lucide-react';
import { wouldCreateSponsorCycle } from '@/lib/admin-customer';
import {
  formatAffiliateCommissionLabel,
  formatMoney,
  getAffiliateDefaultCommissionType,
} from '@/lib/commission-engine';
import { useApp } from '@/lib/store';
import type { AffiliateStatus, User, UserRole } from '@/lib/types';

export function AdminCustomerForm({ existingUser }: { existingUser?: User }) {
  const router = useRouter();
  const { state, currency, saveCustomer } = useApp();

  const isEdit = Boolean(existingUser);
  const primaryAddr = existingUser?.addresses[0];

  const [name, setName] = useState(existingUser?.name ?? '');
  const [email, setEmail] = useState(existingUser?.email ?? '');
  const [phone, setPhone] = useState(existingUser?.phone ?? '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>(existingUser?.role ?? 'customer');
  const [status, setStatus] = useState<'active' | 'suspended'>(existingUser?.status ?? 'active');
  const [referralCode, setReferralCode] = useState(existingUser?.referralCode ?? '');
  const [sponsorId, setSponsorId] = useState<string>(existingUser?.sponsorId ?? '');
  const [affiliateStatus, setAffiliateStatus] = useState<AffiliateStatus>(
    existingUser?.affiliateStatus ?? 'none'
  );
  const [affiliateOverride, setAffiliateOverride] = useState<string>(
    existingUser?.affiliateCommissionOverride != null
      ? String(existingUser.affiliateCommissionOverride)
      : ''
  );
  const [walletAdjustment, setWalletAdjustment] = useState<string>('');
  const [walletReason, setWalletReason] = useState<string>('');
  const [line1, setLine1] = useState(primaryAddr?.line1 ?? '');
  const [city, setCity] = useState(primaryAddr?.city ?? '');
  const [postalCode, setPostalCode] = useState(primaryAddr?.postalCode ?? '20000');
  const [country, setCountry] = useState(primaryAddr?.country ?? 'Morocco');
  const [formError, setFormError] = useState<string | null>(null);

  const eligibleSponsors = useMemo(() => {
    return state.users.filter((candidate) => {
      if (!existingUser) return true;
      if (candidate.id === existingUser.id) return false;
      return !wouldCreateSponsorCycle(existingUser.id, candidate.id, state.users);
    });
  }, [state.users, existingUser]);

  const parsedAdjustment = Number(walletAdjustment);
  const previewBalance = Math.max(
    0,
    (existingUser?.walletBalance ?? 0) +
      (walletAdjustment.trim() !== '' && Number.isFinite(parsedAdjustment) ? parsedAdjustment : 0)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedOverride =
      affiliateOverride.trim() !== '' && Number.isFinite(Number(affiliateOverride))
        ? Number(affiliateOverride)
        : null;

    const adj =
      walletAdjustment.trim() !== '' && Number.isFinite(Number(walletAdjustment))
        ? Number(walletAdjustment)
        : 0;

    const res = saveCustomer({
      id: existingUser?.id,
      name,
      email,
      phone,
      password: password.trim() || undefined,
      role,
      status,
      referralCode: referralCode.trim() || undefined,
      sponsorId: sponsorId || null,
      affiliateStatus,
      affiliateCommissionOverride: parsedOverride,
      walletAdjustment: adj,
      walletAdjustmentReason: walletReason.trim() || undefined,
      primaryAddress:
        line1.trim() || city.trim()
          ? {
              line1,
              city,
              postalCode,
              country,
            }
          : undefined,
    });

    if (!res.ok) {
      setFormError(res.error ?? 'Could not save customer.');
      return;
    }

    router.push('/admin/customers');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/admin/customers"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Customers
          </Link>
          <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
            {isEdit ? `Edit Customer — ${existingUser!.name}` : 'Add New Customer'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            {isEdit
              ? 'Update profile details, role permissions, referral sponsor binding, affiliate settings, or wallet credit.'
              : 'Create a client or staff account with optional referral sponsor placement and shipping address.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/admin/customers"
            className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md"
          >
            Cancel
          </Link>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
          >
            {isEdit ? <Save className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            {isEdit ? 'Save Changes' : 'Create Customer'}
          </button>
        </div>
      </div>

      {formError && (
        <div
          role="alert"
          className="p-3.5 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs font-medium text-red-800 dark:text-red-300"
        >
          {formError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Main Fields */}
        <div className="lg:col-span-8 space-y-6">
          {/* Account Identity */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Account Identity
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="cust-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Full Name *
                </label>
                <input
                  id="cust-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Amine Benjelloun"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label
                  htmlFor="cust-email"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Email Address *
                </label>
                <input
                  id="cust-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="amine@daratlas.ma"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label
                  htmlFor="cust-phone"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Phone Number
                </label>
                <input
                  id="cust-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+212 661 00 00 00"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label
                  htmlFor="cust-password"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  {isEdit ? 'Reset Password (leave blank to keep)' : 'Initial Password'}
                </label>
                <input
                  id="cust-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isEdit ? '••••••••' : 'Defaults to password123'}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
            </div>
          </section>

          {/* Primary Address */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Primary Shipping Address
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Auto-fills when creating manual orders for this client.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="cust-line1"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Street Address
                </label>
                <input
                  id="cust-line1"
                  type="text"
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="42 Boulevard d’Anfa"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label
                  htmlFor="cust-city"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  City
                </label>
                <input
                  id="cust-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Casablanca"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="cust-postal"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Postal Code
                  </label>
                  <input
                    id="cust-postal"
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cust-country"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Country
                  </label>
                  <input
                    id="cust-country"
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Wallet Credit Adjustment */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Wallet Balance Adjustment
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enter a positive amount to credit or negative amount to debit (logged in wallet
                  history).
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-slate-500">Projected Balance</p>
                <p className="font-mono tabular-nums text-sm font-semibold text-teal-800 dark:text-teal-400">
                  {formatMoney(previewBalance, currency)}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="cust-wallet-adj"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Adjustment Amount (MAD)
                </label>
                <input
                  id="cust-wallet-adj"
                  type="number"
                  step="0.01"
                  value={walletAdjustment}
                  onChange={(e) => setWalletAdjustment(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label
                  htmlFor="cust-wallet-reason"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Ledger Note / Reason
                </label>
                <input
                  id="cust-wallet-reason"
                  type="text"
                  value={walletReason}
                  onChange={(e) => setWalletReason(e.target.value)}
                  placeholder="VIP store credit or payout adjustment"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Role, MLM & Affiliate Controls */}
        <div className="lg:col-span-4 space-y-6">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Role & Access
            </h2>

            <div>
              <label
                htmlFor="cust-role"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Account Role
              </label>
              <select
                id="cust-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              >
                <option value="customer">Customer</option>
                <option value="support">Support</option>
                <option value="manager">Manager</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="cust-status"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Account Status
              </label>
              <select
                id="cust-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'suspended')}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              >
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Referral & Affiliate Settings
            </h2>

            <div>
              <label
                htmlFor="cust-ref-code"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Referral Code
              </label>
              <input
                id="cust-ref-code"
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="Auto-generated if blank"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label
                htmlFor="cust-sponsor"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Referral Sponsor (Upline)
              </label>
              <select
                id="cust-sponsor"
                value={sponsorId}
                onChange={(e) => setSponsorId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              >
                <option value="">None (Root)</option>
                {eligibleSponsors.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.referralCode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="cust-affiliate-status"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Affiliate Status
              </label>
              <select
                id="cust-affiliate-status"
                value={affiliateStatus}
                onChange={(e) => setAffiliateStatus(e.target.value as AffiliateStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              >
                <option value="none">None</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="cust-aff-override"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Custom Affiliate Commission % (Optional)
              </label>
              <input
                id="cust-aff-override"
                type="number"
                min={0}
                max={80}
                step="0.5"
                value={affiliateOverride}
                onChange={(e) => setAffiliateOverride(e.target.value)}
                placeholder={`Global default (${formatAffiliateCommissionLabel(
                  state.settings.affiliateDefaultRate,
                  getAffiliateDefaultCommissionType(state.settings),
                  currency
                )})`}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
            >
              {isEdit ? <Save className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              {isEdit ? 'Save Changes' : 'Create Customer'}
            </button>
          </section>
        </div>
      </div>
    </form>
  );
}
