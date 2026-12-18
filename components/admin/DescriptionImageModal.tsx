'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlertCircle,
  Check,
  ImagePlus,
  Link2,
  Maximize2,
  Upload,
  X,
} from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { DEFAULT_MAX_UPLOAD_MB, validateImageFile } from '@/lib/product-media';
import {
  validateDescriptionImageSrc,
  type DescriptionImageAlign,
  type DescriptionImageWidth,
} from '@/lib/rich-description';

export interface MediaLibraryItem {
  label: string;
  url: string;
  group?: 'Product' | 'Studio';
}

export interface DescriptionImageModalResult {
  src: string;
  alt: string;
  caption: string;
  align: DescriptionImageAlign;
  width: DescriptionImageWidth;
}

interface DescriptionImageModalProps {
  open: boolean;
  mode: 'insert' | 'edit';
  initialValue?: Partial<DescriptionImageModalResult>;
  maxUploadMb?: number;
  mediaLibrary: MediaLibraryItem[];
  onClose: () => void;
  onConfirm: (result: DescriptionImageModalResult) => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

const ALIGN_OPTIONS: Array<{
  value: DescriptionImageAlign;
  label: string;
  hint: string;
  icon: typeof AlignLeft;
}> = [
  { value: 'left', label: 'Left', hint: 'Wrap text right', icon: AlignLeft },
  { value: 'center', label: 'Center', hint: 'Centered block', icon: AlignCenter },
  { value: 'right', label: 'Right', hint: 'Wrap text left', icon: AlignRight },
  { value: 'full', label: 'Full', hint: 'Full column width', icon: Maximize2 },
];

const WIDTH_OPTIONS: DescriptionImageWidth[] = ['25', '50', '75', '100'];

export function DescriptionImageModal(props: DescriptionImageModalProps) {
  if (!props.open) return null;
  const resetKey = `${props.mode}:${props.initialValue?.src ?? ''}:${props.initialValue?.alt ?? ''}:${props.initialValue?.caption ?? ''}:${props.initialValue?.align ?? ''}:${props.initialValue?.width ?? ''}`;
  return <DescriptionImageModalInner key={resetKey} {...props} />;
}

function DescriptionImageModalInner({
  mode,
  initialValue,
  maxUploadMb = DEFAULT_MAX_UPLOAD_MB,
  mediaLibrary,
  onClose,
  onConfirm,
}: DescriptionImageModalProps) {
  const initSrc = initialValue?.src ?? '';
  const [tab, setTab] = useState<'upload' | 'library' | 'url'>(() =>
    mode === 'edit' && initSrc && !initSrc.startsWith('data:') ? 'url' : 'upload'
  );
  const [src, setSrc] = useState(initSrc);
  const [urlInput, setUrlInput] = useState(initSrc.startsWith('data:') ? '' : initSrc);
  const [alt, setAlt] = useState(initialValue?.alt ?? '');
  const [caption, setCaption] = useState(initialValue?.caption ?? '');
  const [align, setAlign] = useState<DescriptionImageAlign>(initialValue?.align ?? 'center');
  const [width, setWidth] = useState<DescriptionImageWidth>(initialValue?.width ?? '100');
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const deduplicatedLibrary = useMemo(() => {
    const seen = new Set<string>();
    return mediaLibrary.filter((item) => {
      if (!item.url || seen.has(item.url)) return false;
      seen.add(item.url);
      return true;
    });
  }, [mediaLibrary]);

  const handleFileSelected = async (file: File | undefined) => {
    setError('');
    if (!file) return;
    const check = validateImageFile(file, maxUploadMb);
    if (!check.ok) {
      setError(check.error);
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setSrc(dataUrl);
      if (!alt.trim()) {
        const niceName = file.name
          .replace(/\.[^.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .trim();
        if (niceName) setAlt(niceName);
      }
    } catch {
      setError('Could not load the selected image file. Please try another photo.');
    }
  };

  const handleApplyUrl = () => {
    setError('');
    const check = validateDescriptionImageSrc(urlInput);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setSrc(check.src);
  };

  const handleConfirm = () => {
    setError('');
    const candidateSrc = tab === 'url' && urlInput.trim() && urlInput.trim() !== src ? urlInput.trim() : src;
    const check = validateDescriptionImageSrc(candidateSrc);
    if (!check.ok) {
      setError(check.error);
      return;
    }

    onConfirm({
      src: check.src,
      alt: alt.trim() || 'Product detail image',
      caption: caption.trim(),
      align,
      width: align === 'full' ? '100' : width,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="desc-img-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300">
              <ImagePlus className="w-4 h-4" />
            </span>
            <div>
              <h2
                id="desc-img-modal-title"
                className="text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                {mode === 'edit' ? 'Edit Content Image' : 'Add Media to Description'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Upload from computer, pick from product/studio library, or paste a local URL.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close media dialog"
            className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Source Tabs */}
          <div className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
            {[
              { id: 'upload' as const, label: 'Upload File', icon: Upload },
              {
                id: 'library' as const,
                label: `Library (${deduplicatedLibrary.length})`,
                icon: ImagePlus,
              },
              { id: 'url' as const, label: 'Image URL', icon: Link2 },
            ].map(({ id: tabId, label, icon: Icon }) => (
              <button
                key={tabId}
                type="button"
                onClick={() => {
                  setTab(tabId);
                  setError('');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                  tab === tabId
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* Source Content */}
          {tab === 'upload' && (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleFileSelected(file);
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  void handleFileSelected(file);
                }}
                className="w-full border border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-700 dark:hover:border-teal-500 rounded-lg p-6 text-center transition-colors cursor-pointer bg-slate-50/50 dark:bg-slate-950/50"
              >
                <Upload className="w-5 h-5 mx-auto text-slate-400" />
                <p className="mt-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                  Click to choose or drag &amp; drop an image here
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  PNG, JPG, WebP, GIF, or AVIF up to {maxUploadMb} MB
                </p>
              </button>
            </div>
          )}

          {tab === 'library' && (
            <div className="space-y-2.5">
              {deduplicatedLibrary.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No library images available yet. Upload an image first.
                </p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 max-h-64 overflow-y-auto p-0.5">
                  {deduplicatedLibrary.map((item) => {
                    const selected = src === item.url;
                    return (
                      <button
                        key={item.url}
                        type="button"
                        onClick={() => {
                          setSrc(item.url);
                          setUrlInput(item.url.startsWith('data:') ? '' : item.url);
                          if (!alt.trim()) setAlt(item.label);
                          setError('');
                        }}
                        className={`relative group text-left rounded-lg overflow-hidden border transition-all cursor-pointer ${
                          selected
                            ? 'border-teal-800 ring-2 ring-teal-700/30'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-400'
                        }`}
                      >
                        <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800">
                          <SafeImage
                            src={item.url}
                            alt={item.label}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="px-2 py-1 text-[10px] font-medium text-slate-700 dark:text-slate-200 truncate bg-white dark:bg-slate-900">
                          {item.label}
                        </div>
                        {selected && (
                          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-teal-800 text-white flex items-center justify-center">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'url' && (
            <div className="space-y-2">
              <label
                htmlFor="desc-img-url"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Image Path or URL
              </label>
              <div className="flex gap-2">
                <input
                  id="desc-img-url"
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="/images/product_argan_elixir_1796159224674.jpg"
                  className="flex-1 px-3 py-2 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleApplyUrl}
                  className="px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer"
                >
                  Load Preview
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                Supports local workspace paths (<code className="font-mono">/images/...</code>), uploaded raster data URLs, and <code className="font-mono">https://picsum.photos/...</code>.
              </p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 px-3 py-2 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-md"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Selected Preview + WordPress Image Details */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="sm:col-span-5">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Preview
              </p>
              <div className="aspect-[4/3] w-full rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                {src ? (
                  <SafeImage
                    src={src}
                    alt={alt || 'Selected content image'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-xs text-slate-400 px-3 text-center">
                    No image selected yet
                  </span>
                )}
              </div>
            </div>

            <div className="sm:col-span-7 space-y-3">
              <div>
                <label
                  htmlFor="desc-img-alt"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Alt Text (SEO &amp; Accessibility)
                </label>
                <input
                  id="desc-img-alt"
                  type="text"
                  value={alt}
                  onChange={(e) => setAlt(e.target.value)}
                  placeholder="Describe the image detail..."
                  className="w-full px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="desc-img-caption"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Caption (Optional)
                </label>
                <input
                  id="desc-img-caption"
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Shown centered beneath the photo"
                  className="w-full px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Alignment
                  </span>
                  <div className="grid grid-cols-4 gap-1">
                    {ALIGN_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const active = align === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          title={opt.hint}
                          aria-label={`Align ${opt.label}`}
                          aria-pressed={active}
                          onClick={() => setAlign(opt.value)}
                          className={`p-1.5 flex items-center justify-center rounded border cursor-pointer transition-colors ${
                            active
                              ? 'bg-teal-800 border-teal-800 text-white'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Display Width
                  </span>
                  <div className="grid grid-cols-4 gap-1">
                    {WIDTH_OPTIONS.map((w) => {
                      const active = (align === 'full' ? '100' : width) === w;
                      return (
                        <button
                          key={w}
                          type="button"
                          disabled={align === 'full'}
                          aria-label={`Width ${w}%`}
                          aria-pressed={active}
                          onClick={() => setWidth(w)}
                          className={`py-1.5 text-[11px] font-mono rounded border cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors ${
                            active
                              ? 'bg-teal-800 border-teal-800 text-white'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {w}%
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 rounded-md cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
          >
            {mode === 'edit' ? 'Update Image' : 'Insert into Description'}
          </button>
        </div>
      </div>
    </div>
  );
}
