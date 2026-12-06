/**
 * Fixture runner for the client-side markdown subset: block/inline rules and,
 * above all, that raw user markup can never survive into the output.
 * Run: node --experimental-strip-types scripts/verify-markdown.ts
 */
import assert from 'node:assert/strict';
import { escapeHtml, renderMarkdown } from '../src/lib/markdown.ts';

let passed = 0;
function check(name: string, run: () => void): void {
  run();
  passed += 1;
  console.log(`PASS  ${name}`);
}

check('escapeHtml neutralises the four dangerous characters', () => {
  assert.equal(escapeHtml('<b>"&</b>'), '&lt;b&gt;&quot;&amp;&lt;/b&gt;');
});

check('headings, bold, italic, and inline code render', () => {
  assert.equal(renderMarkdown('## Hello'), '<h2>Hello</h2>');
  assert.equal(renderMarkdown('**bold** and *it* and `code`'), '<p><strong>bold</strong> and <em>it</em> and <code>code</code></p>');
});

check('fenced code blocks keep their contents escaped', () => {
  const out = renderMarkdown('```js\nconst a = 1 < 2;\n```');
  assert.equal(out, '<pre><code>const a = 1 &lt; 2;</code></pre>');
});

check('dash lists become list items', () => {
  assert.equal(renderMarkdown('- one\n- two'), '<ul><li>one</li><li>two</li></ul>');
});

check('numbered lists become ordered list items', () => {
  assert.equal(renderMarkdown('1. first\n2. second'), '<ol><li>first</li><li>second</li></ol>');
});

check('a block of dashes becomes a horizontal rule', () => {
  assert.equal(renderMarkdown('---'), '<hr>');
  assert.equal(renderMarkdown('before\n\n***\n\nafter'), '<p>before</p><hr><p>after</p>');
});

check('quoted lines become a blockquote, contents still escaped', () => {
  assert.equal(renderMarkdown('> quoted **text**'), '<blockquote><p>quoted <strong>text</strong></p></blockquote>');
  const out = renderMarkdown('> <script>alert(1)</script>');
  assert.equal(out.includes('<script>'), false);
  assert.ok(out.includes('&lt;script&gt;'));
});

check('single newlines inside a paragraph become line breaks', () => {
  assert.equal(renderMarkdown('line one\nline two'), '<p>line one<br>line two</p>');
});

check('links only follow http(s) URLs', () => {
  assert.equal(
    renderMarkdown('[ok](https://example.com)'),
    '<p><a href="https://example.com" rel="noopener noreferrer">ok</a></p>'
  );
  const javascript = renderMarkdown('[bad](javascript:alert(1))');
  assert.equal(javascript.includes('<a href'), false);
  assert.ok(javascript.includes('javascript:alert(1)'));
});

check('script tags in a body stay inert text', () => {
  const out = renderMarkdown('<script>alert("x")</script>');
  assert.equal(out.includes('<script>'), false);
  assert.ok(out.includes('&lt;script&gt;'));
});

check('quotes and ampersands survive as entities', () => {
  // Escaping happens in renderMarkdown before the inline rules run.
  const out = renderMarkdown('a "quoted" & <tag>');
  assert.equal(out, '<p>a &quot;quoted&quot; &amp; &lt;tag&gt;</p>');
});

console.log(`${passed}/${passed} fixtures passed`);