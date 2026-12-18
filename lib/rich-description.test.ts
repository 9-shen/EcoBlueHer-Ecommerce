import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractDescriptionImages,
  formatMarkdownImage,
  insertBlockMarkdownAtCursor,
  moveDescriptionImageBlock,
  parseImageMeta,
  removeDescriptionImageAt,
  sanitizeDescriptionUrl,
  serializeImageMeta,
  updateDescriptionImageAt,
  validateDescriptionImageSrc,
} from './rich-description';

test('parseImageMeta and serializeImageMeta round-trip alignment, width, and caption', () => {
  const title = serializeImageMeta({
    align: 'left',
    width: '50',
    caption: 'Hand-glazed in Safi | Morocco',
  });
  assert.equal(title, 'align=left|width=50|caption=Hand-glazed in Safi / Morocco');

  const parsed = parseImageMeta(title);
  assert.deepEqual(parsed, {
    align: 'left',
    width: '50',
    caption: 'Hand-glazed in Safi / Morocco',
  });

  // Plain non-structured title becomes caption with default center/100
  assert.deepEqual(parseImageMeta('Studio detail shot'), {
    align: 'center',
    width: '100',
    caption: 'Studio detail shot',
  });

  // Full width forces width 100
  assert.equal(serializeImageMeta({ align: 'full', width: '50' }), 'align=full');
  assert.equal(serializeImageMeta({ align: 'center', width: '100', caption: '' }), '');
});

test('formatMarkdownImage and extractDescriptionImages support data URLs cleanly', () => {
  const dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB';
  const snippet = formatMarkdownImage({
    src: dataUrl,
    alt: 'Cobalt [Bowl]',
    align: 'right',
    width: '50',
    caption: 'Kiln-fired finish',
  });
  assert.equal(
    snippet,
    `![Cobalt (Bowl)](${dataUrl} "align=right|width=50|caption=Kiln-fired finish")`
  );

  const md = `## Overview\n\nCrafted by hand.\n\n${snippet}\n\nCare instructions.`;
  const images = extractDescriptionImages(md);
  assert.equal(images.length, 1);
  assert.equal(images[0].alt, 'Cobalt (Bowl)');
  assert.equal(images[0].src, dataUrl);
  assert.equal(images[0].meta.align, 'right');
  assert.equal(images[0].meta.width, '50');
  assert.equal(images[0].meta.caption, 'Kiln-fired finish');
});

test('updateDescriptionImageAt, removeDescriptionImageAt, and moveDescriptionImageBlock mutate accurately', () => {
  const img1 = formatMarkdownImage({ src: '/images/one.jpg', alt: 'First' });
  const img2 = formatMarkdownImage({ src: '/images/two.jpg', alt: 'Second' });
  const md = `Intro paragraph\n\n${img1}\n\nMiddle paragraph\n\n${img2}`;

  const updated = updateDescriptionImageAt(md, 0, {
    align: 'center',
    width: '75',
    caption: 'Updated caption',
  });
  assert.ok(updated.includes('![First](/images/one.jpg "width=75|caption=Updated caption")'));
  assert.ok(updated.includes('![Second](/images/two.jpg)'));

  const movedUp = moveDescriptionImageBlock(md, 0, 'up');
  assert.ok(movedUp.startsWith('![First](/images/one.jpg)'));
  assert.ok(movedUp.includes('Intro paragraph'));

  const movedDown = moveDescriptionImageBlock(md, 0, 'down');
  assert.ok(movedDown.indexOf('Middle paragraph') < movedDown.indexOf('![First]'));

  const removed = removeDescriptionImageAt(md, 0);
  assert.equal(removed.includes('/images/one.jpg'), false);
  assert.ok(removed.includes('Intro paragraph'));
  assert.ok(removed.includes('/images/two.jpg'));
});

test('insertBlockMarkdownAtCursor adds clean blank line separators', () => {
  const img = '![Lamp](/images/lamp.jpg)';
  const res = insertBlockMarkdownAtCursor('Hello world', 5, 5, img);
  assert.equal(res.nextValue, 'Hello\n\n![Lamp](/images/lamp.jpg)\n\n world');
  assert.equal(res.cursorPos, 'Hello\n\n![Lamp](/images/lamp.jpg)\n\n'.length);
});

test('sanitizeDescriptionUrl and validateDescriptionImageSrc block unsafe schemes', () => {
  assert.equal(sanitizeDescriptionUrl('/images/a.jpg'), '/images/a.jpg');
  assert.equal(sanitizeDescriptionUrl('data:image/webp;base64,abc123='), 'data:image/webp;base64,abc123=');
  assert.equal(sanitizeDescriptionUrl('data:image/svg+xml;base64,PHN2Zz4='), '');
  assert.equal(sanitizeDescriptionUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeDescriptionUrl('https://daratlas.ma/guide'), 'https://daratlas.ma/guide');

  assert.equal(validateDescriptionImageSrc('/images/product.jpg').ok, true);
  assert.equal(validateDescriptionImageSrc('https://picsum.photos/seed/1/400/300').ok, true);
  assert.equal(validateDescriptionImageSrc('data:image/png;base64,AAAA').ok, true);
  assert.equal(validateDescriptionImageSrc('javascript:alert(1)').ok, false);
  assert.equal(validateDescriptionImageSrc('https://untrusted.example.com/x.png').ok, false);
});
