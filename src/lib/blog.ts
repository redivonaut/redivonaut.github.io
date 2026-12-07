/**
 * Pure blog helpers shared by the build-time pages, the runtime blog list, the
 * 404 post shim, and the admin preview. Imports nothing from Astro, Supabase, or
 * the DOM so it runs under plain Node in scripts/verify-blog.ts.
 */

/** Local calendar day as YYYY-MM-DD (never derive it from toISOString). */
export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Rough reading time in whole minutes at 200 words per minute. Markdown
 * decoration, links, and fenced code are stripped before counting, and even an
 * empty body reports one minute so the label is never "0 min read".
 */
export function readingTime(markdown: string): number {
  const words = markdown
    // Fenced code: backticks or tildes, three or more, closed by the same run.
    .replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\1[ \t]*$/gm, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    // Leading block markers (headings, bullets, ordered lists) are not words.
    .replace(/^[ \t]*(?:#{1,6}|[-*+]|\d+[.)])[ \t]+/gm, ' ')
    .replace(/[#>*_`~|]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

/**
 * Render a publication date as a calendar day in UTC. Frontmatter dates are
 * parsed as UTC-midnight, and Supabase supplies plain YYYY-MM-DD strings, so
 * using UTC makes the dev preview and the static build agree in every timezone.
 */
export function formatPostDate(value: string | Date): string {
  const date =
    typeof value === 'string'
      ? new Date(`${value.slice(0, 10)}T00:00:00Z`)
      : value;
  return date.toLocaleDateString('en', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}
