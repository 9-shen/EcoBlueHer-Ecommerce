'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { CATEGORY_PAGE_SIZE, searchAndPaginateCategories } from '@/lib/product-media';
import type { Category } from '@/lib/types';

interface SearchableCategorySelectProps {
  id?: string;
  categories: Category[];
  value: string;
  onChange: (categoryId: string) => void;
  placeholder?: string;
  allowNone?: boolean;
  noneLabel?: string;
}

export function SearchableCategorySelect({
  id = 'prod-category',
  categories,
  value,
  onChange,
  placeholder = 'Select a category...',
  allowNone = false,
  noneLabel = 'None (Top-Level)',
}: SearchableCategorySelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(CATEGORY_PAGE_SIZE);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selectedLabel = useMemo(() => {
    if (!value) return allowNone ? noneLabel : '';
    const cat = categories.find((c) => c.id === value);
    if (!cat) return allowNone ? noneLabel : '';
    const parent = cat.parentId ? categories.find((c) => c.id === cat.parentId) : null;
    return parent ? `${parent.name} › ${cat.name}` : cat.name;
  }, [categories, value, allowNone, noneLabel]);

  const { items, totalMatches, hasMore } = useMemo(
    () => searchAndPaginateCategories(categories, query, limit),
    [categories, query, limit]
  );

  const showNoneOption =
    allowNone &&
    (!query.trim() || noneLabel.toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 10);

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setQuery('');
        setLimit(CATEGORY_PAGE_SIZE);
      }
      return next;
    });
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={`${id}-listbox`}
        onClick={handleToggle}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-sm text-left border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 hover:border-slate-300 dark:hover:border-slate-600 cursor-pointer"
      >
        <span className={selectedLabel ? 'truncate' : 'truncate text-slate-400'}>
          {selectedLabel || placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute z-30 mt-1.5 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg overflow-hidden">
          <div className="p-2 border-b border-slate-100 dark:border-slate-800">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setLimit(CATEGORY_PAGE_SIZE);
                }}
                placeholder="Search categories..."
                aria-label="Search categories"
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setLimit(CATEGORY_PAGE_SIZE);
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear category search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="mt-1.5 px-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
              Showing {items.length} of {totalMatches}{' '}
              {totalMatches === 1 ? 'category' : 'categories'}
            </p>
          </div>

          <ul
            id={`${id}-listbox`}
            role="listbox"
            className="max-h-56 overflow-y-auto py-1 divide-y divide-slate-50 dark:divide-slate-800/60"
          >
            {showNoneOption && (
              <li role="option" aria-selected={value === ''}>
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs text-left cursor-pointer transition-colors ${
                    value === ''
                      ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-300 font-medium'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate">{noneLabel}</span>
                  {value === '' && <Check className="w-3.5 h-3.5 text-teal-700 shrink-0" />}
                </button>
              </li>
            )}

            {items.length === 0 && !showNoneOption ? (
              <li className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                No matching categories found.
              </li>
            ) : (
              items.map((opt) => {
                const isSelected = opt.id === value;
                return (
                  <li key={opt.id} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(opt.id);
                        setOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs text-left cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-300 font-medium'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="truncate">{opt.displayLabel}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-teal-700 shrink-0" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>

          {hasMore && (
            <div className="p-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <button
                type="button"
                onClick={() => setLimit((prev) => prev + CATEGORY_PAGE_SIZE)}
                className="w-full py-1.5 text-xs font-medium text-teal-800 dark:text-teal-400 hover:underline cursor-pointer"
              >
                Load more categories ({totalMatches - items.length} remaining)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
