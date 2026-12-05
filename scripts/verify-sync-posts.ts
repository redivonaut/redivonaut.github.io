/**
 * Fixture runner for the deploy-time post sync: row-to-markdown mapping and
 * the draft filter. Pure functions only — no network, no filesystem writes.
 * Run: node --experimental-strip-types scripts/verify-sync-posts.ts
 */
import assert from 'node:assert/strict';
import { planSync, rowToMarkdown, type PostRow } from './sync-posts.ts';

let passed = 0;
function check(name: string, run: () => void): void {
  run();
  passed += 1;
  console.log(`PASS  ${name}`);
}

const published: PostRow = {
  slug: 'my-post',
  title: 'My post',
  description: 'A summary.',
  body: '',
  pub_date: '2026-12-05',
  updated_date: null,
  tags: ['blog'],
  draft: false,
};

check('a published row maps to a markdown file under src/content/blog', () => {
  const { relPath, content } = rowToMarkdown(published);
  assert.equal(relPath, 'src/content/blog/my-post.md');
  assert.ok(content.startsWith('---\n'));
  assert.ok(content.includes('title: "My post"'));
  assert.ok(content.includes('description: "A summary."'));
  assert.ok(content.includes('pubDate: 2026-12-05'));
  assert.ok(content.includes('tags: ["blog"]'));
  assert.ok(content.includes('draft: false'));
});

check('updatedDate is omitted when null and emitted when set', () => {
  const without = rowToMarkdown(published).content;
  assert.equal(without.includes('updatedDate:'), false);
  const withUpdated = rowToMarkdown({ ...published, updated_date: '2026-12-06' }).content;
  assert.ok(withUpdated.includes('updatedDate: 2026-12-06'));
});

check('empty tags serialize as an empty flow sequence', () => {
  const { content } = rowToMarkdown({ ...published, tags: [] });
  assert.ok(content.includes('tags: []'));
});

check('tags and titles stay YAML-safe', () => {
  const { content } = rowToMarkdown({
    ...published,
    title: 'Why: "quotes" and \\ backslashes',
    tags: ['a "quoted" tag'],
  });
  assert.ok(content.includes('title: "Why: \\"quotes\\" and \\\\ backslashes"'));
  assert.ok(content.includes('tags: ["a \\"quoted\\" tag"]'));
});

check('the body is preserved verbatim after the frontmatter', () => {
  const { content } = rowToMarkdown({ ...published, body: 'Line one.\n\nLine two.' });
  assert.ok(content.endsWith('Line one.\n\nLine two.\n'));
});

check('draft rows are never synced', () => {
  const planned = planSync([published, { ...published, slug: 'hidden', draft: true }]);
  assert.equal(planned.length, 1);
  assert.equal(planned[0]?.relPath, 'src/content/blog/my-post.md');
});

check('frontmatter keys keep the collection schema order', () => {
  const { content } = rowToMarkdown({ ...published, updated_date: '2026-12-06' });
  const lines = content.split('\n');
  const end = lines.indexOf('---', 1);
  const keys = lines.slice(1, end).map((line) => line.split(':')[0]);
  assert.deepEqual(keys, ['title', 'description', 'pubDate', 'updatedDate', 'tags', 'draft']);
});

console.log(`${passed}/${passed} fixtures passed`);