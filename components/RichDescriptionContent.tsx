'use client';

import React, { useMemo } from 'react';
import Markdown from 'react-markdown';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Maximize2,
  Pencil,
  Trash2,
} from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import {
  extractDescriptionImages,
  getDescriptionImageAlignClass,
  getDescriptionImageWidthClass,
  parseImageMeta,
  sanitizeDescriptionUrl,
  type DescriptionImageAlign,
  type DescriptionImageWidth,
} from '@/lib/rich-description';
import {
  isRichHtmlContent,
  parseInlineTokens,
  parseRichHtmlToBlocks,
  type InlineToken,
  type RichTextAlign,
} from '@/lib/rich-html';

interface RichDescriptionContentProps {
  content: string;
  className?: string;
  /** Optional interactive WordPress/TinyMCE-style image controls */
  onEditImage?: (imageIndex: number) => void;
  onRemoveImage?: (imageIndex: number) => void;
  onQuickUpdateImage?: (
    imageIndex: number,
    patch: { align?: DescriptionImageAlign; width?: DescriptionImageWidth }
  ) => void;
  onMoveImage?: (imageIndex: number, direction: 'up' | 'down') => void;
}

const ALIGN_BUTTONS: Array<{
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

function getTextAlignClass(align?: RichTextAlign): string {
  switch (align) {
    case 'center':
      return 'text-center';
    case 'right':
      return 'text-right';
    case 'justify':
      return 'text-justify';
    default:
      return 'text-left';
  }
}

export function RenderInlineHtml({ html }: { html: string }) {
  const tokens = useMemo(() => parseInlineTokens(html), [html]);
  return <>{renderTokens(tokens, 'r')}</>;
}

function renderTokens(tokens: InlineToken[], prefix: string): React.ReactNode {
  return tokens.map((token, idx) => {
    const key = `${prefix}-${idx}`;
    switch (token.kind) {
      case 'text':
        return <React.Fragment key={key}>{token.text}</React.Fragment>;
      case 'br':
        return <br key={key} />;
      case 'strong':
        return (
          <strong key={key} className="font-semibold text-slate-900 dark:text-slate-100">
            {renderTokens(token.children ?? [], key)}
          </strong>
        );
      case 'em':
        return <em key={key}>{renderTokens(token.children ?? [], key)}</em>;
      case 'u':
        return (
          <u key={key} className="underline underline-offset-2">
            {renderTokens(token.children ?? [], key)}
          </u>
        );
      case 's':
        return (
          <s key={key} className="line-through text-slate-500">
            {renderTokens(token.children ?? [], key)}
          </s>
        );
      case 'code':
        return (
          <code
            key={key}
            className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[12px]"
          >
            {renderTokens(token.children ?? [], key)}
          </code>
        );
      case 'color':
        return (
          <span key={key} style={token.color ? { color: token.color } : undefined}>
            {renderTokens(token.children ?? [], key)}
          </span>
        );
      case 'link':
        return token.href ? (
          <a
            key={key}
            href={token.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-teal-800 dark:text-teal-400 underline underline-offset-2 hover:text-teal-900 dark:hover:text-teal-300"
          >
            {renderTokens(token.children ?? [], key)}
          </a>
        ) : (
          <React.Fragment key={key}>{renderTokens(token.children ?? [], key)}</React.Fragment>
        );
      default:
        return null;
    }
  });
}

function ImageFigure({
  imageIndex,
  src,
  alt,
  caption,
  align,
  width,
  isInteractive,
  onQuickUpdateImage,
  onMoveImage,
  onEditImage,
  onRemoveImage,
}: {
  imageIndex: number;
  src: string;
  alt: string;
  caption: string;
  align: DescriptionImageAlign;
  width: DescriptionImageWidth;
  isInteractive: boolean;
  onQuickUpdateImage?: RichDescriptionContentProps['onQuickUpdateImage'];
  onMoveImage?: RichDescriptionContentProps['onMoveImage'];
  onEditImage?: RichDescriptionContentProps['onEditImage'];
  onRemoveImage?: RichDescriptionContentProps['onRemoveImage'];
}) {
  const widthClass = getDescriptionImageWidthClass(align, width);
  const alignClass = getDescriptionImageAlignClass(align);

  return (
    <figure
      className={`group relative ${alignClass} ${widthClass} max-w-full ${
        isInteractive
          ? 'rounded-lg ring-1 ring-slate-200 dark:ring-slate-700 hover:ring-teal-700 dark:hover:ring-teal-500 p-1.5 bg-white dark:bg-slate-900 transition-all'
          : ''
      }`}
    >
      {isInteractive && imageIndex >= 0 && (
        <div
          role="toolbar"
          aria-label={`Image ${imageIndex + 1} controls`}
          className="mb-1.5 flex flex-wrap items-center justify-between gap-1 px-1.5 py-1 rounded-md bg-slate-900 text-white text-[11px]"
        >
          <div className="flex items-center gap-0.5">
            {ALIGN_BUTTONS.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                title={label}
                aria-label={`Image ${imageIndex + 1}: ${label}`}
                aria-pressed={align === value}
                onClick={() => onQuickUpdateImage?.(imageIndex, { align: value })}
                className={`p-1 rounded cursor-pointer transition-colors ${
                  align === value
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}

            {align !== 'full' && (
              <span className="ml-1 inline-flex items-center gap-0.5 border-l border-slate-700 pl-1">
                {WIDTH_OPTIONS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    aria-label={`Image ${imageIndex + 1}: width ${w}%`}
                    aria-pressed={width === w}
                    onClick={() => onQuickUpdateImage?.(imageIndex, { width: w })}
                    className={`px-1 py-0.5 rounded font-mono text-[10px] cursor-pointer ${
                      width === w ? 'bg-teal-600 text-white' : 'text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {w}%
                  </button>
                ))}
              </span>
            )}
          </div>

          <div className="flex items-center gap-0.5">
            {onMoveImage && (
              <>
                <button
                  type="button"
                  title="Move block up"
                  aria-label={`Move image ${imageIndex + 1} up`}
                  onClick={() => onMoveImage(imageIndex, 'up')}
                  className="p-1 rounded text-slate-300 hover:text-white hover:bg-slate-700 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Move block down"
                  aria-label={`Move image ${imageIndex + 1} down`}
                  onClick={() => onMoveImage(imageIndex, 'down')}
                  className="p-1 rounded text-slate-300 hover:text-white hover:bg-slate-700 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            {onEditImage && (
              <button
                type="button"
                title="Edit image settings"
                aria-label={`Edit image ${imageIndex + 1}`}
                onClick={() => onEditImage(imageIndex)}
                className="p-1 rounded text-slate-300 hover:text-white hover:bg-slate-700 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
            {onRemoveImage && (
              <button
                type="button"
                title="Remove image"
                aria-label={`Remove image ${imageIndex + 1}`}
                onClick={() => onRemoveImage(imageIndex)}
                className="p-1 rounded text-red-300 hover:text-white hover:bg-red-600 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
        <SafeImage
          src={src}
          alt={alt}
          className="w-full h-auto block object-cover"
          fallbackLabel={alt}
        />
      </div>

      {caption && (
        <figcaption className="mt-1.5 text-center text-xs text-slate-500 dark:text-slate-400 italic">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

export function RichDescriptionContent({
  content,
  className = '',
  onEditImage,
  onRemoveImage,
  onQuickUpdateImage,
  onMoveImage,
}: RichDescriptionContentProps) {
  const isHtml = useMemo(() => isRichHtmlContent(content), [content]);
  const htmlBlocks = useMemo(() => (isHtml ? parseRichHtmlToBlocks(content) : []), [isHtml, content]);
  const htmlImageIndexById = useMemo(() => {
    const map = new Map<string, number>();
    let idx = 0;
    for (const block of htmlBlocks) {
      if (block.type === 'image' && block.image) {
        map.set(block.id, idx);
        idx += 1;
      }
    }
    return map;
  }, [htmlBlocks]);
  const imageBlocks = useMemo(() => (!isHtml ? extractDescriptionImages(content) : []), [isHtml, content]);
  const isInteractive = Boolean(onEditImage || onRemoveImage || onQuickUpdateImage || onMoveImage);

  if (isHtml) {
    return (
      <div
        className={`flow-root text-sm leading-relaxed text-slate-700 dark:text-slate-300 ${className}`}
      >
        {htmlBlocks.map((block) => {
          const alignClass = getTextAlignClass(block.align);
          switch (block.type) {
            case 'h1':
              return (
                <h1
                  key={block.id}
                  className={`clear-both font-display text-2xl font-medium text-slate-900 dark:text-slate-100 mt-5 mb-2.5 ${alignClass}`}
                >
                  <RenderInlineHtml html={block.content} />
                </h1>
              );
            case 'h2':
              return (
                <h2
                  key={block.id}
                  className={`clear-both font-display text-xl font-medium text-slate-900 dark:text-slate-100 mt-5 mb-2 ${alignClass}`}
                >
                  <RenderInlineHtml html={block.content} />
                </h2>
              );
            case 'h3':
              return (
                <h3
                  key={block.id}
                  className={`clear-both text-base font-semibold text-slate-900 dark:text-slate-100 mt-4 mb-1.5 ${alignClass}`}
                >
                  <RenderInlineHtml html={block.content} />
                </h3>
              );
            case 'blockquote':
              return (
                <blockquote
                  key={block.id}
                  className={`my-3.5 border-l-2 border-teal-700 pl-4 py-0.5 italic text-slate-600 dark:text-slate-400 ${alignClass}`}
                >
                  <RenderInlineHtml html={block.content} />
                </blockquote>
              );
            case 'ul':
              return (
                <ul key={block.id} className="my-2.5 list-disc pl-5 space-y-1">
                  {block.content
                    .split('\n')
                    .filter(Boolean)
                    .map((item, i) => (
                      <li key={i} className="leading-relaxed">
                        <RenderInlineHtml html={item} />
                      </li>
                    ))}
                </ul>
              );
            case 'ol':
              return (
                <ol key={block.id} className="my-2.5 list-decimal pl-5 space-y-1">
                  {block.content
                    .split('\n')
                    .filter(Boolean)
                    .map((item, i) => (
                      <li key={i} className="leading-relaxed">
                        <RenderInlineHtml html={item} />
                      </li>
                    ))}
                </ol>
              );
            case 'hr':
              return (
                <hr key={block.id} className="clear-both my-5 border-slate-200 dark:border-slate-700" />
              );
            case 'table': {
              const rows = block.rows ?? [];
              const [header, ...body] = rows;
              if (!header) return null;
              return (
                <div key={block.id} className="clear-both my-4 overflow-x-auto">
                  <table className="w-full border-collapse text-xs border border-slate-200 dark:border-slate-700">
                    <thead className="bg-slate-50 dark:bg-slate-900">
                      <tr>
                        {header.map((cell, ci) => (
                          <th
                            key={ci}
                            className="border border-slate-200 dark:border-slate-700 px-3 py-2 text-left font-semibold text-slate-900 dark:text-slate-100"
                          >
                            <RenderInlineHtml html={cell} />
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {body.map((row, ri) => (
                        <tr key={ri}>
                          {row.map((cell, ci) => (
                            <td
                              key={ci}
                              className="border border-slate-200 dark:border-slate-700 px-3 py-2 text-slate-700 dark:text-slate-300"
                            >
                              <RenderInlineHtml html={cell} />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            }
            case 'image': {
              if (!block.image) return null;
              return (
                <ImageFigure
                  key={block.id}
                  imageIndex={htmlImageIndexById.get(block.id) ?? -1}
                  src={block.image.src}
                  alt={block.image.alt}
                  caption={block.image.caption}
                  align={block.image.align}
                  width={block.image.width}
                  isInteractive={isInteractive}
                  onQuickUpdateImage={onQuickUpdateImage}
                  onMoveImage={onMoveImage}
                  onEditImage={onEditImage}
                  onRemoveImage={onRemoveImage}
                />
              );
            }
            case 'p':
            default:
              return (
                <p key={block.id} className={`my-2.5 leading-relaxed ${alignClass}`}>
                  <RenderInlineHtml html={block.content} />
                </p>
              );
          }
        })}
      </div>
    );
  }

  return (
    <div
      className={`flow-root text-sm leading-relaxed text-slate-700 dark:text-slate-300 ${className}`}
    >
      <Markdown
        urlTransform={sanitizeDescriptionUrl}
        components={{
          h1: ({ children }) => (
            <h1 className="clear-both font-display text-2xl font-medium text-slate-900 dark:text-slate-100 mt-5 mb-2.5">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="clear-both font-display text-xl font-medium text-slate-900 dark:text-slate-100 mt-5 mb-2">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="clear-both text-base font-semibold text-slate-900 dark:text-slate-100 mt-4 mb-1.5">
              {children}
            </h3>
          ),
          p: ({ node, children }) => {
            const hasImageChild = Boolean(
              node?.children?.some(
                (child) => child.type === 'element' && child.tagName === 'img'
              )
            );
            if (hasImageChild) {
              return <div className="my-1">{children}</div>;
            }
            return <p className="my-2.5 leading-relaxed">{children}</p>;
          },
          ul: ({ children }) => (
            <ul className="my-2.5 list-disc pl-5 space-y-1">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="my-2.5 list-decimal pl-5 space-y-1">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-3.5 border-l-2 border-teal-700 pl-4 py-0.5 italic text-slate-600 dark:text-slate-400">
              {children}
            </blockquote>
          ),
          hr: () => (
            <hr className="clear-both my-5 border-slate-200 dark:border-slate-700" />
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-teal-800 dark:text-teal-400 underline underline-offset-2 hover:text-teal-900 dark:hover:text-teal-300"
            >
              {children}
            </a>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {children}
            </strong>
          ),
          img: ({ node, src, alt, title }) => {
            const imgSrc = typeof src === 'string' ? src : '';
            const imgAlt = typeof alt === 'string' ? alt : 'Product content image';
            const meta = parseImageMeta(typeof title === 'string' ? title : '');

            const offset = node?.position?.start?.offset;
            const matchedBlock =
              offset != null
                ? imageBlocks.find((b) => b.start === offset) ??
                  imageBlocks.find((b) => b.src === imgSrc && b.alt === imgAlt)
                : imageBlocks.find((b) => b.src === imgSrc && b.alt === imgAlt);
            const imageIndex = matchedBlock?.index ?? -1;

            return (
              <ImageFigure
                imageIndex={imageIndex}
                src={imgSrc}
                alt={imgAlt}
                caption={meta.caption}
                align={meta.align}
                width={meta.width}
                isInteractive={isInteractive}
                onQuickUpdateImage={onQuickUpdateImage}
                onMoveImage={onMoveImage}
                onEditImage={onEditImage}
                onRemoveImage={onRemoveImage}
              />
            );
          },
        }}
      >
        {content}
      </Markdown>
    </div>
  );
}
