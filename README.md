# Redivonaut

Redivonaut is a personal site with a habit tracker that actually works offline. Astro 7 + Tailwind 4, static output, no server routes.

## What's here

- `/` — hero with the Voyager Golden Record quote and project cards.
- `/habits` — add, edit, and delete habits; one 52-week heatmap per habit; click any day to toggle it, or use the arrow keys once a cell has focus; current and longest streak per habit. An optional **weekly goal** (positive integer, set in Edit) shows `X/Y this week` — completions in the rolling 7 days ending today — and is absent when unset; localStorage-only, not a Supabase field.
- `/mood` — one of five ordered moods per local day, over the same 52-week heatmap. Pick today or click any past day; clearing a day removes the entry. An optional plain-text **note** can be added per day from the picker ("Save note"), persists across picker reopens, shows in the today summary and heatmap hover label, and survives backup/restore.
- Blog — `/blog` lists published posts: markdown files in `src/content/blog/` in local mode (`draft: true` hides a post); in Supabase mode the `posts` table is the source and the list renders live, so saving in the account dashboard publishes instantly (see [Account dashboard](#account-dashboard-supabase-mode)).
- Account — an always-visible header link shows Sign in / Account and opens `/admin`, the owner dashboard: magic-link sign-in, a markdown post editor with a formatting toolbar and live preview, and the Your Data backup controls, gated by the same Supabase session as the trackers.
- The account dashboard has export/import controls for a JSON backup of the local tracker data.

Data lives in `localStorage` by default. No account, no network, no backend.

## Design

The site is dark-first: a near-black `#02040a` page under a 40px blueprint grid, a
burnt-amber accent, and a light theme (`#fafafa`) one click away in the header (the
choice persists in `localStorage`). Type is the system font stack. The header is a 56px
sticky bar holding a Blog link, an Account hamburger menu, and the theme toggle: on the home page
it hides at the top and slides back in on scroll or hover, while every other page keeps
it visible. The home page's Voyager graphic is theme-matched — neon wireframe on dark,
flat amber drawing on light — rendered at full opacity, anchored at the top, rotated
30° and sized so the whole probe stays inside the first viewport (only the outer tip
bleeds past the right edge, clipped sideways so the page never grows a horizontal
scrollbar). Every text group — the home hero, page intros, article bodies — sits on
its own raised surface card so copy never floats loose over the grid.
All colour pairs live in `src/styles/global.css` and are checked for WCAG AA in both
themes by `scripts/verify-contrast.ts`.

## Going live with Supabase

The Supabase path is wired but dormant: `src/lib/habit-store.ts` switches adapters the moment `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY` both exist, and writes then require an owner session via magic link. RLS in `supabase/schema.sql` is the real boundary — the UI hiding is defense in depth.

The schema is applied manually; [docs/supabase-setup.md](docs/supabase-setup.md) has the one-time setup, verification, and rollback steps. Do not set the env vars before the schema is applied: with both vars present but no tables, the site is configured but every query fails.

## Local development

```bash
npm install
npm run dev        # http://localhost:4321
```

The dev server can run detached: `astro dev --background`, then `astro dev status`, `astro dev logs`, `astro dev stop`.

## Writing and publishing posts

Posts are markdown files in `src/content/blog/`, typed by `src/content.config.ts`:
`title`, `description`, and `pubDate` are required; `tags`, `updatedDate`, and
`draft` are optional. To start one:

```bash
npm run new-post -- "Post title" "Optional description"
```

This scaffolds `src/content/blog/<slug>.md` with valid, YAML-safe frontmatter and
`draft: true`. Drafts never appear on the published site, but they are previewable
locally: `npm run dev` lists them on `/blog` with a Draft badge. To publish, set
`draft: false`, then commit and push — CI deploys `master` to GitHub Pages. Edits
work the same way: change the file, preview, commit. Add `updatedDate: YYYY-MM-DD`
to show an "Updated" line on a post you revise.

## Account dashboard (Supabase mode)

When both `PUBLIC_SUPABASE_*` are present at build time and the schema is applied,
the header shows a **Sign in** button (becoming **Account** once signed in) that
opens `/admin`: the owner dashboard with the magic-link sign-in card, the post
editor, and the Your Data backup card, behind the same Supabase session as the
trackers (owner address only; RLS refuses everyone else).

The editor has a formatting toolbar (bold, italic, headings, link, code, lists,
quote, divider) with Ctrl/Cmd+B, Ctrl/Cmd+I, and Ctrl/Cmd+K shortcuts, and a live
preview that mirrors the published post page — title, date, draft badge, then the
rendered body — updating as you type. Your Data (export/import of the
browser-local tracker backups) lives on the dashboard in both modes.

The `posts` table is the blog's source in this mode, read live in the browser:
**saving a published post puts it on the blog immediately — no deploy, no GitHub
Actions.** Post URLs for database-only slugs are rendered by the 404 page's client
shim, which fetches the post by slug. Drafts preview inside the editor and stay
hidden until you uncheck Draft. Without the env vars the dashboard reports itself
disabled and the file-based workflow above is the source of truth. Full runbook,
including migrating the git-tracked posts: [docs/supabase-setup.md](docs/supabase-setup.md).

## Checks

```bash
npm run verify        # typecheck + build + all fixture scripts (same as CI)
```

The individual commands remain available when narrowing down a failure:

```bash
npm run build
npm run check                                             # astro check / TypeScript
npm run verify:fixtures                                   # all fixture scripts
node --experimental-strip-types scripts/verify-habits.ts    # streak, heatmap, local-date fixtures
node --experimental-strip-types scripts/verify-store.ts     # habit + mood store fixtures
node --experimental-strip-types scripts/verify-contrast.ts  # WCAG contrast on the design tokens
node --experimental-strip-types scripts/verify-data-transfer.ts # JSON backup fixtures
node --experimental-strip-types scripts/verify-new-post.ts  # post scaffold fixtures
node --experimental-strip-types scripts/verify-markdown.ts  # client markdown renderer fixtures
node --experimental-strip-types scripts/verify-markdown-editor.ts # editor toolbar text fixtures
node --experimental-strip-types scripts/verify-build.ts     # built pages and internal links
```

CI runs `npm run verify` on every push and pull request.
The contrast script parses `src/styles/global.css` directly: it reads the `:root` and `.dark`
token blocks, then derives a compliant cell edge for every palette, mood, and swept hex fill
in both themes. Edit a token or add a colour and it tells you which pair broke.

## Contributing and agents

See `AGENTS.md` for the repository map, invariants, and the workflow agents
follow: orient, implement with fixtures where relevant, run `npm run verify`,
smoke-test UI changes, and hand off without committing unless asked.
`.github/pull_request_template.md` turns the same checklist into a PR description.

## Layout

| Path | Role |
|---|---|
| `src/lib/habits.ts` | Pure domain: local-calendar date keys, streaks, 52-week heatmap columns. Imports nothing from Astro or Supabase, so it runs under plain Node. |
| `src/lib/moods.ts` | The five mood levels and their labels/colours; pure, Node-runnable. |
| `src/lib/habit-store.ts` | One `HabitStore` interface; local and Supabase adapters behind `getHabitStore()`. |
| `src/lib/mood-store.ts` | One `MoodStore` interface; local and Supabase adapters behind `getMoodStore()`. Signed out means no query at all. |
| `src/lib/heatmap.ts` | Browser-only DOM builder shared by `/habits` and `/mood`. |
| `src/lib/palette.ts` | The six habit colours offered in the form. |
| `src/lib/auth.ts` | Magic-link sign-in, sign-out, session subscription. Inert when env is unset. |
| `src/lib/data-transfer.ts` | JSON backup/restore of the three localStorage keys. Node-testable via injected storage. |
| `src/lib/markdown.ts` | Escape-first markdown subset renderer shared by the blog, the 404 post shim, and the editor preview. |
| `src/lib/markdown-editor.ts` | Pure text operations for the editor toolbar: wrap selection, line prefixes, dividers. |
| `src/components/` | `HabitList`, `HabitForm`, `AuthBar`, `DataTools`, `Header`, `Footer` — rendering and event wiring only. |
| `src/styles/global.css` | Design tokens for both themes, flat component classes, hero/section layout, heatmap grid. The one place colour lives. |
| `supabase/schema.sql` | Tables, RLS, owner-email policy for habits, completions, moods, and posts. Not applied by any build. |
| `docs/supabase-setup.md` | Manual Supabase setup, verification, and rollback. |

## Deploy

`.github/workflows/deploy.yml` targets GitHub Pages. `site` in `astro.config.mjs` is `https://redivonaut.github.io` for this `redivonaut.github.io` user site, with no `base`. Enable Pages with Source: *GitHub Actions*. Do not set the Supabase env vars in the build until the schema is applied — an unconfigured site falls back to local mode cleanly; a configured site with no tables does not.
