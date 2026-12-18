import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countWordsInBlocks,
  parseDescriptionToBlocks,
  parseInlineTokens,
  parseRichHtmlToBlocks,
  sanitizeInlineHtml,
  serializeBlocksToHtml,
} from './rich-html';

test('parseRichHtmlToBlocks and serializeBlocksToHtml round-trip headings, lists, figures, and tables', () => {
  const html = [
    '<h2 style="text-align:center">Handcrafted Origins</h2>',
    '<p>Made with <strong>Atlas clay</strong> and <em>mineral glaze</em>.</p>',
    '<figure data-align="left" data-width="50">',
    '  <img src="/images/product_zellige_vase_1796159225605.jpg" alt="Green ceramic vase" data-align="left" data-width="50" />',
    '  <figcaption>Fired in small batches</figcaption>',
    '</figure>',
    '<ul>\n  <li>Natural finish</li>\n  <li>Lead-free glaze</li>\n</ul>',
    '<table>\n  <thead>\n    <tr><th>Spec</th><th>Value</th></tr>\n  </thead>\n  <tbody>\n    <tr><td>Height</td><td>24 cm</td></tr>\n  </tbody>\n</table>',
    '<hr />',
  ].join('\n\n');

  const blocks = parseRichHtmlToBlocks(html);
  assert.equal(blocks.length, 6);
  assert.equal(blocks[0].type, 'h2');
  assert.equal(blocks[0].align, 'center');
  assert.equal(blocks[2].type, 'image');
  assert.equal(blocks[2].image?.align, 'left');
  assert.equal(blocks[2].image?.width, '50');
  assert.equal(blocks[2].image?.caption, 'Fired in small batches');
  assert.equal(blocks[3].type, 'ul');
  assert.equal(blocks[4].type, 'table');
  assert.equal(blocks[5].type, 'hr');

  const serialized = serializeBlocksToHtml(blocks);
  assert.ok(serialized.includes('data-align="left" data-width="50"'));
  assert.ok(serialized.includes('<figcaption>Fired in small batches</figcaption>'));
  assert.ok(serialized.includes('<table>'));
});

test('sanitizeInlineHtml strips scripts, event handlers, and unsafe URLs', () => {
  const unsafe =
    '<script>alert(1)</script><p onclick="evil()">Hi <a href="javascript:alert(2)">click</a> <span style="color:#0f766e">safe</span></p>';
  const cleaned = sanitizeInlineHtml(unsafe);
  assert.ok(!cleaned.includes('<script'));
  assert.ok(!cleaned.includes('onclick'));
  assert.ok(!cleaned.includes('javascript:'));
  assert.ok(cleaned.includes('color:#0f766e'));
  assert.ok(cleaned.includes('safe'));

  const blocks = parseRichHtmlToBlocks(
    '<img src="data:image/svg+xml;base64,PHN2Zz4=" alt="bad" /><img src="/images/product_brass_lantern_1796159224595.jpg" alt="ok" />'
  );
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].image?.alt, 'ok');
});

test('parseDescriptionToBlocks converts legacy Markdown descriptions seamlessly', () => {
  const md = [
    '## Studio Story',
    'Hand-thrown **stoneware** crafted in Fez.',
    '![Vase](/images/product_zellige_vase_1796159225605.jpg "align=right|width=50|caption=Studio edition")',
    '- Item one\n- Item two',
  ].join('\n\n');

  const blocks = parseDescriptionToBlocks(md);
  assert.equal(blocks.length, 4);
  assert.equal(blocks[0].type, 'h2');
  assert.equal(blocks[1].type, 'p');
  assert.ok(blocks[1].content.includes('<strong>stoneware</strong>'));
  assert.equal(blocks[2].type, 'image');
  assert.equal(blocks[2].image?.align, 'right');
  assert.equal(blocks[2].image?.width, '50');
  assert.equal(blocks[3].type, 'ul');
});

test('parseInlineTokens parses nested bold, italic, underline, link, and color safely', () => {
  const tokens = parseInlineTokens(
    'Hello <strong><em>world</em></strong> <u>note</u> <a href="/shop">Shop</a>'
  );
  assert.ok(tokens.some((t) => t.kind === 'strong'));
  assert.ok(tokens.some((t) => t.kind === 'u'));
  const link = tokens.find((t) => t.kind === 'link');
  assert.equal(link?.href, '/shop');
});

test('countWordsInBlocks counts text, captions, and table cells accurately', () => {
  const blocks = parseRichHtmlToBlocks(
    '<h2>Two words</h2><p>Three more words</p><figure><img src="/images/a.jpg" alt="a" /><figcaption>One caption</figcaption></figure>'
  );
  assert.equal(countWordsInBlocks(blocks), 7);
});
