'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { ProductForm } from '@/components/admin/ProductForm';
import { useApp } from '@/lib/store';

export default function EditAdminProductPage() {
  const params = useParams<{ id: string }>();
  const { state } = useApp();

  const product = state.products.find((p) => p.id === params.id);

  if (!product) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-12 text-center max-w-lg mx-auto">
        <h1 className="font-display text-xl font-medium text-slate-900 dark:text-white">
          Product Not Found
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          This product may have been deleted from the catalog.
        </p>
        <Link
          href="/admin/products"
          className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Products
        </Link>
      </div>
    );
  }

  return <ProductForm key={product.id} existingProduct={product} />;
}
