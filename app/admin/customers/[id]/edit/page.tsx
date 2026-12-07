'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AdminCustomerForm } from '@/components/admin/AdminCustomerForm';
import { useApp } from '@/lib/store';

export default function AdminEditCustomerPage() {
  const params = useParams<{ id: string }>();
  const { state } = useApp();
  const user = state.users.find((u) => u.id === params?.id);

  if (!user) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-8 text-center space-y-3">
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
          Customer account not found.
        </p>
        <Link
          href="/admin/customers"
          className="inline-flex px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md"
        >
          Return to Customers
        </Link>
      </div>
    );
  }

  return <AdminCustomerForm key={user.id} existingUser={user} />;
}
