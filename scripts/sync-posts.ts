/**
 * Syncs published blog posts from Supabase into src/content/blog as markdown,
 * so a deploy build renders the database as the source of truth while local
 * development keeps using the git-tracked files.
 *
 * Run by deploy.yml before `astro build`. Exits 0 and writes nothing when
 * PUBLIC_SUPABASE_* is unset (local dev and CI verify). Fails loudly when the
 * posts table is missing, so a deploy never silently ships stale content.
 * Anon reads only published rows, so drafts are never synced; preview those
 * in the /admin editor instead.
 *
 * Run: node --experimental-strip-types scripts/sync-posts.ts
 */
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { yamlString } from './new-post.ts';

const BLOG_DIR = 'src/content/blog';

export interface PostRow {
  slug: string;
  title: string;
  description: string;
  body: string;
  pub_date: string;
  updated_date: string | null;
  tags: string[] | null;
  draft: boolean;
}

/** Markdown file for one row. Synced rows are published, so draft is false. */
export function rowToMarkdown(row: PostRow): { relPath: string; content: string } {
  const lines = [
    '---',
    `title: ${yamlString(row.title)}`,
    `description: ${yamlString(row.description)}`,
    `pubDate: ${row.pub_date}`,
  ];
  if (row.updated_date) {
    lines.push(`updatedDate: ${row.updated_date}`);
  }
  const tags = row.tags ?? [];
  lines.push(`tags: [${tags.map((tag) => yamlString(tag)).join(', ')}]`);
  lines.push('draft: false');
  lines.push('---', '', row.body ?? '', '');
  return { relPath: `${BLOG_DIR}/${row.slug}.md`, content: lines.join('\n') };
}

export function planSync(rows: PostRow[]): Array<{ relPath: string; content: string }> {
  return rows.filter((row) => !row.draft).map(rowToMarkdown);
}

async function main(): Promise<void> {
  const url = process.env.PUBLIC_SUPABASE_URL;
  const anonKey = process.env.PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    console.log('Supabase not configured; skipping post sync (git-tracked content used).');
    return;
  }

  const endpoint =
    `${url.replace(/\/$/, '')}/rest/v1/posts?select=slug,title,description,body,pub_date,updated_date,tags,draft` +
    '&order=pub_date.desc';
  const response = await fetch(endpoint, {
    headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
  });
  if (!response.ok) {
    const text = await response.text();
    console.error(
      `Post sync failed: ${response.status} ${response.statusText} from Supabase.\n` +
        'Apply the posts section of supabase/schema.sql per docs/supabase-setup.md, then re-run the deploy.\n' +
        `Response: ${text.slice(0, 300)}`
    );
    process.exit(1);
  }

  const rows = (await response.json()) as PostRow[];
  const planned = planSync(rows);
  for (const file of planned) {
    writeFileSync(file.relPath, file.content, 'utf8');
    console.log(`Synced ${file.relPath}`);
  }
  console.log(`Synced ${planned.length} published post(s).`);
}

const invokedDirectly =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}