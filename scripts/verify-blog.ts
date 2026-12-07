/**
 * Fixture runner for the pure blog helpers: local date keys, reading time, and
 * UTC-stable date formatting.
 * Run: node --experimental-strip-types scripts/verify-blog.ts
 */
import assert from 'node:assert/strict';
import { formatPostDate, readingTime, toLocalDateKey } from '../src/lib/blog.ts';

let passed = 0;
function check(name: string, run: () => void): void {
  run();
  passed += 1;
  console.log(`PASS  ${name}`);
}

check('toLocalDateKey pads month and day', () => {
  assert.equal(toLocalDateKey(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(toLocalDateKey(new Date(2026, 11, 31)), '2026-12-31');
});

check('reading time is at least one minute', () => {
  assert.equal(readingTime(''), 1);
  assert.equal(readingTime('A short note.'), 1);
  assert.equal(readingTime('word '.repeat(200)), 1);
});

check('reading time rounds up past 200 words', () => {
  assert.equal(readingTime('word '.repeat(201)), 2);
  assert.equal(readingTime('word '.repeat(401)), 3);
});

check('reading time ignores fenced code', () => {
  const body = 'One sentence.\n\n```\n' + 'code '.repeat(500) + '\n```';
  assert.equal(readingTime(body), 1);
});

check('reading time ignores tilde fenced code', () => {
  const body = 'One sentence.\n\n~~~\n' + 'code '.repeat(500) + '\n~~~';
  assert.equal(readingTime(body), 1);
});

check('reading time does not count list markers as words', () => {
  assert.equal(readingTime('- item\n'.repeat(400)), 2);
  assert.equal(readingTime('1. item\n'.repeat(400)), 2);
});

check('reading time counts link labels, not URLs', () => {
  const body = `[${'label '.repeat(199)}](https://example.com/${'path/'.repeat(300)})`;
  assert.equal(readingTime(body), 1);
});

check('formatPostDate reads YYYY-MM-DD as UTC', () => {
  assert.equal(formatPostDate('2026-12-07'), 'Dec 7, 2026');
  assert.equal(formatPostDate(new Date('2026-01-02T00:00:00Z')), 'Jan 2, 2026');
});

console.log(`\n${passed}/${passed} fixtures passed`);
