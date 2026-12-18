import { isSafeNextImageSrc } from './security-utils';

export type DescriptionImageAlign = 'left' | 'center' | 'right' | 'full';
export type DescriptionImageWidth = '25' | '50' | '75' | '100';

export interface DescriptionImageMeta {
  align: DescriptionImageAlign;
  width: DescriptionImageWidth;
  caption: string;
}

export interface DescriptionImageBlock {
  index: number;
  start: number;
  end: number;
  alt: string;
  src: string;
  meta: DescriptionImageMeta;
  raw: string;
}

export const DEFAULT_IMAGE_META: DescriptionImageMeta = {
  align: 'center',
  width: '100',
  caption: '',
};

const VALID_ALIGNS = new Set<DescriptionImageAlign>(['left', 'center', 'right', 'full']);
const VALID_WIDTHS = new Set<DescriptionImageWidth>(['25', '50', '75', '100']);

const SAFE_DATA_IMAGE_REGEX = /^data:image\/(png|jpe?g|webp|gif|avif);base64,[a-zA-Z0-9+/=]+$/i;

function sanitizePipeValue(raw: string): string {
  return raw.replace(/[\r\n]+/g, ' ').replace(/\|/g, '/').replace(/"/g, "'").trim();
}

function sanitizeAltText(raw: string): string {
  return raw.replace(/[\r\n]+/g, ' ').replace(/\[/g, '(').replace(/\]/g, ')').trim();
}

/**
 * Parses optional WordPress-style image layout metadata stored in a Markdown image title.
 * Example: `align=center|width=75|caption=Hand-glazed in Safi`
 * Plain strings without known key=value tokens are treated as a simple caption.
 */
export function parseImageMeta(title?: string | null): DescriptionImageMeta {
  const clean = (title ?? '').trim();
  if (!clean) {
    return { ...DEFAULT_IMAGE_META };
  }

  const tokens = clean.split('|').map((t) => t.trim()).filter(Boolean);
  const hasStructuredToken = tokens.some((t) => /^(align|width|caption)=/i.test(t));

  if (!hasStructuredToken) {
    return {
      ...DEFAULT_IMAGE_META,
      caption: clean,
    };
  }

  const result: DescriptionImageMeta = { ...DEFAULT_IMAGE_META };
  for (const token of tokens) {
    const eqIdx = token.indexOf('=');
    if (eqIdx === -1) continue;
    const key = token.slice(0, eqIdx).trim().toLowerCase();
    const val = token.slice(eqIdx + 1).trim();

    if (key === 'align' && VALID_ALIGNS.has(val as DescriptionImageAlign)) {
      result.align = val as DescriptionImageAlign;
    } else if (key === 'width' && VALID_WIDTHS.has(val as DescriptionImageWidth)) {
      result.width = val as DescriptionImageWidth;
    } else if (key === 'caption') {
      result.caption = val;
    }
  }

  if (result.align === 'full') {
    result.width = '100';
  }

  return result;
}

/**
 * Serializes image layout metadata into a compact Markdown title string.
 * Returns an empty string when all settings match defaults and caption is empty.
 */
export function serializeImageMeta(meta: Partial<DescriptionImageMeta>): string {
  const align =
    meta.align && VALID_ALIGNS.has(meta.align) ? meta.align : DEFAULT_IMAGE_META.align;
  const width =
    align === 'full'
      ? '100'
      : meta.width && VALID_WIDTHS.has(meta.width)
        ? meta.width
        : DEFAULT_IMAGE_META.width;
  const caption = meta.caption ? sanitizePipeValue(meta.caption) : '';

  const parts: string[] = [];
  if (align !== DEFAULT_IMAGE_META.align) {
    parts.push(`align=${align}`);
  }
  if (width !== DEFAULT_IMAGE_META.width) {
    parts.push(`width=${width}`);
  }
  if (caption) {
    parts.push(`caption=${caption}`);
  }

  return parts.join('|');
}

/**
 * Formats a Markdown image snippet with safe alt text and optional layout metadata.
 */
export function formatMarkdownImage(params: {
  src: string;
  alt: string;
  align?: DescriptionImageAlign;
  width?: DescriptionImageWidth;
  caption?: string;
}): string {
  const safeSrc = params.src.trim();
  const safeAlt = sanitizeAltText(params.alt);
  const title = serializeImageMeta({
    align: params.align,
    width: params.width,
    caption: params.caption,
  });

  if (!title) {
    return `![${safeAlt}](${safeSrc})`;
  }
  return `![${safeAlt}](${safeSrc} "${title}")`;
}

/**
 * Safe URL transformer for react-markdown that permits raster data URLs
 * (for images uploaded inside the editor) in addition to standard safe schemes.
 */
export function sanitizeDescriptionUrl(url: string): string {
  const trimmed = (url ?? '').trim();
  if (!trimmed) return '';

  // Local paths and anchor links
  if ((trimmed.startsWith('/') && !trimmed.startsWith('//')) || trimmed.startsWith('#')) {
    return trimmed;
  }

  // Strictly raster image data URLs (never SVG/HTML)
  if (SAFE_DATA_IMAGE_REGEX.test(trimmed)) {
    return trimmed;
  }

  // Allow safe standard protocols
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    ) {
      return trimmed;
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Validates an image source string before embedding into a product description.
 * Aligned with SafeImage / next.config.ts remotePatterns security rules.
 */
export function validateDescriptionImageSrc(
  src: string
): { ok: true; src: string } | { ok: false; error: string } {
  const trimmed = (src ?? '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Please provide an image URL or select a file.' };
  }

  if (isSafeNextImageSrc(trimmed)) {
    return { ok: true, src: trimmed };
  }

  return {
    ok: false,
    error:
      'For security and reliable loading, upload an image from your computer, choose from the Library, or paste a local path (e.g. /images/...) or https://picsum.photos/... URL.',
  };
}

/**
 * Scans Markdown deterministically without catastrophic regex backtracking
 * to extract all embedded images (`![alt](src)` or `![alt](src "title")`).
 */
export function extractDescriptionImages(markdown: string): DescriptionImageBlock[] {
  const blocks: DescriptionImageBlock[] = [];
  if (!markdown) return blocks;

  let cursor = 0;
  let index = 0;

  while (cursor < markdown.length) {
    const start = markdown.indexOf('![', cursor);
    if (start === -1) break;

    const altEnd = markdown.indexOf('](', start + 2);
    if (altEnd === -1) break;

    const destStart = altEnd + 2;
    const closeParen = markdown.indexOf(')', destStart);
    if (closeParen === -1) break;

    // Ensure there are no newlines breaking the markdown image syntax
    const altSlice = markdown.slice(start + 2, altEnd);
    const insideParens = markdown.slice(destStart, closeParen);
    if (altSlice.includes('\n') || insideParens.includes('\n')) {
      cursor = start + 2;
      continue;
    }

    let src = insideParens.trim();
    let title = '';

    // Parse optional `"title"` at the end of insideParens
    const trimmedParens = insideParens.trim();
    if (trimmedParens.endsWith('"')) {
      const firstQuote = trimmedParens.search(/\s+"/);
      if (firstQuote !== -1) {
        src = trimmedParens.slice(0, firstQuote).trim();
        title = trimmedParens.slice(firstQuote).trim().slice(1, -1);
      }
    }

    if (src) {
      const end = closeParen + 1;
      blocks.push({
        index,
        start,
        end,
        alt: altSlice,
        src,
        meta: parseImageMeta(title),
        raw: markdown.slice(start, end),
      });
      index += 1;
      cursor = end;
    } else {
      cursor = closeParen + 1;
    }
  }

  return blocks;
}

/**
 * Updates metadata (alt, src, align, width, caption) of the Nth embedded image in place.
 */
export function updateDescriptionImageAt(
  markdown: string,
  imageIndex: number,
  patch: {
    alt?: string;
    src?: string;
    align?: DescriptionImageAlign;
    width?: DescriptionImageWidth;
    caption?: string;
  }
): string {
  const images = extractDescriptionImages(markdown);
  const target = images[imageIndex];
  if (!target) return markdown;

  const replacement = formatMarkdownImage({
    src: patch.src ?? target.src,
    alt: patch.alt ?? target.alt,
    align: patch.align ?? target.meta.align,
    width: patch.width ?? target.meta.width,
    caption: patch.caption ?? target.meta.caption,
  });

  return markdown.slice(0, target.start) + replacement + markdown.slice(target.end);
}

/**
 * Removes the Nth embedded image cleanly and collapses triple+ blank lines.
 */
export function removeDescriptionImageAt(markdown: string, imageIndex: number): string {
  const images = extractDescriptionImages(markdown);
  const target = images[imageIndex];
  if (!target) return markdown;

  const before = markdown.slice(0, target.start).replace(/[ \t]+$/, '');
  const after = markdown.slice(target.end).replace(/^[ \t]+/, '');
  const joined = `${before}${after}`;
  return joined.replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Inserts a block-level Markdown snippet (such as an image) at a cursor selection,
 * automatically adding clean blank line separators around it.
 */
export function insertBlockMarkdownAtCursor(
  value: string,
  start: number,
  end: number,
  blockMarkdown: string
): { nextValue: string; cursorPos: number } {
  const safeStart = Math.max(0, Math.min(start, value.length));
  const safeEnd = Math.max(safeStart, Math.min(end, value.length));

  const before = value.slice(0, safeStart);
  const after = value.slice(safeEnd);

  const leading =
    before.length === 0 ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
  const trailing =
    after.length === 0 ? '\n\n' : after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n';

  const insertion = `${leading}${blockMarkdown}${trailing}`;
  const nextValue = before + insertion + after;
  const cursorPos = before.length + insertion.length;
  return { nextValue, cursorPos };
}

/**
 * Moves the Nth image block one content block up or down in the description
 * so admins can freely arrange images relative to headings and paragraphs.
 */
export function moveDescriptionImageBlock(
  markdown: string,
  imageIndex: number,
  direction: 'up' | 'down'
): string {
  const images = extractDescriptionImages(markdown);
  const target = images[imageIndex];
  if (!target) return markdown;

  // Split markdown into paragraph/block chunks separated by blank lines while keeping exact image strings intact
  const blocks = markdown
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  // Locate which block holds this image occurrence
  let seen = 0;
  let blockIdx = -1;
  for (let i = 0; i < blocks.length; i++) {
    const inBlock = extractDescriptionImages(blocks[i]);
    if (seen + inBlock.length > imageIndex) {
      blockIdx = i;
      break;
    }
    seen += inBlock.length;
  }

  if (blockIdx === -1) return markdown;
  const swapIdx = direction === 'up' ? blockIdx - 1 : blockIdx + 1;
  if (swapIdx < 0 || swapIdx >= blocks.length) return markdown;

  const nextBlocks = [...blocks];
  const temp = nextBlocks[blockIdx];
  nextBlocks[blockIdx] = nextBlocks[swapIdx];
  nextBlocks[swapIdx] = temp;

  return nextBlocks.join('\n\n');
}

/**
 * Tailwind width classes for rendered description figures, responsive on mobile.
 */
export function getDescriptionImageWidthClass(
  align: DescriptionImageAlign,
  width: DescriptionImageWidth
): string {
  if (align === 'full' || width === '100') return 'w-full';
  if (width === '75') return 'w-full sm:w-3/4';
  if (width === '50') return 'w-full sm:w-1/2';
  return 'w-full sm:w-1/3 md:w-1/4';
}

/**
 * Tailwind alignment / float classes for rendered description figures.
 */
export function getDescriptionImageAlignClass(align: DescriptionImageAlign): string {
  switch (align) {
    case 'left':
      return 'my-3 sm:float-left sm:mr-5 sm:mb-3';
    case 'right':
      return 'my-3 sm:float-right sm:ml-5 sm:mb-3';
    case 'full':
      return 'my-5 w-full clear-both';
    case 'center':
    default:
      return 'my-5 mx-auto clear-both';
  }
}
