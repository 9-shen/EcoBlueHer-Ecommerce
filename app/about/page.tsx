'use client';

import React from 'react';
import Link from 'next/link';
import { StorefrontShell } from '@/components/StorefrontShell';
import { SafeImage } from '@/components/SafeImage';
import { useApp } from '@/lib/store';

export default function AboutPage() {
  const { state } = useApp();
  const aboutPage = state.pages.find((p) => p.slug === 'about');

  return (
    <StorefrontShell>
      <div className="max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 py-14">
        <div className="max-w-3xl">
          <p className="text-xs text-teal-800 font-medium">Studio Provenance</p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-medium text-slate-900 tracking-tight">
            {aboutPage?.title ?? 'About ecoblueher'}
          </h1>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            {aboutPage?.excerpt}
          </p>
        </div>

        <div className="mt-10 aspect-[16/9] max-h-[440px] w-full rounded-xl overflow-hidden border border-slate-200">
          <SafeImage
            src="/images/hero_dar_atlas_1796159223270.jpg"
            alt="ecoblueher studio interior"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-8 space-y-5 text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
            {aboutPage?.content}
          </div>

          <aside className="md:col-span-4 space-y-6 border-t md:border-t-0 md:border-l border-slate-200 pt-6 md:pt-0 md:pl-8">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Casablanca Studio</h2>
              <p className="mt-1.5 text-sm text-slate-600">{state.settings.address}</p>
              <p className="mt-1 text-sm font-mono text-slate-600">{state.settings.phone}</p>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Partner & Referral Governance</h2>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                All partner and multi-level commissions are generated exclusively from genuine
                delivered product orders—never recruitment fees—and audited via an immutable wallet
                ledger.
              </p>
            </div>
            <Link
              href="/shop"
              className="inline-flex px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-teal-800 rounded-md"
            >
              Explore Collection
            </Link>
          </aside>
        </div>
      </div>
    </StorefrontShell>
  );
}
