'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, Search, X } from 'lucide-react';
import {
  filterAndPaginateOptions,
  type ComboboxOption,
  type ComboboxPageResult,
} from '@/lib/searchable-combobox';

export interface AsyncComboboxLoadParams {
  query: string;
  limit: number;
  signal: AbortSignal;
}

interface SearchableComboboxProps {
  id?: string;
  value: string;
  options?: ComboboxOption[];
  selectedOption?: ComboboxOption | null;
  asyncLoader?: (params: AsyncComboboxLoadParams) => Promise<ComboboxPageResult>;
  /** Primitive key (e.g. "product:12:MAD") that re-syncs open async results when upstream data changes */
  syncKey?: string;
  onChange: (value: string, option?: ComboboxOption) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  pageSize?: number;
  debounceMs?: number;
  align?: 'left' | 'right';
  popoverWidthClass?: string;
  triggerClassName?: string;
  ariaLabel?: string;
  testId?: string;
}

const EMPTY_PAGE: ComboboxPageResult = {
  items: [],
  totalMatches: 0,
  hasMore: false,
  remainingCount: 0,
};

export function SearchableCombobox({
  id,
  value,
  options,
  selectedOption: controlledSelectedOption,
  asyncLoader,
  syncKey = '',
  onChange,
  placeholder = 'Select an option...',
  searchPlaceholder = 'Type to search...',
  emptyMessage = 'No matching results found.',
  pageSize = 6,
  debounceMs = 140,
  align = 'left',
  popoverWidthClass = 'w-full min-w-[240px]',
  triggerClassName = '',
  ariaLabel,
  testId,
}: SearchableComboboxProps) {
  const generatedId = useId();
  const listboxId = `${id ?? generatedId}-listbox`;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const isAsync = typeof asyncLoader === 'function';
  const asyncLoaderRef = useRef(asyncLoader);

  useEffect(() => {
    asyncLoaderRef.current = asyncLoader;
  }, [asyncLoader]);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(pageSize);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [asyncPage, setAsyncPage] = useState<ComboboxPageResult>(EMPTY_PAGE);
  const [isLoading, setIsLoading] = useState(false);
  const [cachedSelected, setCachedSelected] = useState<ComboboxOption | null>(null);

  const selectedOption = useMemo(() => {
    if (controlledSelectedOption !== undefined) {
      return controlledSelectedOption;
    }
    const fromStatic = options?.find((opt) => opt.value === value);
    if (fromStatic) return fromStatic;
    const fromAsync = asyncPage.items.find((opt) => opt.value === value);
    if (fromAsync) return fromAsync;
    if (cachedSelected && cachedSelected.value === value) return cachedSelected;
    return null;
  }, [controlledSelectedOption, options, value, asyncPage.items, cachedSelected]);

  // Local lazy filtering when asyncLoader is not supplied
  const localPaged = useMemo(() => {
    if (!open || isAsync) return EMPTY_PAGE;
    return filterAndPaginateOptions(options ?? [], query, visibleLimit);
  }, [open, isAsync, options, query, visibleLimit]);

  // Async server-synced fetch when open (debounced on query edits, immediate on open/load-more)
  useEffect(() => {
    if (!open || !isAsync) return;

    const controller = new AbortController();
    const delay = query.trim().length > 0 ? debounceMs : 0;

    const timer = window.setTimeout(async () => {
      if (controller.signal.aborted) return;
      setIsLoading(true);
      try {
        const loader = asyncLoaderRef.current;
        if (!loader) {
          setIsLoading(false);
          return;
        }
        const result = await loader({
          query,
          limit: visibleLimit,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setAsyncPage(result);
          setIsLoading(false);
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError' && !controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }, delay);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, isAsync, query, visibleLimit, syncKey, debounceMs]);

  const paged = isAsync ? asyncPage : localPaged;

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  const openMenu = () => {
    setQuery('');
    setVisibleLimit(pageSize);
    setHighlightedIndex(0);
    setOpen(true);
    requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
  };

  const toggleMenu = () => {
    if (open) {
      setOpen(false);
    } else {
      openMenu();
    }
  };

  const handleSelect = (opt: ComboboxOption) => {
    setCachedSelected(opt);
    onChange(opt.value, opt);
    setOpen(false);
    setQuery('');
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (paged.items.length > 0) {
        setHighlightedIndex((prev) => (prev + 1) % paged.items.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (paged.items.length > 0) {
        setHighlightedIndex((prev) => (prev - 1 + paged.items.length) % paged.items.length);
      }
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const target = paged.items[highlightedIndex];
      if (target) {
        handleSelect(target);
      }
    }
  };

  return (
    <div ref={containerRef} className="relative" data-testid={testId}>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listboxId}
        aria-haspopup="listbox"
        onClick={toggleMenu}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs text-left border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 hover:border-slate-300 dark:hover:border-slate-600 focus:outline-none focus:border-teal-700 transition-colors cursor-pointer ${triggerClassName}`}
      >
        <span
          className={
            selectedOption
              ? 'text-slate-900 dark:text-slate-100 truncate'
              : 'text-slate-400 truncate'
          }
        >
          {selectedOption ? (
            <>
              <span className="font-medium">{selectedOption.label}</span>
              {selectedOption.meta && (
                <span className="text-slate-500 dark:text-slate-400 font-normal">
                  {' '}
                  ({selectedOption.meta})
                </span>
              )}
            </>
          ) : (
            placeholder
          )}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          className={`absolute z-40 mt-1.5 ${popoverWidthClass} ${
            align === 'right' ? 'right-0' : 'left-0'
          } bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md shadow-lg overflow-hidden`}
        >
          {/* Sticky Search Input */}
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 space-y-1.5">
            <div className="relative">
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 text-teal-700 animate-spin absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              ) : (
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              )}
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setVisibleLimit(pageSize);
                  setHighlightedIndex(0);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                data-testid={testId ? `${testId}-search` : undefined}
                className="w-full pl-8 pr-7 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setVisibleLimit(pageSize);
                    setHighlightedIndex(0);
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="flex items-center justify-between px-0.5 text-[11px] text-slate-500">
              <span>
                {isLoading && paged.items.length === 0
                  ? 'Syncing results...'
                  : `Showing ${paged.items.length} of ${paged.totalMatches}`}
              </span>
              {query.trim() && (
                <span className="font-mono text-teal-800 dark:text-teal-400 truncate max-w-[140px]">
                  “{query.trim()}”
                </span>
              )}
            </div>
          </div>

          {/* Bounded Option List */}
          <ul
            id={listboxId}
            role="listbox"
            className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800"
          >
            {isLoading && paged.items.length === 0 ? (
              <li className="px-3 py-5 text-xs text-slate-500 text-center">Loading matches...</li>
            ) : paged.items.length === 0 ? (
              <li className="px-3 py-5 text-xs text-slate-500 text-center">{emptyMessage}</li>
            ) : (
              paged.items.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <li key={opt.value} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => handleSelect(opt)}
                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-teal-50/80 dark:bg-teal-950/40'
                          : isHighlighted
                            ? 'bg-slate-50 dark:bg-slate-800/70'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                            {opt.label}
                          </span>
                          {opt.badge && (
                            <span className="text-[10px] font-mono text-amber-700 dark:text-amber-400 shrink-0">
                              · {opt.badge}
                            </span>
                          )}
                        </div>
                        {opt.subtitle && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {opt.subtitle}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {opt.meta && (
                          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {opt.meta}
                          </span>
                        )}
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                        )}
                      </div>
                    </button>
                  </li>
                );
              })
            )}
          </ul>

          {/* Incremental Load More Footer */}
          {paged.hasMore && (
            <div className="p-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-center">
              <button
                type="button"
                disabled={isLoading}
                data-testid={testId ? `${testId}-load-more` : undefined}
                onClick={() => setVisibleLimit((prev) => prev + pageSize)}
                className="text-xs font-medium text-teal-800 dark:text-teal-400 hover:underline disabled:opacity-50 cursor-pointer"
              >
                {isLoading ? 'Loading...' : `Load more (${paged.remainingCount} remaining)`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
