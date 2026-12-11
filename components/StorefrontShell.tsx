'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Menu, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatMoney, getEffectiveProductPrice } from '@/lib/commission-engine';
import { formatVariationLabel, getEffectiveVariationPrice } from '@/lib/product-variants';
import { useApp } from '@/lib/store';
import { SafeImage } from './SafeImage';
import type { CurrencyCode } from '@/lib/types';

function ReferralCaptureListener() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { captureReferralCode } = useApp();
  const refCode = searchParams.get('ref');

  useEffect(() => {
    if (refCode) {
      captureReferralCode(refCode, pathname);
    }
  }, [refCode, pathname, captureReferralCode]);

  return null;
}

export function StorefrontShell({
  children,
  fullWidth = false,
}: {
  children: React.ReactNode;
  fullWidth?: boolean;
}) {
  const containerClass = fullWidth
    ? 'w-full px-4 sm:px-6 lg:px-8'
    : 'max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12';
  const pathname = usePathname();
  const {
    state,
    currentUser,
    cart,
    cartOpen,
    setCartOpen,
    updateCartQty,
    removeFromCart,
    currency,
    setCurrency,
    attribution,
  } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const totalItems = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartLines = cart
    .map((ci) => {
      const product = state.products.find((p) => p.id === ci.productId);
      if (!product) return null;
      const variation = ci.variationId
        ? product.variations?.find((v) => v.id === ci.variationId)
        : undefined;
      const unitPrice = variation
        ? getEffectiveVariationPrice(variation)
        : getEffectiveProductPrice(product);
      const variationLabel =
        ci.variationLabel || (variation ? formatVariationLabel(variation.attributes) : undefined);
      return {
        ...ci,
        lineKey: `${ci.productId}::${ci.variationId ?? 'simple'}`,
        product,
        variation,
        variationLabel,
        displayImage: variation?.image || product.featuredImage,
        unitPrice,
        lineTotal: unitPrice * ci.quantity,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const cartSubtotal = cartLines.reduce((sum, l) => sum + l.lineTotal, 0);
  const cartCount = cartLines.reduce((sum, l) => sum + l.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-slate-900">
      <Suspense fallback={null}>
        <ReferralCaptureListener />
      </Suspense>

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FAFAFA]/95 backdrop-blur border-b border-slate-200">
        <div className={`${containerClass} h-16 flex items-center justify-between gap-8`}>
          {/* Zone 1: Single-line Brand Wordmark */}
          <Link
            href="/"
            className="font-display text-xl font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            {state.settings.storeName}
          </Link>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <Link
              href="/shop"
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                pathname.startsWith('/shop') ? 'text-slate-900 underline underline-offset-8 decoration-teal-700' : ''
              }`}
            >
              Shop
            </Link>
            <Link
              href="/about"
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                pathname === '/about' ? 'text-slate-900 underline underline-offset-8 decoration-teal-700' : ''
              }`}
            >
              About
            </Link>
            <Link
              href="/contact"
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                pathname === '/contact' ? 'text-slate-900 underline underline-offset-8 decoration-teal-700' : ''
              }`}
            >
              Contact
            </Link>
            <Link
              href={currentUser ? '/account' : '/login'}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                pathname.startsWith('/account') || pathname === '/login'
                  ? 'text-slate-900 underline underline-offset-8 decoration-teal-700'
                  : ''
              }`}
            >
              {currentUser ? 'Account' : 'Sign In'}
            </Link>
            <Link
              href="/admin"
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                pathname.startsWith('/admin') ? 'text-slate-900 underline underline-offset-8 decoration-teal-700' : ''
              }`}
            >
              Admin
            </Link>
          </nav>

          {/* Zone 3: 1 primary action + mobile menu button */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open shopping bag (${totalItems} items)`}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums">Bag ({totalItems})</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle mobile navigation"
              className="md:hidden p-2.5 text-slate-700 hover:text-slate-900 rounded-md border border-slate-200"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-slate-200 bg-white px-4 py-4 flex flex-col gap-3 text-sm font-medium text-slate-700"
          >
            <Link href="/shop" onClick={() => setMobileMenuOpen(false)} className="py-2">
              Shop Collection
            </Link>
            <Link href="/about" onClick={() => setMobileMenuOpen(false)} className="py-2">
              About
            </Link>
            <Link href="/contact" onClick={() => setMobileMenuOpen(false)} className="py-2">
              Contact
            </Link>
            <Link
              href={currentUser ? '/account' : '/login'}
              onClick={() => setMobileMenuOpen(false)}
              className="py-2"
            >
              {currentUser ? `Account (${currentUser.name})` : 'Sign In / Register'}
            </Link>
            <Link href="/admin" onClick={() => setMobileMenuOpen(false)} className="py-2 text-teal-800">
              Admin Dashboard
            </Link>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Editorial Footer */}
      <footer className="bg-white border-t border-slate-200 mt-20">
        <div className={`${containerClass} py-14`}>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
            <div className="md:col-span-2">
              <p className="font-display text-lg font-semibold text-slate-900">
                {state.settings.storeName}
              </p>
              <p className="mt-3 text-sm text-slate-600 max-w-md leading-relaxed">
                {state.settings.tagline}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span>Cash on Delivery</span>
                <span aria-hidden="true">·</span>
                <span>Bank Wire</span>
                <span aria-hidden="true">·</span>
                <span>YouCan Pay</span>
                <span aria-hidden="true">·</span>
                <span>PayPal</span>
              </div>
              {attribution && (
                <p className="mt-4 text-xs text-teal-800 font-mono">
                  Partner referral active: {attribution.code}
                </p>
              )}
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900">Explore</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
                <li>
                  <Link href="/shop" className="hover:text-slate-900">
                    All Products
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="hover:text-slate-900">
                    Craft & Provenance
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="hover:text-slate-900">
                    Contact Studio
                  </Link>
                </li>
                <li>
                  <Link href="/account/affiliate" className="hover:text-slate-900">
                    Affiliate & Partner Program
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900">Display Currency</h3>
              <div className="mt-4 inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                {(['MAD', 'EUR', 'USD'] as CurrencyCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setCurrency(code)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                      currency === code
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
              <p className="mt-5 text-xs text-slate-500 leading-relaxed">
                {state.settings.address}
                <br />
                {state.settings.supportEmail}
              </p>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <p>© 2026 {state.settings.storeName}. All rights reserved.</p>
            <div className="flex items-center gap-5">
              <Link href="/account" className="hover:text-slate-900">
                Customer Portal
              </Link>
              <Link href="/admin" className="hover:text-slate-900">
                Admin Back Office
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Slide-Over Cart Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping Bag">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            onClick={() => setCartOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-slate-200">
            <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Shopping Bag ({totalItems})
              </h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close shopping bag"
                className="p-2 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {cartLines.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <ShoppingBag className="w-10 h-10 text-slate-300 mb-3 stroke-[1.5]" />
                  <p className="text-sm font-medium text-slate-900">Your shopping bag is empty</p>
                  <p className="text-xs text-slate-500 mt-1 max-w-xs">
                    Explore handcrafted lighting, mineral ceramics, and Souss Valley apothecary.
                  </p>
                  <Link
                    href="/shop"
                    onClick={() => setCartOpen(false)}
                    className="mt-5 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-teal-800 rounded-md transition-colors"
                  >
                    Browse Collection
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {cartLines.map((line) => (
                    <li key={line.lineKey} className="py-4 flex gap-4">
                      <div className="w-20 h-20 rounded-md overflow-hidden bg-slate-100 shrink-0">
                        <SafeImage
                          src={line.displayImage}
                          alt={line.product.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Link
                              href={`/product/${line.product.slug}`}
                              onClick={() => setCartOpen(false)}
                              className="block text-sm font-semibold text-slate-900 hover:text-teal-800 truncate"
                            >
                              {line.product.title}
                            </Link>
                            {line.variationLabel && (
                              <p className="text-xs text-teal-800 mt-0.5 truncate">
                                {line.variationLabel}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(line.productId, line.variationId)}
                            aria-label={`Remove ${line.product.title}`}
                            className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          {formatMoney(line.unitPrice, currency)} each
                        </p>
                        <div className="mt-3 flex items-center justify-between">
                          <div className="inline-flex items-center border border-slate-200 rounded-md">
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(line.productId, line.quantity - 1, line.variationId)
                              }
                              aria-label={`Decrease quantity of ${line.product.title}`}
                              className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-3 text-xs font-mono tabular-nums text-slate-900">
                              {line.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(line.productId, line.quantity + 1, line.variationId)
                              }
                              aria-label={`Increase quantity of ${line.product.title}`}
                              className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                            {formatMoney(line.lineTotal, currency)}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {cartLines.length > 0 && (
              <div className="border-t border-slate-200 px-6 py-5 bg-slate-50">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">Subtotal</span>
                  <span className="font-semibold font-mono tabular-nums text-slate-900">
                    {formatMoney(cartSubtotal, currency)}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-500">
                  {state.settings.freeShippingByQtyEnabled && state.settings.freeShippingMinQty > 0
                    ? cartCount > state.settings.freeShippingMinQty
                      ? `Qualifies for free shipping (over ${state.settings.freeShippingMinQty} items)!`
                      : `Add ${state.settings.freeShippingMinQty + 1 - cartCount} more ${state.settings.freeShippingMinQty + 1 - cartCount === 1 ? 'item' : 'items'} (over ${state.settings.freeShippingMinQty}) for free shipping.`
                    : state.settings.freeShippingThreshold > 0
                      ? cartSubtotal >= state.settings.freeShippingThreshold
                        ? 'Qualifies for complimentary delivery across Morocco.'
                        : `Add ${formatMoney(state.settings.freeShippingThreshold - cartSubtotal, currency)} more for complimentary delivery.`
                      : state.settings.flatShippingFee === 0
                        ? 'Complimentary delivery on all orders.'
                        : `Standard shipping: ${formatMoney(state.settings.flatShippingFee, currency)}.`}
                </p>
                <Link
                  href="/checkout"
                  onClick={() => setCartOpen(false)}
                  className="mt-4 w-full inline-flex items-center justify-center px-5 py-3 text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md transition-colors"
                >
                  Proceed to Checkout
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
