'use client';

import React, { useState } from 'react';
import { HomepageSectionBuilder } from '@/components/admin/HomepageSectionBuilder';
import { ShopMegaMenuEditor } from '@/components/admin/ShopMegaMenuEditor';
import { StorefrontAppearanceEditor } from '@/components/admin/StorefrontAppearanceEditor';
import { useApp } from '@/lib/store';
import { resolveSectionDesign } from '@/lib/storefront-theme';
import type { CmsPage, HeroSlide } from '@/lib/types';

function SlidesEditor({
  initialSlides,
  onSave,
}: {
  initialSlides: HeroSlide[];
  onSave: (slides: HeroSlide[]) => void;
}) {
  const [slides, setSlides] = useState<HeroSlide[]>(initialSlides);

  const handleSlideChange = (id: string, patch: Partial<HeroSlide>) => {
    setSlides((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Homepage Hero Slider
        </h2>
        <button
          type="button"
          onClick={() => onSave(slides)}
          className="px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
        >
          Publish Slides
        </button>
      </div>

      <div className="space-y-4">
        {slides.map((slide, i) => (
          <div
            key={slide.id}
            className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-4 items-start"
          >
            <div className="md:col-span-5 space-y-2.5">
              <label className="block text-xs font-medium text-slate-500">
                Slide {i + 1} Headline
                <input
                  type="text"
                  value={slide.title}
                  onChange={(e) => handleSlideChange(slide.id, { title: e.target.value })}
                  className="mt-1 w-full px-3 py-1.5 text-sm border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </label>
              <label className="block text-xs font-medium text-slate-500">
                Subtitle
                <textarea
                  rows={2}
                  value={slide.subtitle}
                  onChange={(e) => handleSlideChange(slide.id, { subtitle: e.target.value })}
                  className="mt-1 w-full px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </label>
            </div>

            <div className="md:col-span-4 space-y-2.5">
              <label className="block text-xs font-medium text-slate-500">
                Button Label
                <input
                  type="text"
                  value={slide.buttonText}
                  onChange={(e) => handleSlideChange(slide.id, { buttonText: e.target.value })}
                  className="mt-1 w-full px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                />
              </label>
              <label className="block text-xs font-medium text-slate-500">
                Button Link
                <input
                  type="text"
                  value={slide.buttonLink}
                  onChange={(e) => handleSlideChange(slide.id, { buttonLink: e.target.value })}
                  className="mt-1 w-full px-3 py-1.5 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                />
              </label>
            </div>

            <div className="md:col-span-3 flex items-center justify-end md:pt-6">
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={slide.active}
                  onChange={(e) => handleSlideChange(slide.id, { active: e.target.checked })}
                />
                Active on storefront
              </label>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function AdminCmsPage() {
  const {
    hydrated,
    state,
    saveSlides,
    saveHomepageBlocks,
    saveStorefrontTheme,
    saveShopMegaMenu,
    savePage,
    markContactMessageStatus,
  } = useApp();

  const [selectedPage, setSelectedPage] = useState<CmsPage>(state.pages[0]);

  const hydrationKey = hydrated ? 'hydrated' : 'initial';
  const storefrontDesign = resolveSectionDesign(null, state.settings.storefrontTheme);
  const sampleProduct =
    state.products.find((p) => p.status === 'published' && p.stockQty > 0) ??
    state.products[0] ??
    null;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
          CMS &amp; Dynamic Storefront
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Customize storefront theme colors, navigation mega menu, product card design, Grid/Carousel
          section layouts, hero slider campaigns, and static pages.
        </p>
      </div>

      {/* Navigation & Shop Mega Menu Configurator */}
      <ShopMegaMenuEditor
        key={`megamenu-${hydrationKey}`}
        initialConfig={state.settings.shopMegaMenu}
        categories={state.categories}
        products={state.products}
        primaryColor={storefrontDesign.primaryColor}
        onSave={saveShopMegaMenu}
      />

      {/* Storefront Theme & Product Card Customizer */}
      <StorefrontAppearanceEditor
        key={`theme-${hydrationKey}`}
        initialTheme={state.settings.storefrontTheme}
        sampleProduct={sampleProduct}
        onSave={saveStorefrontTheme}
      />

      {/* Homepage Section Builder */}
      <HomepageSectionBuilder
        key={`blocks-${hydrationKey}`}
        initialBlocks={state.homepageBlocks}
        categories={state.categories}
        products={state.products}
        onSave={saveHomepageBlocks}
      />

      {/* Hero Slider Manager */}
      <SlidesEditor
        key={`slides-${hydrationKey}`}
        initialSlides={state.slides}
        onSave={saveSlides}
      />

      {/* Pages Editor & Contact Inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Static Pages
            </h2>
            <select
              value={selectedPage?.id ?? ''}
              onChange={(e) => {
                const found = state.pages.find((p) => p.id === e.target.value);
                if (found) setSelectedPage({ ...found });
              }}
              aria-label="Select CMS page"
              className="px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
            >
              {state.pages.map((p) => (
                <option key={p.id} value={p.id}>
                  /{p.slug} — {p.title}
                </option>
              ))}
            </select>
          </div>

          {selectedPage && (
            <div className="space-y-3">
              <input
                type="text"
                value={selectedPage.title}
                onChange={(e) => setSelectedPage({ ...selectedPage, title: e.target.value })}
                aria-label="Page title"
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              />
              <textarea
                rows={6}
                value={selectedPage.content}
                onChange={(e) => setSelectedPage({ ...selectedPage, content: e.target.value })}
                aria-label="Page content"
                className="w-full px-3 py-2 text-xs leading-relaxed border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              />
              <button
                type="button"
                onClick={() => savePage(selectedPage)}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
              >
                Save Page
              </button>
            </div>
          )}
        </section>

        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Contact Inbox ({state.contactMessages.length})
          </h2>
          {state.contactMessages.length === 0 ? (
            <p className="text-xs text-slate-500">No contact inquiries yet.</p>
          ) : (
            <ul className="space-y-3">
              {state.contactMessages.map((msg) => (
                <li
                  key={msg.id}
                  className="p-3.5 rounded-md border border-slate-200 dark:border-slate-800 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {msg.subject}
                    </span>
                    <span className="capitalize font-mono text-slate-500">{msg.status}</span>
                  </div>
                  <p className="text-slate-500">
                    {msg.name} ({msg.email}) · {msg.createdAt.slice(0, 10)}
                  </p>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{msg.message}</p>
                  {msg.status === 'new' && (
                    <button
                      type="button"
                      onClick={() => markContactMessageStatus(msg.id, 'replied')}
                      className="text-teal-800 dark:text-teal-400 font-medium hover:underline cursor-pointer"
                    >
                      Mark as replied
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
