'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  CheckCircle2,
  Code2,
  Eraser,
  Eye,
  Heading2,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minus,
  Palette,
  Pencil,
  Plus,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Table2,
  Trash2,
  Underline,
  Undo2,
} from 'lucide-react';
import { RichDescriptionContent } from '@/components/RichDescriptionContent';
import { SafeImage } from '@/components/SafeImage';
import {
  DescriptionImageModal,
  type DescriptionImageModalResult,
  type MediaLibraryItem,
} from '@/components/admin/DescriptionImageModal';
import { DEFAULT_MAX_UPLOAD_MB, validateImageFile } from '@/lib/product-media';
import {
  getDescriptionImageAlignClass,
  getDescriptionImageWidthClass,
  type DescriptionImageAlign,
  type DescriptionImageWidth,
} from '@/lib/rich-description';
import {
  countWordsInBlocks,
  createRichBlockId,
  parseDescriptionToBlocks,
  parseRichHtmlToBlocks,
  sanitizeInlineHtml,
  serializeBlocksToHtml,
  stripHtmlTags,
  type RichBlock,
  type RichBlockType,
  type RichTextAlign,
} from '@/lib/rich-html';

interface RichTextEditorProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxUploadMb?: number;
  mediaLibrary?: MediaLibraryItem[];
}

type EditorMode = 'visual' | 'html' | 'preview';

const TEXT_COLORS = [
  { label: 'Slate', hex: '#0f172a' },
  { label: 'Charcoal', hex: '#334155' },
  { label: 'Muted Gray', hex: '#64748b' },
  { label: 'Deep Teal', hex: '#115e59' },
  { label: 'Teal', hex: '#0f766e' },
  { label: 'Emerald', hex: '#047857' },
  { label: 'Amber', hex: '#b45309' },
  { label: 'Crimson', hex: '#b91c1c' },
  { label: 'Cobalt', hex: '#1d4ed8' },
  { label: 'Plum', hex: '#6d28d9' },
];

const IMAGE_ALIGN_BUTTONS: Array<{
  value: DescriptionImageAlign;
  label: string;
  icon: typeof AlignLeft;
}> = [
  { value: 'left', label: 'Align left', icon: AlignLeft },
  { value: 'center', label: 'Align center', icon: AlignCenter },
  { value: 'right', label: 'Align right', icon: AlignRight },
  { value: 'full', label: 'Full width', icon: Maximize2 },
];

const WIDTH_OPTIONS: DescriptionImageWidth[] = ['25', '50', '75', '100'];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function makeEmptyParagraph(): RichBlock {
  return { id: createRichBlockId('p'), type: 'p', content: '' };
}

function getVisualTextClass(block: RichBlock): string {
  const align =
    block.align === 'center'
      ? 'text-center'
      : block.align === 'right'
        ? 'text-right'
        : block.align === 'justify'
          ? 'text-justify'
          : 'text-left';

  switch (block.type) {
    case 'h1':
      return `font-display text-2xl font-medium text-slate-900 dark:text-slate-100 leading-snug ${align}`;
    case 'h2':
      return `font-display text-xl font-medium text-slate-900 dark:text-slate-100 leading-snug ${align}`;
    case 'h3':
      return `text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug ${align}`;
    case 'blockquote':
      return `italic text-slate-600 dark:text-slate-300 leading-relaxed ${align}`;
    case 'ul':
    case 'ol':
      return `text-sm text-slate-800 dark:text-slate-200 leading-relaxed font-sans ${align}`;
    case 'p':
    default:
      return `text-sm text-slate-800 dark:text-slate-200 leading-relaxed ${align}`;
  }
}

export function RichTextEditor({
  id = 'prod-long-desc',
  value,
  onChange,
  placeholder = 'Write your product story, materials, and care instructions — or click Insert Image to add photos...',
  maxUploadMb = DEFAULT_MAX_UPLOAD_MB,
  mediaLibrary = [],
}: RichTextEditorProps) {
  const [mode, setMode] = useState<EditorMode>('visual');
  const [blocks, setBlocks] = useState<RichBlock[]>(() => {
    const parsed = parseDescriptionToBlocks(value);
    return parsed.length > 0 ? parsed : [makeEmptyParagraph()];
  });
  const [htmlDraft, setHtmlDraft] = useState<string>(() =>
    value.trim() ? serializeBlocksToHtml(parseDescriptionToBlocks(value)) : ''
  );
  const [lastSyncedValue, setLastSyncedValue] = useState<string>(value);

  const [activeBlockId, setActiveBlockId] = useState<string | null>(() => null);
  const [history, setHistory] = useState<RichBlock[][]>([]);
  const [future, setFuture] = useState<RichBlock[][]>([]);

  const [colorMenuOpen, setColorMenuOpen] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkText, setLinkText] = useState('');

  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [imageModalMode, setImageModalMode] = useState<'insert' | 'edit'>('insert');
  const [editingImageBlockId, setEditingImageBlockId] = useState<string | null>(null);
  const [insertAfterBlockId, setInsertAfterBlockId] = useState<string | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const textareaRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map());
  const htmlTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync external value resets cleanly (e.g. switching products in edit view) without useEffect setState
  if (value !== lastSyncedValue) {
    const parsed = parseDescriptionToBlocks(value);
    setBlocks(parsed.length > 0 ? parsed : [makeEmptyParagraph()]);
    setHtmlDraft(value.trim() ? serializeBlocksToHtml(parsed) : '');
    setLastSyncedValue(value);
  }

  const activeBlock = useMemo(
    () => blocks.find((b) => b.id === activeBlockId) ?? blocks[0] ?? null,
    [blocks, activeBlockId]
  );

  const stats = useMemo(() => {
    const imageCount = blocks.filter((b) => b.type === 'image').length;
    const words = countWordsInBlocks(blocks);
    return { imageCount, words };
  }, [blocks]);

  const showNotice = (kind: 'ok' | 'error', text: string) => {
    setNotice({ kind, text });
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    if (kind === 'ok') {
      noticeTimerRef.current = setTimeout(() => setNotice(null), 3200);
    }
  };

  const commitBlocks = (next: RichBlock[], pushUndo = true) => {
    const normalized = next.length > 0 ? next : [makeEmptyParagraph()];
    if (pushUndo) {
      setHistory((prev) => [...prev.slice(-24), blocks]);
      setFuture([]);
    }
    const serialized = serializeBlocksToHtml(normalized);
    setBlocks(normalized);
    setHtmlDraft(serialized);
    setLastSyncedValue(serialized);
    onChange(serialized);
  };

  const handleModeSwitch = (nextMode: EditorMode) => {
    setColorMenuOpen(false);
    if (mode === 'html' && nextMode !== 'html') {
      const parsed = parseRichHtmlToBlocks(htmlDraft);
      const normalized = parsed.length > 0 ? parsed : [makeEmptyParagraph()];
      const sanitized = serializeBlocksToHtml(normalized);
      setBlocks(normalized);
      setHtmlDraft(sanitized);
      setLastSyncedValue(sanitized);
      onChange(sanitized);
    } else if (nextMode === 'html') {
      setHtmlDraft(serializeBlocksToHtml(blocks));
    }
    setMode(nextMode);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setFuture((prev) => [blocks, ...prev.slice(0, 24)]);
    const serialized = serializeBlocksToHtml(previous);
    setBlocks(previous);
    setHtmlDraft(serialized);
    setLastSyncedValue(serialized);
    onChange(serialized);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((prev) => prev.slice(1));
    setHistory((prev) => [...prev.slice(-24), blocks]);
    const serialized = serializeBlocksToHtml(next);
    setBlocks(next);
    setHtmlDraft(serialized);
    setLastSyncedValue(serialized);
    onChange(serialized);
  };

  const insertBlock = (newBlock: RichBlock, afterId?: string | null) => {
    const targetId = afterId ?? activeBlock?.id ?? null;
    const idx = targetId ? blocks.findIndex((b) => b.id === targetId) : blocks.length - 1;
    const next = [...blocks];
    const insertAt = idx >= 0 ? idx + 1 : next.length;

    // Replace trailing empty paragraph when inserting first real block
    if (
      next.length === 1 &&
      next[0].type === 'p' &&
      !next[0].content.trim() &&
      newBlock.type !== 'p'
    ) {
      next.splice(0, 1, newBlock, makeEmptyParagraph());
    } else {
      next.splice(insertAt, 0, newBlock);
      if (newBlock.type === 'image' && insertAt === next.length - 1) {
        next.push(makeEmptyParagraph());
      }
    }

    commitBlocks(next);
    setActiveBlockId(newBlock.id);
    if (
      newBlock.type !== 'image' &&
      newBlock.type !== 'hr' &&
      newBlock.type !== 'table'
    ) {
      requestAnimationFrame(() => {
        textareaRefs.current.get(newBlock.id)?.focus();
      });
    }
  };

  const updateBlock = (blockId: string, patch: Partial<RichBlock>, pushUndo = false) => {
    const next = blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b));
    commitBlocks(next, pushUndo);
  };

  const moveBlock = (blockId: string, direction: 'up' | 'down') => {
    const idx = blocks.findIndex((b) => b.id === blockId);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= blocks.length) return;
    const next = [...blocks];
    const tmp = next[idx];
    next[idx] = next[swapIdx];
    next[swapIdx] = tmp;
    commitBlocks(next);
  };

  const removeBlock = (blockId: string) => {
    const next = blocks.filter((b) => b.id !== blockId);
    commitBlocks(next);
    if (activeBlockId === blockId) {
      setActiveBlockId(next[0]?.id ?? null);
    }
  };

  const applyInlineWrap = (openTag: string, closeTag: string, fallbackText: string) => {
    if (mode === 'html') {
      const el = htmlTextareaRef.current;
      const start = el?.selectionStart ?? htmlDraft.length;
      const end = el?.selectionEnd ?? htmlDraft.length;
      const selected = htmlDraft.slice(start, end) || fallbackText;
      const nextHtml =
        htmlDraft.slice(0, start) + openTag + selected + closeTag + htmlDraft.slice(end);
      setHtmlDraft(nextHtml);
      setLastSyncedValue(nextHtml);
      onChange(nextHtml);
      requestAnimationFrame(() => {
        el?.focus();
        el?.setSelectionRange(start + openTag.length, start + openTag.length + selected.length);
      });
      return;
    }

    const target = activeBlock;
    if (!target || target.type === 'image' || target.type === 'hr' || target.type === 'table') {
      const p = {
        id: createRichBlockId('p'),
        type: 'p' as const,
        content: `${openTag}${fallbackText}${closeTag}`,
      };
      insertBlock(p);
      return;
    }

    const el = textareaRefs.current.get(target.id);
    const current = target.content;
    const start = el?.selectionStart ?? current.length;
    const end = el?.selectionEnd ?? current.length;
    const selected = current.slice(start, end) || fallbackText;
    const updated = current.slice(0, start) + openTag + selected + closeTag + current.slice(end);
    updateBlock(target.id, { content: updated }, true);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + openTag.length, start + openTag.length + selected.length);
    });
  };

  const handleFormatChange = (nextType: RichBlockType) => {
    if (mode === 'html') {
      const tag = nextType === 'ul' || nextType === 'ol' ? nextType : nextType;
      const sample =
        tag === 'ul' || tag === 'ol'
          ? `<${tag}>\n  <li>Item one</li>\n  <li>Item two</li>\n</${tag}>`
          : `<${tag}>Heading or text</${tag}>`;
      const el = htmlTextareaRef.current;
      const start = el?.selectionStart ?? htmlDraft.length;
      const nextHtml =
        htmlDraft.slice(0, start) +
        (start > 0 ? '\n\n' : '') +
        sample +
        htmlDraft.slice(start);
      setHtmlDraft(nextHtml);
      setLastSyncedValue(nextHtml);
      onChange(nextHtml);
      return;
    }

    if (!activeBlock || activeBlock.type === 'image' || activeBlock.type === 'hr' || activeBlock.type === 'table') {
      insertBlock({
        id: createRichBlockId(nextType),
        type: nextType,
        content: nextType === 'ul' || nextType === 'ol' ? 'First item\nSecond item' : '',
      });
      return;
    }
    updateBlock(activeBlock.id, { type: nextType }, true);
    requestAnimationFrame(() => {
      textareaRefs.current.get(activeBlock.id)?.focus();
    });
  };

  const handleTextAlign = (align: RichTextAlign) => {
    if (!activeBlock) return;
    if (activeBlock.type === 'image' && activeBlock.image) {
      const imgAlign: DescriptionImageAlign =
        align === 'justify' ? 'full' : align;
      updateBlock(
        activeBlock.id,
        {
          image: {
            ...activeBlock.image,
            align: imgAlign,
            width: imgAlign === 'full' ? '100' : activeBlock.image.width,
          },
        },
        true
      );
      return;
    }
    if (activeBlock.type !== 'hr' && activeBlock.type !== 'table') {
      updateBlock(activeBlock.id, { align }, true);
    }
  };

  const handleClearFormatting = () => {
    if (mode === 'html') {
      const parsed = parseRichHtmlToBlocks(stripHtmlTags(htmlDraft));
      commitBlocks(parsed);
      return;
    }
    if (!activeBlock || activeBlock.type === 'image' || activeBlock.type === 'hr' || activeBlock.type === 'table') {
      return;
    }
    updateBlock(
      activeBlock.id,
      { content: stripHtmlTags(activeBlock.content), align: 'left' },
      true
    );
    showNotice('ok', 'Formatting cleared on selected block.');
  };

  const openInsertImageModal = (afterId?: string | null) => {
    setInsertAfterBlockId(afterId ?? activeBlock?.id ?? null);
    setEditingImageBlockId(null);
    setImageModalMode('insert');
    setImageModalOpen(true);
  };

  const openEditImageModal = (blockId: string) => {
    setEditingImageBlockId(blockId);
    setImageModalMode('edit');
    setImageModalOpen(true);
  };

  const handleImageConfirm = (result: DescriptionImageModalResult) => {
    if (mode === 'html') {
      const align = result.align;
      const width = align === 'full' ? '100' : result.width;
      const cap = result.caption?.trim()
        ? `\n  <figcaption>${result.caption.trim()}</figcaption>`
        : '';
      const figHtml = `<figure data-align="${align}" data-width="${width}">\n  <img src="${result.src}" alt="${result.alt}" data-align="${align}" data-width="${width}" />${cap}\n</figure>`;
      const el = htmlTextareaRef.current;
      const start = el?.selectionStart ?? htmlDraft.length;
      const nextHtml = `${htmlDraft.slice(0, start)}${start > 0 ? '\n\n' : ''}${figHtml}\n\n${htmlDraft.slice(start)}`;
      setHtmlDraft(nextHtml);
      setLastSyncedValue(nextHtml);
      onChange(nextHtml);
      setImageModalOpen(false);
      showNotice('ok', 'Image HTML inserted.');
      return;
    }

    if (imageModalMode === 'edit' && editingImageBlockId) {
      updateBlock(
        editingImageBlockId,
        {
          image: {
            src: result.src,
            alt: result.alt,
            caption: result.caption,
            align: result.align,
            width: result.align === 'full' ? '100' : result.width,
          },
        },
        true
      );
      showNotice('ok', 'Content image updated.');
    } else {
      insertBlock(
        {
          id: createRichBlockId('img'),
          type: 'image',
          content: '',
          image: {
            src: result.src,
            alt: result.alt,
            caption: result.caption,
            align: result.align,
            width: result.align === 'full' ? '100' : result.width,
          },
        },
        insertAfterBlockId
      );
      showNotice('ok', 'Image inserted into description.');
    }
    setImageModalOpen(false);
    setEditingImageBlockId(null);
  };

  const handleInsertTable = () => {
    const tableBlock: RichBlock = {
      id: createRichBlockId('tbl'),
      type: 'table',
      content: '',
      rows: [
        ['Specification', 'Detail'],
        ['Material', 'Handcrafted Atlas clay'],
        ['Origin', 'Fez Atelier, Morocco'],
      ],
    };
    insertBlock(tableBlock);
    showNotice('ok', 'Table inserted.');
  };

  const handleInsertLinkConfirm = () => {
    const cleanUrl = linkUrl.trim();
    if (!cleanUrl) {
      setLinkModalOpen(false);
      return;
    }
    const label = linkText.trim() || 'View details';
    const sanitized = sanitizeInlineHtml(`<a href="${cleanUrl}">${label}</a>`);
    if (sanitized.includes('<a ')) {
      const hrefMatch = sanitized.match(/href="([^"]+)"/);
      if (hrefMatch) {
        applyInlineWrap(`<a href="${hrefMatch[1]}">`, '</a>', label);
      }
    } else {
      showNotice('error', 'Please enter a valid http(s), mailto, or local /path link URL.');
    }
    setLinkModalOpen(false);
    setLinkUrl('https://');
    setLinkText('');
  };

  const handleFileEmbed = async (file: File) => {
    const check = validateImageFile(file, maxUploadMb);
    if (!check.ok) {
      showNotice('error', check.error);
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const alt =
        file.name
          .replace(/\.[^.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .trim() || 'Product detail image';
      insertBlock({
        id: createRichBlockId('img'),
        type: 'image',
        content: '',
        image: { src: dataUrl, alt, caption: '', align: 'center', width: '75' },
      });
      showNotice('ok', `Inserted "${file.name}".`);
    } catch {
      showNotice('error', `Could not read "${file.name}". Please try another image.`);
    }
  };

  const editingBlock = editingImageBlockId
    ? blocks.find((b) => b.id === editingImageBlockId)
    : undefined;

  const isPreview = mode === 'preview';
  const currentFormatValue: RichBlockType =
    activeBlock &&
    activeBlock.type !== 'image' &&
    activeBlock.type !== 'hr' &&
    activeBlock.type !== 'table'
      ? activeBlock.type
      : 'p';

  const statusPath =
    activeBlock?.type === 'image'
      ? 'figure › img'
      : activeBlock?.type === 'ul'
        ? 'ul › li'
        : activeBlock?.type === 'ol'
          ? 'ol › li'
          : activeBlock?.type ?? 'p';

  return (
    <div
      className={`border rounded-lg overflow-hidden bg-white dark:bg-slate-950 transition-colors ${
        isDragging
          ? 'border-teal-700 ring-2 ring-teal-700/20'
          : 'border-slate-300 dark:border-slate-700'
      }`}
      onDragOver={(e) => {
        if (Array.from(e.dataTransfer.types).includes('Files')) {
          e.preventDefault();
          setIsDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={(e) => {
        const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith('image/'));
        setIsDragging(false);
        if (!file) return;
        e.preventDefault();
        void handleFileEmbed(file);
      }}
    >
      {/* TinyMCE Top Bar: Format + Insert Image + Mode Switcher */}
      <div className="px-2.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => openInsertImageModal(activeBlock?.id)}
            disabled={isPreview}
            aria-label="Insert Image"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-45 rounded-md cursor-pointer transition-colors shadow-xs"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            Insert Image
          </button>

          <select
            aria-label="Text block format"
            disabled={isPreview}
            value={currentFormatValue}
            onChange={(e) => handleFormatChange(e.target.value as RichBlockType)}
            className="px-2 py-1 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 disabled:opacity-45 cursor-pointer"
          >
            <option value="p">Paragraph</option>
            <option value="h1">Heading 1</option>
            <option value="h2">Heading 2</option>
            <option value="h3">Heading 3</option>
            <option value="blockquote">Blockquote</option>
            <option value="ul">Bullet List</option>
            <option value="ol">Numbered List</option>
          </select>

          <div className="inline-flex items-center border-l border-slate-300 dark:border-slate-700 pl-1.5 gap-0.5">
            <button
              type="button"
              title="Undo"
              aria-label="Undo"
              disabled={history.length === 0 || isPreview || mode === 'html'}
              onClick={handleUndo}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 disabled:opacity-35 rounded cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Redo"
              aria-label="Redo"
              disabled={future.length === 0 || isPreview || mode === 'html'}
              onClick={handleRedo}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 disabled:opacity-35 rounded cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Visual / HTML Source / Preview Switcher */}
        <div
          className="inline-flex p-0.5 bg-slate-200/90 dark:bg-slate-800 rounded-md"
          role="tablist"
          aria-label="Editor view mode"
        >
          {[
            { id: 'visual' as const, label: 'Visual', icon: Pencil },
            { id: 'html' as const, label: 'HTML', icon: Code2 },
            { id: 'preview' as const, label: 'Preview', icon: Eye },
          ].map(({ id: tabId, label, icon: Icon }) => (
            <button
              key={tabId}
              type="button"
              role="tab"
              aria-selected={mode === tabId}
              onClick={() => handleModeSwitch(tabId)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded cursor-pointer transition-colors ${
                mode === tabId
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TinyMCE Second Row: Inline Formatting, Alignment, Lists, Color, Table, Link */}
      <div
        role="toolbar"
        aria-label="Rich text formatting toolbar"
        className="relative px-2.5 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex flex-wrap items-center gap-0.5"
      >
        <button
          type="button"
          title="Bold"
          aria-label="Bold"
          disabled={isPreview}
          onClick={() => applyInlineWrap('<strong>', '</strong>', 'bold text')}
          className="p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-800 disabled:opacity-40 rounded cursor-pointer"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Italic"
          aria-label="Italic"
          disabled={isPreview}
          onClick={() => applyInlineWrap('<em>', '</em>', 'italic text')}
          className="p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-800 disabled:opacity-40 rounded cursor-pointer"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Underline"
          aria-label="Underline"
          disabled={isPreview}
          onClick={() => applyInlineWrap('<u>', '</u>', 'underlined text')}
          className="p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-800 disabled:opacity-40 rounded cursor-pointer"
        >
          <Underline className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Strikethrough"
          aria-label="Strikethrough"
          disabled={isPreview}
          onClick={() => applyInlineWrap('<s>', '</s>', 'struck text')}
          className="p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-800 disabled:opacity-40 rounded cursor-pointer"
        >
          <Strikethrough className="w-3.5 h-3.5" />
        </button>

        {/* Text color picker */}
        <div className="relative">
          <button
            type="button"
            title="Text Color"
            aria-label="Text Color"
            aria-expanded={colorMenuOpen}
            disabled={isPreview}
            onClick={() => setColorMenuOpen((prev) => !prev)}
            className="p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-800 disabled:opacity-40 rounded cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5" />
          </button>
          {colorMenuOpen && (
            <div
              role="menu"
              className="absolute left-0 top-full mt-1 z-30 p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg w-44"
            >
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                Text Color
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.label}
                    aria-label={`Color ${c.label}`}
                    onClick={() => {
                      applyInlineWrap(`<span style="color:${c.hex}">`, '</span>', 'colored text');
                      setColorMenuOpen(false);
                    }}
                    className="w-6 h-6 rounded border border-slate-200 dark:border-slate-700 cursor-pointer hover:scale-110 transition-transform"
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <span aria-hidden="true" className="w-px h-4 bg-slate-300 dark:bg-slate-700 mx-1" />

        {/* Alignment */}
        {[
          { align: 'left' as const, label: 'Align Left', icon: AlignLeft },
          { align: 'center' as const, label: 'Align Center', icon: AlignCenter },
          { align: 'right' as const, label: 'Align Right', icon: AlignRight },
          { align: 'justify' as const, label: 'Justify', icon: AlignJustify },
        ].map(({ align, label, icon: Icon }) => (
          <button
            key={align}
            type="button"
            title={label}
            aria-label={label}
            disabled={isPreview || mode === 'html'}
            onClick={() => handleTextAlign(align)}
            className={`p-1.5 rounded cursor-pointer disabled:opacity-40 ${
              activeBlock?.align === align && mode === 'visual'
                ? 'bg-teal-100 text-teal-900 dark:bg-teal-900/50 dark:text-teal-200'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-800'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        ))}

        <span aria-hidden="true" className="w-px h-4 bg-slate-300 dark:bg-slate-700 mx-1" />

        <button
          type="button"
          title="Bullet List"
          aria-label="Bullet List"
          disabled={isPreview}
          onClick={() =>
            mode === 'visual'
              ? insertBlock({
                  id: createRichBlockId('ul'),
                  type: 'ul',
                  content: 'Key feature\nArtisan material',
                })
              : handleFormatChange('ul')
          }
          className="p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-800 disabled:opacity-40 rounded cursor-pointer"
        >
          <List className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Numbered List"
          aria-label="Numbered List"
          disabled={isPreview}
          onClick={() =>
            mode === 'visual'
              ? insertBlock({
                  id: createRichBlockId('ol'),
                  type: 'ol',
                  content: 'First step\nSecond step',
                })
              : handleFormatChange('ol')
          }
          className="p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-800 disabled:opacity-40 rounded cursor-pointer"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Blockquote"
          aria-label="Blockquote"
          disabled={isPreview}
          onClick={() =>
            mode === 'visual'
              ? insertBlock({
                  id: createRichBlockId('bq'),
                  type: 'blockquote',
                  content: 'Atelier craft note',
                })
              : handleFormatChange('blockquote')
          }
          className="p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-800 disabled:opacity-40 rounded cursor-pointer"
        >
          <Quote className="w-3.5 h-3.5" />
        </button>

        <span aria-hidden="true" className="w-px h-4 bg-slate-300 dark:bg-slate-700 mx-1" />

        <button
          type="button"
          title="Insert Link"
          aria-label="Insert Link"
          disabled={isPreview}
          onClick={() => setLinkModalOpen(true)}
          className="p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-800 disabled:opacity-40 rounded cursor-pointer"
        >
          <Link2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Insert Table"
          aria-label="Insert Table"
          disabled={isPreview || mode === 'html'}
          onClick={handleInsertTable}
          className="p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-800 disabled:opacity-40 rounded cursor-pointer"
        >
          <Table2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Horizontal Divider"
          aria-label="Horizontal Divider"
          disabled={isPreview}
          onClick={() =>
            mode === 'visual'
              ? insertBlock({ id: createRichBlockId('hr'), type: 'hr', content: '' })
              : applyInlineWrap('\n<hr />\n', '', '')
          }
          className="p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-800 disabled:opacity-40 rounded cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Clear Formatting"
          aria-label="Clear Formatting"
          disabled={isPreview}
          onClick={handleClearFormatting}
          className="p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-800 disabled:opacity-40 rounded cursor-pointer"
        >
          <RemoveFormatting className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Inline Feedback Bar */}
      {notice && (
        <div
          role={notice.kind === 'error' ? 'alert' : 'status'}
          className={`px-3 py-1.5 text-xs flex items-center justify-between gap-2 border-b ${
            notice.kind === 'error'
              ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-900'
              : 'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-900'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {notice.kind === 'error' ? (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            )}
            {notice.text}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[11px] underline underline-offset-2 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Editor Body */}
      <div className="relative min-h-[16rem] bg-white dark:bg-slate-950">
        {mode === 'visual' && (
          <div className="p-4 space-y-2.5 flow-root">
            {blocks.map((block, idx) => {
              const isSelected = activeBlockId === block.id;

              if (block.type === 'image' && block.image) {
                const alignClass = getDescriptionImageAlignClass(block.image.align);
                const widthClass = getDescriptionImageWidthClass(
                  block.image.align,
                  block.image.width
                );

                return (
                  <div
                    key={block.id}
                    onClick={() => setActiveBlockId(block.id)}
                    className={`group relative ${alignClass} ${widthClass} max-w-full rounded-lg p-1.5 border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-teal-700 ring-2 ring-teal-700/20 bg-teal-50/30 dark:bg-teal-950/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-teal-600/60 bg-slate-50/40 dark:bg-slate-900/40'
                    }`}
                  >
                    <div
                      role="toolbar"
                      aria-label={`Image ${idx + 1} controls`}
                      className="mb-1.5 flex flex-wrap items-center justify-between gap-1 px-1.5 py-1 rounded-md bg-slate-900 text-white text-[11px]"
                    >
                      <div className="flex items-center gap-0.5">
                        {IMAGE_ALIGN_BUTTONS.map(({ value: av, label, icon: Icon }) => (
                          <button
                            key={av}
                            type="button"
                            title={label}
                            aria-label={`Image block: ${label}`}
                            aria-pressed={block.image?.align === av}
                            onClick={(e) => {
                              e.stopPropagation();
                              updateBlock(
                                block.id,
                                {
                                  image: {
                                    ...block.image!,
                                    align: av,
                                    width: av === 'full' ? '100' : block.image!.width,
                                  },
                                },
                                true
                              );
                            }}
                            className={`p-1 rounded cursor-pointer ${
                              block.image?.align === av
                                ? 'bg-teal-600 text-white'
                                : 'text-slate-300 hover:text-white hover:bg-slate-700'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </button>
                        ))}
                        {block.image.align !== 'full' && (
                          <span className="ml-1 inline-flex items-center gap-0.5 border-l border-slate-700 pl-1">
                            {WIDTH_OPTIONS.map((w) => (
                              <button
                                key={w}
                                type="button"
                                aria-label={`Image width ${w}%`}
                                aria-pressed={block.image?.width === w}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateBlock(
                                    block.id,
                                    { image: { ...block.image!, width: w } },
                                    true
                                  );
                                }}
                                className={`px-1 py-0.5 rounded font-mono text-[10px] cursor-pointer ${
                                  block.image?.width === w
                                    ? 'bg-teal-600 text-white'
                                    : 'text-slate-300 hover:bg-slate-700'
                                }`}
                              >
                                {w}%
                              </button>
                            ))}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          title="Move up"
                          aria-label="Move image up"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveBlock(block.id, 'up');
                          }}
                          className="p-1 rounded text-slate-300 hover:text-white hover:bg-slate-700 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Move down"
                          aria-label="Move image down"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveBlock(block.id, 'down');
                          }}
                          className="p-1 rounded text-slate-300 hover:text-white hover:bg-slate-700 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Edit image details"
                          aria-label="Edit image details"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditImageModal(block.id);
                          }}
                          className="p-1 rounded text-slate-300 hover:text-white hover:bg-slate-700 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Remove image"
                          aria-label="Remove image"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeBlock(block.id);
                          }}
                          className="p-1 rounded text-red-300 hover:text-white hover:bg-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="overflow-hidden rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                      <SafeImage
                        src={block.image.src}
                        alt={block.image.alt}
                        className="w-full h-auto block object-cover"
                      />
                    </div>
                    {block.image.caption && (
                      <p className="mt-1 text-center text-xs text-slate-500 dark:text-slate-400 italic">
                        {block.image.caption}
                      </p>
                    )}
                  </div>
                );
              }

              if (block.type === 'hr') {
                return (
                  <div
                    key={block.id}
                    onClick={() => setActiveBlockId(block.id)}
                    className={`clear-both group flex items-center gap-2 py-2 px-2 rounded-md border ${
                      isSelected
                        ? 'border-teal-700/50 bg-teal-50/30 dark:bg-teal-950/20'
                        : 'border-transparent hover:border-slate-200 dark:hover:border-slate-800'
                    }`}
                  >
                    <hr className="flex-1 border-slate-300 dark:border-slate-700" />
                    <button
                      type="button"
                      aria-label="Remove divider"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeBlock(block.id);
                      }}
                      className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              }

              if (block.type === 'table') {
                const rows = block.rows ?? [['Spec', 'Value']];
                return (
                  <div
                    key={block.id}
                    onClick={() => setActiveBlockId(block.id)}
                    className={`clear-both my-2 p-2.5 rounded-lg border space-y-2 ${
                      isSelected
                        ? 'border-teal-700/60 bg-teal-50/20 dark:bg-teal-950/15'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        Specifications Table
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const cols = rows[0]?.length ?? 2;
                            updateBlock(
                              block.id,
                              { rows: [...rows, Array(cols).fill('')] },
                              true
                            );
                          }}
                          className="px-2 py-0.5 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          + Row
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            updateBlock(
                              block.id,
                              { rows: rows.map((r, ri) => [...r, ri === 0 ? 'Column' : '']) },
                              true
                            );
                          }}
                          className="px-2 py-0.5 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          + Col
                        </button>
                        <button
                          type="button"
                          aria-label="Remove table"
                          onClick={() => removeBlock(block.id)}
                          className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-xs">
                        <tbody>
                          {rows.map((row, ri) => (
                            <tr key={ri}>
                              {row.map((cell, ci) => (
                                <td
                                  key={ci}
                                  className={`border border-slate-200 dark:border-slate-700 p-0 ${
                                    ri === 0 ? 'bg-slate-50 dark:bg-slate-900 font-semibold' : ''
                                  }`}
                                >
                                  <input
                                    type="text"
                                    value={cell}
                                    aria-label={`Table row ${ri + 1} column ${ci + 1}`}
                                    onChange={(e) => {
                                      const nextRows = rows.map((r, rIdx) =>
                                        rIdx === ri
                                          ? r.map((c, cIdx) => (cIdx === ci ? e.target.value : c))
                                          : r
                                      );
                                      updateBlock(block.id, { rows: nextRows });
                                    }}
                                    className="w-full px-2.5 py-1.5 bg-transparent focus:outline-none focus:bg-teal-50/40 dark:focus:bg-teal-950/30"
                                  />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              }

              const rowEstimate =
                block.type === 'ul' || block.type === 'ol'
                  ? Math.max(2, block.content.split('\n').length)
                  : Math.max(1, Math.ceil(block.content.length / 82));

              return (
                <div
                  key={block.id}
                  className={`group relative rounded-md transition-colors ${
                    block.type === 'blockquote' ? 'border-l-2 border-teal-700 pl-3' : 'px-1.5'
                  } ${
                    isSelected
                      ? 'bg-slate-50/80 dark:bg-slate-900/60 ring-1 ring-teal-700/25'
                      : 'hover:bg-slate-50/50 dark:hover:bg-slate-900/30'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <textarea
                      id={idx === 0 ? id : undefined}
                      ref={(el) => {
                        if (el) textareaRefs.current.set(block.id, el);
                        else textareaRefs.current.delete(block.id);
                      }}
                      rows={rowEstimate}
                      value={block.content}
                      onFocus={() => setActiveBlockId(block.id)}
                      onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                      onPaste={(e) => {
                        const imgItem = Array.from(e.clipboardData?.items ?? []).find((it) =>
                          it.type.startsWith('image/')
                        );
                        if (!imgItem) return;
                        const file = imgItem.getAsFile();
                        if (!file) return;
                        e.preventDefault();
                        void handleFileEmbed(file);
                      }}
                      placeholder={
                        idx === 0
                          ? placeholder
                          : block.type === 'h1' || block.type === 'h2' || block.type === 'h3'
                            ? 'Heading text...'
                            : block.type === 'ul' || block.type === 'ol'
                              ? 'One list item per line...'
                              : block.type === 'blockquote'
                                ? 'Quote text...'
                                : 'Type paragraph text...'
                      }
                      className={`w-full py-1.5 bg-transparent focus:outline-none resize-none ${getVisualTextClass(block)}`}
                    />
                    {blocks.length > 1 && (
                      <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 flex items-center gap-0.5 pt-1 shrink-0 transition-opacity">
                        <button
                          type="button"
                          title="Move block up"
                          aria-label="Move block up"
                          onClick={() => moveBlock(block.id, 'up')}
                          className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white rounded cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          title="Move block down"
                          aria-label="Move block down"
                          onClick={() => moveBlock(block.id, 'down')}
                          className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white rounded cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          title="Remove block"
                          aria-label="Remove block"
                          onClick={() => removeBlock(block.id)}
                          className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Clear floats + TinyMCE Quick Block Inserter Bar */}
            <div className="clear-both pt-3 mt-2 border-t border-dashed border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-400 mr-1">Add block:</span>
              <button
                type="button"
                onClick={() => insertBlock(makeEmptyParagraph(), blocks[blocks.length - 1]?.id)}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                Paragraph
              </button>
              <button
                type="button"
                onClick={() =>
                  insertBlock(
                    { id: createRichBlockId('h2'), type: 'h2', content: '' },
                    blocks[blocks.length - 1]?.id
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded cursor-pointer"
              >
                <Heading2 className="w-3 h-3" />
                Heading
              </button>
              <button
                type="button"
                onClick={() => openInsertImageModal(blocks[blocks.length - 1]?.id)}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-teal-800 dark:text-teal-300 bg-teal-50/70 dark:bg-teal-950/40 border border-teal-700/40 hover:bg-teal-100/70 rounded cursor-pointer"
              >
                <ImagePlus className="w-3 h-3" />
                Image
              </button>
              <button
                type="button"
                onClick={() =>
                  insertBlock(
                    { id: createRichBlockId('ul'), type: 'ul', content: 'Highlight detail' },
                    blocks[blocks.length - 1]?.id
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded cursor-pointer"
              >
                <List className="w-3 h-3" />
                List
              </button>
              <button
                type="button"
                onClick={handleInsertTable}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded cursor-pointer"
              >
                <Table2 className="w-3 h-3" />
                Table
              </button>
            </div>
          </div>
        )}

        {mode === 'html' && (
          <textarea
            id={`${id}-html`}
            ref={htmlTextareaRef}
            rows={12}
            value={htmlDraft}
            onChange={(e) => {
              const raw = e.target.value;
              setHtmlDraft(raw);
              setLastSyncedValue(raw);
              onChange(raw);
            }}
            placeholder={'<h2>Craft & Origins</h2>\n<p>Describe your product using clean HTML tags...</p>\n<figure data-align="center" data-width="75">\n  <img src="/images/..." alt="..." />\n</figure>'}
            className="w-full p-4 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-100 bg-slate-50/40 dark:bg-slate-950 focus:outline-none resize-y"
          />
        )}

        {mode === 'preview' && (
          <div className="p-5 min-h-[16rem]">
            {serializeBlocksToHtml(blocks).trim() || htmlDraft.trim() ? (
              <RichDescriptionContent content={value} />
            ) : (
              <p className="text-sm text-slate-400 italic">
                Nothing to preview yet. Switch to Visual mode and add text or click Insert Image.
              </p>
            )}
          </div>
        )}

        {isDragging && (
          <div className="pointer-events-none absolute inset-2 rounded-md border-2 border-dashed border-teal-700 bg-teal-50/90 dark:bg-teal-950/90 flex items-center justify-center z-20">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-teal-900 dark:text-teal-200">
              <ImagePlus className="w-4 h-4" />
              Drop image to insert into description
            </span>
          </div>
        )}
      </div>

      {/* TinyMCE Bottom Status Bar */}
      <div className="px-3 py-1.5 border-t border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900 text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono">
          <span className="text-slate-700 dark:text-slate-300 font-medium">{statusPath}</span>
          <span aria-hidden="true">·</span>
          <span>
            {mode === 'html'
              ? 'Safe HTML source (scripts stripped)'
              : 'Visual HTML editor · Drop or paste images'}
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span>{stats.words} words</span>
          <span>{stats.imageCount} images</span>
          <span>max {maxUploadMb} MB</span>
          {value.trim() && (
            <button
              type="button"
              onClick={() => {
                commitBlocks([makeEmptyParagraph()]);
                setActiveBlockId(null);
                showNotice('ok', 'Description cleared.');
              }}
              title="Clear editor content"
              className="inline-flex items-center gap-1 text-slate-500 hover:text-red-600 cursor-pointer"
            >
              <Eraser className="w-3 h-3" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Insert Link Inline Modal */}
      {linkModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="insert-link-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLinkModalOpen(false);
          }}
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl p-5 space-y-4">
            <h2
              id="insert-link-title"
              className="text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Insert Link
            </h2>
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="rich-link-url"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  URL
                </label>
                <input
                  id="rich-link-url"
                  type="text"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://daratlas.ma/care-guide"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label
                  htmlFor="rich-link-text"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Link Text (Optional)
                </label>
                <input
                  id="rich-link-text"
                  type="text"
                  value={linkText}
                  onChange={(e) => setLinkText(e.target.value)}
                  placeholder="Atelier Care Guide"
                  className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLinkModalOpen(false)}
                className="px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleInsertLinkConfirm}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
              >
                Insert Link
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Image Modal */}
      <DescriptionImageModal
        open={imageModalOpen}
        mode={imageModalMode}
        maxUploadMb={maxUploadMb}
        mediaLibrary={mediaLibrary}
        initialValue={
          editingBlock?.image
            ? {
                src: editingBlock.image.src,
                alt: editingBlock.image.alt,
                caption: editingBlock.image.caption,
                align: editingBlock.image.align,
                width: editingBlock.image.width,
              }
            : undefined
        }
        onClose={() => {
          setImageModalOpen(false);
          setEditingImageBlockId(null);
        }}
        onConfirm={handleImageConfirm}
      />
    </div>
  );
}
