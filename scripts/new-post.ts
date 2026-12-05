/**
 * Scaffolds a new blog post with valid frontmatter for the blog collection.
 * Run: node --experimental-strip-types scripts/new-post.ts "Title" ["description"]
 *
 * The file is created as a draft: preview it with `npm run dev` (drafts show
 * on /blog with a Draft badge), then flip `draft: false` and commit to publish.
 * The scaffold logic is a pure function so scripts/verify-new-post.ts can
 * exercise it without touching the filesystem.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { toLocalDateKey } from '../src/lib/habits.ts';

const BLOG_DIR = 'src/content/blog';

/** URL-safe slug: lowercase, hyphenated, accents folded away. */
export function slugify(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'post';
}

/** YAML-safe double-quoted scalar: escapes backslashes and quotes. Shared with sync-posts. */
export function yamlString(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

export function scaffoldPost(opts: {
  title: string;
  description?: string;
  dateKey?: string;
}): { relPath: string; content: string } {
  const title = opts.title.trim();
  if (!title) {
    throw new Error('A post title is required.');
  }
  const slug = slugify(title);
  const description = opts.description?.trim() || 'A new note.';
  const dateKey = opts.dateKey ?? toLocalDateKey();
  const content = [
    '---',
    `title: ${yamlString(title)}`,
    `description: ${yamlString(description)}`,
    `pubDate: ${dateKey}`,
    'tags: []',
    'draft: true',
    '---',
    '',
    'Write the post here.',
    '',
  ].join('\n');
  return { relPath: `${BLOG_DIR}/${slug}.md`, content };
}

function main(argv: string[]): void {
  const [title, description] = argv.slice(2);
  if (!title?.trim()) {
    console.error('Usage: node --experimental-strip-types scripts/new-post.ts "Title" ["description"]');
    process.exit(1);
  }

  const { relPath, content } = scaffoldPost({ title, description });
  if (existsSync(relPath)) {
    console.error(`Refusing to overwrite ${relPath}. Pick another title or edit the file.`);
    process.exit(1);
  }

  mkdirSync(path.dirname(relPath), { recursive: true });
  writeFileSync(relPath, content, 'utf8');

  console.log(`Created ${relPath}`);
  console.log('Next steps:');
  console.log('  1. Write the post, then preview drafts with `npm run dev` at /blog.');
  console.log('  2. To publish, set `draft: false` (and add tags / updatedDate as wanted).');
  console.log('  3. Commit and push; CI deploys master to GitHub Pages.');
}

const invokedDirectly =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
  main(process.argv);
}