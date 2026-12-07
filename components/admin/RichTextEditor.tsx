'use client';

import React, { useRef, useState } from 'react';
import Markdown from 'react-markdown';
import {
  Bold,
  Eye,
  Heading2,
  Italic,
  Link2,
  List,
  ListOrdered,
  PencilLine,
  Quote,
} from 'lucide-react';

interface RichTextEditorProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

type ToolbarAction =
  | {
      label: string;
      icon: typeof Bold;
      kind: 'wrap';
      prefix: string;
      suffix: string;
      fallbackText: string;
    }
  | {
      label: string;
      icon: typeof Bold;
      kind: 'line';
      linePrefix: string;
      fallbackText: string;
    };

const TOOLBAR_ACTIONS: ToolbarAction[] = [
  {
    label: 'Heading',
    icon: Heading2,
    kind: 'line',
    linePrefix: '## ',
    fallbackText: 'Craft & Provenance',
  },
  {
    label: 'Bold',
    icon: Bold,
    kind: 'wrap',
    prefix: '**',
    suffix: '**',
    fallbackText: 'bold text',
  },
  {
    label: 'Italic',
    icon: Italic,
    kind: 'wrap',
    prefix: '*',
    suffix: '*',
    fallbackText: 'italic text',
  },
  {
    label: 'Bullet List',
    icon: List,
    kind: 'line',
    linePrefix: '- ',
    fallbackText: 'Handcrafted detail',
  },
  {
    label: 'Numbered List',
    icon: ListOrdered,
    kind: 'line',
    linePrefix: '1. ',
    fallbackText: 'Care instruction',
  },
  {
    label: 'Quote',
    icon: Quote,
    kind: 'line',
    linePrefix: '> ',
    fallbackText: 'Artisan studio note',
  },
  {
    label: 'Insert Link',
    icon: Link2,
    kind: 'wrap',
    prefix: '[',
    suffix: '](https://daratlas.ma)',
    fallbackText: 'atelier guide',
  },
];

export function RichTextEditor({
  id = 'prod-long-desc',
  value,
  onChange,
  placeholder = 'Write a rich product narrative, materials breakdown, and care instructions...',
}: RichTextEditorProps) {
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const handleToolbarAction = (action: ToolbarAction) => {
    const el = textareaRef.current;
    if (action.kind === 'wrap') {
      if (!el) {
        onChange(`${value}${action.prefix}${action.fallbackText}${action.suffix}`);
        return;
      }
      const start = el.selectionStart ?? value.length;
      const end = el.selectionEnd ?? value.length;
      const selected = value.slice(start, end) || action.fallbackText;
      const nextValue =
        value.slice(0, start) + action.prefix + selected + action.suffix + value.slice(end);
      onChange(nextValue);

      requestAnimationFrame(() => {
        el.focus();
        const selStart = start + action.prefix.length;
        el.setSelectionRange(selStart, selStart + selected.length);
      });
      return;
    }

    if (!el) {
      onChange(`${value}${value ? '\n' : ''}${action.linePrefix}${action.fallbackText}`);
      return;
    }

    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || action.fallbackText;
    const formatted = selected
      .split('\n')
      .map((line) => `${action.linePrefix}${line}`)
      .join('\n');
    const needsLeadingNewline = start > 0 && value[start - 1] !== '\n';
    const insertion = (needsLeadingNewline ? '\n' : '') + formatted;
    const nextValue = value.slice(0, start) + insertion + value.slice(end);
    onChange(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + insertion.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  return (
    <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden bg-white dark:bg-slate-950">
      {/* Toolbar */}
      <div className="px-2.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex flex-wrap items-center gap-0.5"
          role="toolbar"
          aria-label="Text formatting"
        >
          {TOOLBAR_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                type="button"
                title={action.label}
                aria-label={action.label}
                disabled={mode === 'preview'}
                onClick={() => handleToolbarAction(action)}
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-40 rounded cursor-pointer"
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>

        <div className="inline-flex p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-md">
          <button
            type="button"
            onClick={() => setMode('write')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
              mode === 'write'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <PencilLine className="w-3.5 h-3.5" />
            Write
          </button>
          <button
            type="button"
            onClick={() => setMode('preview')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
              mode === 'preview'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Preview
          </button>
        </div>
      </div>

      {/* Editor or Live Preview */}
      {mode === 'write' ? (
        <textarea
          id={id}
          ref={textareaRef}
          rows={7}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full p-3.5 text-sm leading-relaxed text-slate-900 dark:text-slate-100 bg-transparent focus:outline-none resize-y"
        />
      ) : (
        <div className="min-h-[11rem] p-4 text-sm text-slate-700 dark:text-slate-200 prose prose-sm dark:prose-invert max-w-none">
          {value.trim() ? (
            <Markdown>{value}</Markdown>
          ) : (
            <p className="text-slate-400 italic">Nothing to preview yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
