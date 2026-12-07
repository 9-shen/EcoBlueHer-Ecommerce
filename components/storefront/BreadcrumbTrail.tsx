'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';
import type { BreadcrumbItem } from '@/lib/category-breadcrumbs';

interface BreadcrumbTrailProps {
  items: BreadcrumbItem[];
  onItemClick?: (item: BreadcrumbItem) => void;
  className?: string;
}

export function BreadcrumbTrail({
  items,
  onItemClick,
  className = 'mb-6',
}: BreadcrumbTrailProps) {
  if (items.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          const isHome = idx === 0 && item.href === '/';

          return (
            <li key={`${item.label}-${idx}`} className="inline-flex items-center gap-1.5 min-w-0">
              {idx > 0 && (
                <ChevronRight
                  aria-hidden="true"
                  className="w-3.5 h-3.5 text-slate-300 shrink-0"
                />
              )}
              {isLast || !item.href ? (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className="font-medium text-slate-900 truncate max-w-[240px] sm:max-w-xs"
                >
                  {item.label}
                </span>
              ) : (
                <Link
                  href={item.href}
                  onClick={() => onItemClick?.(item)}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-teal-800 transition-colors truncate max-w-[200px]"
                >
                  {isHome && <Home aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />}
                  <span>{item.label}</span>
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
