import {
  extractDescriptionImages,
  parseImageMeta,
  sanitizeDescriptionUrl,
  type DescriptionImageAlign,
  type DescriptionImageWidth,
} from './rich-description';

export type RichBlockType =
  | 'h1'
  | 'h2'
  | 'h3'
  | 'p'
  | 'blockquote'
  | 'ul'
  | 'ol'
  | 'image'
  | 'hr'
  | 'table';

export type RichTextAlign = 'left' | 'center' | 'right' | 'justify';

export interface RichBlock {
  id: string;
  type: RichBlockType;
  /** Inner inline text/HTML subset (supports strong/b, em/i, u, s/del, a, span color, br) */
  content: string;
  align?: RichTextAlign;
  /** Used when type === 'image' */
  image?: {
    src: string;
    alt: string;
    caption: string;
    align: DescriptionImageAlign;
    width: DescriptionImageWidth;
  };
  /** Used when type === 'table' */
  rows?: string[][];
}

export interface InlineToken {
  kind: 'text' | 'strong' | 'em' | 'u' | 's' | 'code' | 'link' | 'color' | 'br';
  text?: string;
  href?: string;
  color?: string;
  children?: InlineToken[];
}

const VALID_IMAGE_ALIGNS = new Set<DescriptionImageAlign>(['left', 'center', 'right', 'full']);
const VALID_IMAGE_WIDTHS = new Set<DescriptionImageWidth>(['25', '50', '75', '100']);
const VALID_TEXT_ALIGNS = new Set<RichTextAlign>(['left', 'center', 'right', 'justify']);

const SAFE_COLOR_PALETTE = new Set([
  '#0f172a',
  '#334155',
  '#64748b',
  '#115e59',
  '#0f766e',
  '#047857',
  '#b45309',
  '#b91c1c',
  '#1d4ed8',
  '#6d28d9',
]);

let blockSeq = 1;
export function createRichBlockId(prefix = 'blk'): string {
  blockSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${blockSeq.toString(36)}`;
}

export function sanitizeHexColor(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const clean = raw.trim().toLowerCase();
  if (SAFE_COLOR_PALETTE.has(clean)) return clean;
  if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/.test(clean)) return clean;
  return undefined;
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
}

export function stripHtmlTags(raw: string): string {
  return decodeHtmlEntities(raw.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''));
}

export function isRichHtmlContent(input: string): boolean {
  const trimmed = (input ?? '').trim();
  if (!trimmed) return false;
  return /<\/?(h[1-6]|p|div|figure|img|ul|ol|li|blockquote|hr|table|thead|tbody|tr|th|td|strong|em|b|i|u|s|del|span|br|a)\b[^>]*>/i.test(
    trimmed
  );
}

function getAttr(attrs: string, name: string): string {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>]+))`, 'i');
  const m = attrs.match(re);
  if (!m) return '';
  return decodeHtmlEntities((m[1] ?? m[2] ?? m[3] ?? '').trim());
}

function parseStyleProp(styleAttr: string, prop: string): string {
  const re = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i');
  const m = styleAttr.match(re);
  return m ? m[1].trim() : '';
}

function stripDangerousTags(html: string): string {
  // Remove script/style/iframe/object/embed/svg blocks completely
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|noscript)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|meta|link|base)[^>]*\/?>/gi, '');
}

/**
 * Parses safe inline formatting tags (strong/b, em/i, u, s/del, code, a, span color, br)
 * into a structured AST rendered as pure React JSX with zero dangerouslySetInnerHTML.
 */
export function parseInlineTokens(raw: string): InlineToken[] {
  const cleaned = stripDangerousTags(raw ?? '');
  const tokens: InlineToken[] = [];
  const tagRe = /<\/?([a-z0-9]+)((?:\s+[^<>]*)?)\s*\/?>/gi;

  interface StackFrame {
    tag: string;
    token: InlineToken;
    list: InlineToken[];
  }

  const stack: StackFrame[] = [];
  const currentList = () => (stack.length > 0 ? stack[stack.length - 1].list : tokens);

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tagRe.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      const text = decodeHtmlEntities(cleaned.slice(lastIndex, match.index));
      if (text) {
        currentList().push({ kind: 'text', text });
      }
    }
    lastIndex = tagRe.lastIndex;

    const fullTag = match[0];
    const tag = match[1].toLowerCase();
    const attrs = match[2] ?? '';
    const isClosing = fullTag.startsWith('</');

    if (tag === 'br' && !isClosing) {
      currentList().push({ kind: 'br' });
      continue;
    }

    if (isClosing) {
      const idx = stack.map((s) => s.tag).lastIndexOf(tag);
      if (idx !== -1) {
        stack.length = idx;
      }
      continue;
    }

    if (tag === 'strong' || tag === 'b') {
      const node: InlineToken = { kind: 'strong', children: [] };
      currentList().push(node);
      stack.push({ tag, token: node, list: node.children! });
    } else if (tag === 'em' || tag === 'i') {
      const node: InlineToken = { kind: 'em', children: [] };
      currentList().push(node);
      stack.push({ tag, token: node, list: node.children! });
    } else if (tag === 'u') {
      const node: InlineToken = { kind: 'u', children: [] };
      currentList().push(node);
      stack.push({ tag, token: node, list: node.children! });
    } else if (tag === 's' || tag === 'del' || tag === 'strike') {
      const node: InlineToken = { kind: 's', children: [] };
      currentList().push(node);
      stack.push({ tag, token: node, list: node.children! });
    } else if (tag === 'code') {
      const node: InlineToken = { kind: 'code', children: [] };
      currentList().push(node);
      stack.push({ tag, token: node, list: node.children! });
    } else if (tag === 'a') {
      const rawHref = getAttr(attrs, 'href');
      const safeHref = sanitizeDescriptionUrl(rawHref);
      const node: InlineToken = {
        kind: 'link',
        href: safeHref || undefined,
        children: [],
      };
      currentList().push(node);
      stack.push({ tag, token: node, list: node.children! });
    } else if (tag === 'span') {
      const style = getAttr(attrs, 'style');
      const color = sanitizeHexColor(parseStyleProp(style, 'color') || getAttr(attrs, 'data-color'));
      if (color) {
        const node: InlineToken = { kind: 'color', color, children: [] };
        currentList().push(node);
        stack.push({ tag, token: node, list: node.children! });
      }
    }
    // All other inline tags are silently stripped while preserving their inner text
  }

  if (lastIndex < cleaned.length) {
    const tail = decodeHtmlEntities(cleaned.slice(lastIndex));
    if (tail) {
      currentList().push({ kind: 'text', text: tail });
    }
  }

  return tokens;
}

/**
 * Sanitizes inline HTML to keep only safe formatting tags and safe URL/color attributes.
 */
export function sanitizeInlineHtml(raw: string): string {
  const serializeTokens = (list: InlineToken[]): string =>
    list
      .map((t) => {
        if (t.kind === 'text') return escapeHtml(t.text ?? '');
        if (t.kind === 'br') return '<br />';
        const inner = serializeTokens(t.children ?? []);
        switch (t.kind) {
          case 'strong':
            return `<strong>${inner}</strong>`;
          case 'em':
            return `<em>${inner}</em>`;
          case 'u':
            return `<u>${inner}</u>`;
          case 's':
            return `<s>${inner}</s>`;
          case 'code':
            return `<code>${inner}</code>`;
          case 'link':
            return t.href
              ? `<a href="${escapeHtml(t.href)}" target="_blank" rel="noopener noreferrer">${inner}</a>`
              : inner;
          case 'color':
            return t.color ? `<span style="color:${t.color}">${inner}</span>` : inner;
          default:
            return inner;
        }
      })
      .join('');

  return serializeTokens(parseInlineTokens(raw));
}

function parseImgElement(attrs: string, caption = ''): RichBlock | null {
  const rawSrc = getAttr(attrs, 'src');
  const safeSrc = sanitizeDescriptionUrl(rawSrc);
  if (!safeSrc) return null;

  const alt = getAttr(attrs, 'alt') || 'Product content image';
  const dataAlign = getAttr(attrs, 'data-align').toLowerCase() as DescriptionImageAlign;
  const dataWidth = getAttr(attrs, 'data-width') as DescriptionImageWidth;
  const style = getAttr(attrs, 'style');

  let align: DescriptionImageAlign = VALID_IMAGE_ALIGNS.has(dataAlign) ? dataAlign : 'center';
  if (!VALID_IMAGE_ALIGNS.has(dataAlign)) {
    const fl = parseStyleProp(style, 'float').toLowerCase();
    if (fl === 'left' || fl === 'right') align = fl;
  }

  let width: DescriptionImageWidth = VALID_IMAGE_WIDTHS.has(dataWidth) ? dataWidth : '100';
  if (!VALID_IMAGE_WIDTHS.has(dataWidth)) {
    const w = parseStyleProp(style, 'width').replace(/\s+/g, '');
    if (w === '25%' || w === '50%' || w === '75%' || w === '100%') {
      width = w.replace('%', '') as DescriptionImageWidth;
    }
  }
  if (align === 'full') width = '100';

  const resolvedCaption = caption || getAttr(attrs, 'title') || '';

  return {
    id: createRichBlockId('img'),
    type: 'image',
    content: '',
    image: {
      src: safeSrc,
      alt,
      caption: resolvedCaption.trim(),
      align,
      width,
    },
  };
}

function parseTextAlign(attrs: string): RichTextAlign | undefined {
  const dataAlign = getAttr(attrs, 'data-align').toLowerCase() as RichTextAlign;
  if (VALID_TEXT_ALIGNS.has(dataAlign)) return dataAlign;
  const style = getAttr(attrs, 'style');
  const ta = parseStyleProp(style, 'text-align').toLowerCase() as RichTextAlign;
  if (VALID_TEXT_ALIGNS.has(ta)) return ta;
  return undefined;
}

/**
 * Parses clean HTML (from TinyMCE-style Visual mode or pasted HTML Source)
 * into a flat array of safe RichBlock nodes.
 */
export function parseRichHtmlToBlocks(input: string): RichBlock[] {
  const html = stripDangerousTags((input ?? '').trim());
  if (!html) return [];

  const blocks: RichBlock[] = [];
  const blockRe =
    /<figure([^>]*)>([\s\S]*?)<\/figure>|<table([^>]*)>([\s\S]*?)<\/table>|<(h[1-3]|p|blockquote|ul|ol)([^>]*)>([\s\S]*?)<\/\5>|<hr([^>]*)\/?>|<img([^>]*)\/?>/gi;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const pushLooseText = (segment: string) => {
    const trimmed = segment.replace(/^\s+|\s+$/g, '');
    if (!trimmed) return;
    const parts = trimmed
      .split(/\n{2,}/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const part of parts) {
      blocks.push({
        id: createRichBlockId('p'),
        type: 'p',
        content: sanitizeInlineHtml(part.replace(/\n/g, '<br />')),
      });
    }
  };

  while ((match = blockRe.exec(html)) !== null) {
    if (match.index > lastIndex) {
      pushLooseText(html.slice(lastIndex, match.index));
    }
    lastIndex = blockRe.lastIndex;

    if (match[1] !== undefined || match[2] !== undefined) {
      // <figure>...</figure>
      const figAttrs = match[1] ?? '';
      const figInner = match[2] ?? '';
      const imgMatch = figInner.match(/<img([^>]*)\/?>/i);
      if (imgMatch) {
        const capMatch = figInner.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i);
        const capText = capMatch ? stripHtmlTags(capMatch[1]).trim() : '';
        const mergedAttrs = `${figAttrs} ${imgMatch[1]}`;
        const parsed = parseImgElement(mergedAttrs, capText);
        if (parsed) blocks.push(parsed);
      }
      continue;
    }

    if (match[3] !== undefined || match[4] !== undefined) {
      // <table>...</table>
      const tableInner = match[4] ?? '';
      const rows: string[][] = [];
      const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
      let trMatch: RegExpExecArray | null;
      while ((trMatch = trRe.exec(tableInner)) !== null) {
        const cells: string[] = [];
        const cellRe = /<(th|td)[^>]*>([\s\S]*?)<\/\1>/gi;
        let cellMatch: RegExpExecArray | null;
        while ((cellMatch = cellRe.exec(trMatch[1])) !== null) {
          cells.push(sanitizeInlineHtml(cellMatch[2].trim()));
        }
        if (cells.length > 0) rows.push(cells);
      }
      if (rows.length > 0) {
        blocks.push({ id: createRichBlockId('tbl'), type: 'table', content: '', rows });
      }
      continue;
    }

    if (match[5]) {
      // h1-h3, p, blockquote, ul, ol
      const tag = match[5].toLowerCase() as RichBlockType;
      const attrs = match[6] ?? '';
      const inner = match[7] ?? '';
      const align = parseTextAlign(attrs);

      if (tag === 'ul' || tag === 'ol') {
        const items: string[] = [];
        const liRe = /<li[^>]*>([\s\S]*?)<\/li>/gi;
        let liMatch: RegExpExecArray | null;
        while ((liMatch = liRe.exec(inner)) !== null) {
          const itemClean = sanitizeInlineHtml(liMatch[1].trim());
          if (itemClean) items.push(itemClean);
        }
        if (items.length > 0) {
          blocks.push({
            id: createRichBlockId(tag),
            type: tag,
            content: items.join('\n'),
            align,
          });
        }
      } else {
        // Handle inline <img> tucked directly inside a <p>
        const inlineImg = inner.match(/<img([^>]*)\/?>/i);
        if (tag === 'p' && inlineImg) {
          const before = inner.slice(0, inlineImg.index ?? 0).trim();
          const after = inner.slice((inlineImg.index ?? 0) + inlineImg[0].length).trim();
          if (before) {
            blocks.push({
              id: createRichBlockId('p'),
              type: 'p',
              content: sanitizeInlineHtml(before),
              align,
            });
          }
          const parsedImg = parseImgElement(inlineImg[1]);
          if (parsedImg) blocks.push(parsedImg);
          if (after) {
            blocks.push({
              id: createRichBlockId('p'),
              type: 'p',
              content: sanitizeInlineHtml(after),
              align,
            });
          }
        } else {
          blocks.push({
            id: createRichBlockId(tag),
            type: tag,
            content: sanitizeInlineHtml(inner.trim()),
            align,
          });
        }
      }
      continue;
    }

    if (match[8] !== undefined) {
      blocks.push({ id: createRichBlockId('hr'), type: 'hr', content: '' });
      continue;
    }

    if (match[9] !== undefined) {
      const parsed = parseImgElement(match[9]);
      if (parsed) blocks.push(parsed);
    }
  }

  if (lastIndex < html.length) {
    pushLooseText(html.slice(lastIndex));
  }

  return blocks;
}

function markdownInlineToHtml(raw: string): string {
  let out = escapeHtml(raw);
  // Links [label](url)
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, url: string) => {
    const safe = sanitizeDescriptionUrl(decodeHtmlEntities(url));
    return safe
      ? `<a href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer">${label}</a>`
      : label;
  });
  // Bold **text**
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Italic *text*
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  // Inline code `text`
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  return sanitizeInlineHtml(out);
}

/**
 * Converts either existing Markdown OR rich HTML seamlessly into RichBlock nodes
 * so legacy products open naturally inside the new TinyMCE Visual Editor.
 */
export function parseDescriptionToBlocks(input: string): RichBlock[] {
  const trimmed = (input ?? '').trim();
  if (!trimmed) return [];

  if (isRichHtmlContent(trimmed)) {
    return parseRichHtmlToBlocks(trimmed);
  }

  // Convert legacy Markdown chunks into RichBlocks
  const blocks: RichBlock[] = [];
  const rawChunks = trimmed
    .split(/\n{2,}/)
    .map((c) => c.trim())
    .filter(Boolean);

  for (const chunk of rawChunks) {
    if (/^-{3,}$/.test(chunk) || /^\*{3,}$/.test(chunk)) {
      blocks.push({ id: createRichBlockId('hr'), type: 'hr', content: '' });
      continue;
    }

    const mdImages = extractDescriptionImages(chunk);
    if (mdImages.length === 1 && mdImages[0].raw.trim() === chunk) {
      const img = mdImages[0];
      const meta = parseImageMeta(
        [
          img.meta.align !== 'center' ? `align=${img.meta.align}` : '',
          img.meta.width !== '100' ? `width=${img.meta.width}` : '',
          img.meta.caption ? `caption=${img.meta.caption}` : '',
        ]
          .filter(Boolean)
          .join('|')
      );
      blocks.push({
        id: createRichBlockId('img'),
        type: 'image',
        content: '',
        image: {
          src: sanitizeDescriptionUrl(img.src),
          alt: img.alt || 'Product content image',
          caption: meta.caption,
          align: meta.align,
          width: meta.width,
        },
      });
      continue;
    }

    if (chunk.startsWith('### ')) {
      blocks.push({
        id: createRichBlockId('h3'),
        type: 'h3',
        content: markdownInlineToHtml(chunk.slice(4).trim()),
      });
    } else if (chunk.startsWith('## ')) {
      blocks.push({
        id: createRichBlockId('h2'),
        type: 'h2',
        content: markdownInlineToHtml(chunk.slice(3).trim()),
      });
    } else if (chunk.startsWith('# ')) {
      blocks.push({
        id: createRichBlockId('h1'),
        type: 'h1',
        content: markdownInlineToHtml(chunk.slice(2).trim()),
      });
    } else if (chunk.startsWith('> ')) {
      const body = chunk
        .split('\n')
        .map((line) => line.replace(/^>\s?/, ''))
        .join('<br />');
      blocks.push({
        id: createRichBlockId('bq'),
        type: 'blockquote',
        content: markdownInlineToHtml(body),
      });
    } else if (chunk.split('\n').every((line) => /^[-*]\s+/.test(line.trim()))) {
      const items = chunk
        .split('\n')
        .map((line) => markdownInlineToHtml(line.trim().replace(/^[-*]\s+/, '')));
      blocks.push({
        id: createRichBlockId('ul'),
        type: 'ul',
        content: items.join('\n'),
      });
    } else if (chunk.split('\n').every((line) => /^\d+\.\s+/.test(line.trim()))) {
      const items = chunk
        .split('\n')
        .map((line) => markdownInlineToHtml(line.trim().replace(/^\d+\.\s+/, '')));
      blocks.push({
        id: createRichBlockId('ol'),
        type: 'ol',
        content: items.join('\n'),
      });
    } else {
      blocks.push({
        id: createRichBlockId('p'),
        type: 'p',
        content: markdownInlineToHtml(chunk.replace(/\n/g, '<br />')),
      });
    }
  }

  return blocks;
}

/**
 * Serializes RichBlocks into clean, readable, sanitized HTML suitable for
 * TinyMCE HTML Source view and product.longDescription storage.
 */
export function serializeBlocksToHtml(blocks: RichBlock[]): string {
  return blocks
    .map((block) => {
      const alignAttr =
        block.align && block.align !== 'left' ? ` style="text-align:${block.align}"` : '';

      switch (block.type) {
        case 'h1':
          return `<h1${alignAttr}>${sanitizeInlineHtml(block.content)}</h1>`;
        case 'h2':
          return `<h2${alignAttr}>${sanitizeInlineHtml(block.content)}</h2>`;
        case 'h3':
          return `<h3${alignAttr}>${sanitizeInlineHtml(block.content)}</h3>`;
        case 'blockquote':
          return `<blockquote${alignAttr}>${sanitizeInlineHtml(block.content)}</blockquote>`;
        case 'hr':
          return '<hr />';
        case 'ul':
        case 'ol': {
          const items = block.content
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line) => `  <li>${sanitizeInlineHtml(line)}</li>`)
            .join('\n');
          return items ? `<${block.type}>\n${items}\n</${block.type}>` : '';
        }
        case 'image': {
          if (!block.image?.src) return '';
          const safeSrc = sanitizeDescriptionUrl(block.image.src);
          if (!safeSrc) return '';
          const align = VALID_IMAGE_ALIGNS.has(block.image.align) ? block.image.align : 'center';
          const width =
            align === 'full'
              ? '100'
              : VALID_IMAGE_WIDTHS.has(block.image.width)
                ? block.image.width
                : '100';
          const alt = escapeHtml(block.image.alt || 'Product content image');
          const caption = block.image.caption?.trim()
            ? `\n  <figcaption>${escapeHtml(block.image.caption.trim())}</figcaption>`
            : '';
          return `<figure data-align="${align}" data-width="${width}">\n  <img src="${escapeHtml(safeSrc)}" alt="${alt}" data-align="${align}" data-width="${width}" />${caption}\n</figure>`;
        }
        case 'table': {
          const rows = block.rows ?? [];
          if (rows.length === 0) return '';
          const [header, ...body] = rows;
          const headHtml = `  <thead>\n    <tr>${header.map((c) => `<th>${sanitizeInlineHtml(c)}</th>`).join('')}</tr>\n  </thead>`;
          const bodyHtml =
            body.length > 0
              ? `\n  <tbody>\n${body
                  .map(
                    (r) =>
                      `    <tr>${r.map((c) => `<td>${sanitizeInlineHtml(c)}</td>`).join('')}</tr>`
                  )
                  .join('\n')}\n  </tbody>`
              : '';
          return `<table>\n${headHtml}${bodyHtml}\n</table>`;
        }
        case 'p':
        default: {
          const inner = sanitizeInlineHtml(block.content);
          return inner.trim() ? `<p${alignAttr}>${inner}</p>` : '';
        }
      }
    })
    .filter(Boolean)
    .join('\n\n');
}

export function countWordsInBlocks(blocks: RichBlock[]): number {
  let words = 0;
  for (const b of blocks) {
    if (b.type === 'hr') continue;
    if (b.type === 'image') {
      if (b.image?.caption) {
        words += b.image.caption.trim().split(/\s+/).filter(Boolean).length;
      }
      continue;
    }
    if (b.type === 'table') {
      for (const row of b.rows ?? []) {
        for (const cell of row) {
          const plain = stripHtmlTags(cell).trim();
          if (plain) words += plain.split(/\s+/).filter(Boolean).length;
        }
      }
      continue;
    }
    const plain = stripHtmlTags(b.content).trim();
    if (plain) words += plain.split(/\s+/).filter(Boolean).length;
  }
  return words;
}
