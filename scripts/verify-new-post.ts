/**
 * Fixture runner for the post scaffolder: slugs, YAML-safe frontmatter, and
 * the draft default. Pure functions only — nothing is written to disk.
 * Run: node --experimental-strip-types scripts/verify-new-post.ts
 */
import assert from 'node:assert/strict';
import { scaffoldPost, slugify } from './new-post.ts';

let passed = 0;
function check(name: string, run: () => void): void {
  run();
  passed += 1;
  console.log(`PASS  ${name}`);
}

check('slugify hyphenates and lowercases', () => {
  assert.equal(slugify('Hello, World!'), 'hello-world');
});

check('slugify drops punctuation-only gaps', () => {
  assert.equal(slugify('Streak math & the UTC trap'), 'streak-math-the-utc-trap');
});

check('slugify folds accents away', () => {
  assert.equal(slugify('Café naïve'), 'cafe-naive');
});

check('slugify falls back for empty or symbol-only titles', () => {
  assert.equal(slugify(''), 'post');
  assert.equal(slugify('!!! ???'), 'post');
});

check('scaffold writes drafts under src/content/blog', () => {
  const { relPath, content } = scaffoldPost({ title: 'My First Post', dateKey: '2026-12-05' });
  assert.equal(relPath, 'src/content/blog/my-first-post.md');
  assert.ok(content.startsWith('---\n'));
  assert.match(content, /^pubDate: \d{4}-\d{2}-\d{2}$/m);
  assert.equal(content.includes('pubDate: 2026-12-05'), true);
  assert.equal(content.includes('draft: true'), true);
  assert.equal(content.includes('tags: []'), true);
});

check('scaffold uses today when no date is given', () => {
  const { content } = scaffoldPost({ title: 'Dated' });
  const match = content.match(/^pubDate: (.+)$/m);
  assert.ok(match);
  assert.match(match[1] ?? '', /^\d{4}-\d{2}-\d{2}$/);
});

check('scaffold defaults the description and trims the title', () => {
  const { content } = scaffoldPost({ title: '  Padded  ' });
  assert.equal(content.includes('title: "Padded"'), true);
  assert.equal(content.includes('description: "A new note."'), true);
});

check('scaffold keeps a custom description', () => {
  const { content } = scaffoldPost({ title: 'Described', description: '  Why offline-first.  ' });
  assert.equal(content.includes('description: "Why offline-first."'), true);
});

check('scaffold quotes titles so colons and quotes stay YAML-safe', () => {
  const { content } = scaffoldPost({ title: 'Why: "static" sites' });
  assert.equal(content.includes('title: "Why: \\"static\\" sites"'), true);
});

check('frontmatter block holds exactly the schema keys in order', () => {
  const { content } = scaffoldPost({ title: 'Shape', dateKey: '2026-01-02' });
  const lines = content.split('\n');
  assert.equal(lines[0], '---');
  const end = lines.indexOf('---', 1);
  const keys = lines.slice(1, end).map((line) => line.split(':')[0]);
  assert.deepEqual(keys, ['title', 'description', 'pubDate', 'tags', 'draft']);
});

check('scaffold rejects an empty title', () => {
  assert.throws(() => scaffoldPost({ title: '   ' }), /title is required/);
});

console.log(`${passed}/${passed} fixtures passed`);