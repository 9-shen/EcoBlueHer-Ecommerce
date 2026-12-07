'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PaginatedResult } from '@/lib/customer-table-query';

interface TablePaginationProps<T> {
  meta: Pick<
    PaginatedResult<T>,
    'page' | 'pageSize' | 'totalItems' | 'totalPages' | 'startIndex' | 'endIndex'
  >;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  pageSizeOptions?: number[];
  testId?: string;
}

export function TablePagination<T>({
  meta,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [5, 10, 20, 50],
  testId,
}: TablePaginationProps<T>) {
  const hasPrev = meta.page > 1;
  const hasNext = meta.page < meta.totalPages;

  return (
    <div
      data-testid={testId}
      className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 flex flex-wrap items-center justify-between gap-3 text-xs"
    >
      <p className="text-slate-600 dark:text-slate-400 font-mono tabular-nums">
        {meta.totalItems === 0
          ? 'Showing 0 results'
          : `Showing ${meta.startIndex}–${meta.endIndex} of ${meta.totalItems}`}
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
          <span>Rows</span>
          <select
            value={meta.pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="Rows per page"
            className="px-2 py-1 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded cursor-pointer text-slate-800 dark:text-slate-200"
          >
            {pageSizeOptions.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            disabled={!hasPrev}
            onClick={() => onPageChange(meta.page - 1)}
            aria-label="Previous page"
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded hover:border-teal-700 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Prev
          </button>

          <span className="px-2 font-mono tabular-nums text-slate-700 dark:text-slate-300">
            Page {meta.page} / {meta.totalPages}
          </span>

          <button
            type="button"
            disabled={!hasNext}
            onClick={() => onPageChange(meta.page + 1)}
            aria-label="Next page"
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded hover:border-teal-700 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
          >
            Next
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
