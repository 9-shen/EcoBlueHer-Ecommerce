'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AdminOrderForm } from '@/components/admin/AdminOrderForm';

function AdminNewOrderInner() {
  const searchParams = useSearchParams();
  const clientId = searchParams.get('clientId') ?? undefined;
  return <AdminOrderForm key={clientId ?? 'none'} initialClientId={clientId} />;
}

export default function AdminNewOrderPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading order builder...</div>}>
      <AdminNewOrderInner />
    </Suspense>
  );
}
