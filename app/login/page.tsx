'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { StorefrontShell } from '@/components/StorefrontShell';
import { useApp } from '@/lib/store';

export default function LoginPage() {
  const router = useRouter();
  const { login, loginAsDemoUser } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = login(email, password);
    if (!res.ok || !res.user) {
      setError(res.error ?? 'Sign in failed.');
      return;
    }
    router.push(res.user.role === 'super_admin' || res.user.role === 'manager' ? '/admin' : '/account');
  };

  const handleDemoLogin = (userId: string, destination: string) => {
    const user = loginAsDemoUser(userId);
    if (user) {
      router.push(destination);
    }
  };

  return (
    <StorefrontShell>
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8">
          <h1 className="font-display text-2xl font-medium text-slate-900">Sign In</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Access your orders, affiliate links, referral network, or store administration. Sessions are
            stored in localStorage for rapid prototyping.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 mb-1">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nadia@daratlas.ma"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-md bg-white text-slate-900"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 mb-1">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="password123"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-md bg-white text-slate-900"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md transition-colors cursor-pointer"
            >
              Sign In
            </button>
          </form>

          <p className="mt-5 text-xs text-slate-600 text-center">
            New to ecoblueher?{' '}
            <Link href="/register" className="font-semibold text-teal-800 hover:underline">
              Create an account
            </Link>
          </p>

          {/* Prototype One-Click Role Switcher */}
          <div className="mt-8 pt-6 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-900">Quick Prototype Accounts</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Password for all demo accounts is <span className="font-mono">password123</span>.
            </p>
            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => handleDemoLogin('u-admin', '/admin')}
                className="w-full flex items-center justify-between px-4 py-2.5 text-left border border-slate-200 hover:border-teal-800 rounded-md transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">Karim El Fassi</p>
                  <p className="text-xs text-slate-500">Super Admin · admin@daratlas.ma</p>
                </div>
                <span className="text-xs font-medium text-teal-800">Open Admin →</span>
              </button>

              <button
                type="button"
                onClick={() => handleDemoLogin('u-nadia', '/account')}
                className="w-full flex items-center justify-between px-4 py-2.5 text-left border border-slate-200 hover:border-teal-800 rounded-md transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">Nadia Benali</p>
                  <p className="text-xs text-slate-500">Affiliate & Referral Leader · nadia@daratlas.ma</p>
                </div>
                <span className="text-xs font-medium text-teal-800">Open Portal →</span>
              </button>

              <button
                type="button"
                onClick={() => handleDemoLogin('u-driss', '/account')}
                className="w-full flex items-center justify-between px-4 py-2.5 text-left border border-slate-200 hover:border-teal-800 rounded-md transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">Driss Mansouri</p>
                  <p className="text-xs text-slate-500">Customer (Level 3 Downline) · driss@daratlas.ma</p>
                </div>
                <span className="text-xs font-medium text-teal-800">Open Portal →</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </StorefrontShell>
  );
}
