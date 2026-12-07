# Agent workflow

This file is the operating guide for coding agents in this repository. `README.md`
describes the site for humans; this file describes how changes get made here.
`progress.txt` is a historical session log, not current requirements — treat
`README.md` and this file as the source of truth.

## 1. Orientation

- Read `README.md` and the files in the layer you are about to change before editing.
- Stack: Astro 7, static output, Tailwind 4, no server routes. Node `>=22.23.4`
  (`package.json`); CI uses Node 24.
- The blog has two source modes. Unconfigured (local dev, CI): markdown in
  `src/content/blog` rendered at build time. Configured: the Supabase `posts`
  table, read client-side, so publishing needs no rebuild.

| Concern | Where it lives |
|---|---|
| Pages and routes | `src/pages/` (`/`, `/blog`, `/blog/[slug]`, `/admin`, `404`) |
| Pure helpers | `src/lib/blog.ts`, `src/lib/contrast.ts`, `src/lib/markdown-editor.ts` |
| Runtime clients | `src/lib/auth.ts`, `src/lib/supabase.ts`, `src/lib/markdown.ts` |
| Presentation | `src/components/`, `src/layouts/`, `src/styles/global.css` |
| Content | `src/content/blog/*.md`, typed by `src/content.config.ts`; scaffold drafts with `npm run new-post` |
| Account + runtime blog | `src/pages/admin.astro` (account dashboard), `src/pages/404.astro` (runtime post shim), `posts` table + policies in `supabase/schema.sql` |
| Tests | `scripts/verify-*.ts` (plain Node, no test framework) |
| Automation | `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `.github/pull_request_template.md` |
| Supabase runbook | `docs/supabase-setup.md` |

## 2. Invariants — do not break these

- **Keep the pure layer pure.** `blog.ts`, `contrast.ts`, and `markdown-editor.ts`
  import nothing from Astro, Supabase, or the DOM, so they run under
  `node --experimental-strip-types`. Put new pure logic there, not in a page
  `<script>`, and add fixtures in the matching `scripts/verify-*.ts`.
- **Use local calendar days.** Build day keys with `toLocalDateKey` from
  `src/lib/blog.ts`. Never derive a day from `toISOString().split(...)`: UTC
  shifts late-evening dates to the next day. Publication dates render in UTC on
  purpose (frontmatter is parsed as UTC midnight), so use `formatPostDate`.
- **Render untrusted text safely.** Use `textContent` for database strings and
  author-supplied titles/descriptions; no `innerHTML` interpolation.
  `src/lib/markdown.ts` is the only client-side body renderer and must stay
  escape-first.
- **The blog's source switches with configuration.** Unconfigured: markdown in
  `src/content/blog`, rendered at build time. Configured: the `posts` table, read
  client-side (index list plus the 404 shim for database-only slugs). Keep both
  paths working, and keep the post layout, reading time, tags, and metadata
  consistent between the static page and the shim.
- **Preserve the theme contract.** The theme choice persists in `localStorage`
  under `theme`; the preflash script in `Layout.astro` and the header toggle must
  agree.
- **Keep colour in one place.** Design tokens live in `src/styles/global.css` for
  both themes. After any colour change, run or extend `scripts/verify-contrast.ts`
  so both themes are checked.
- **Supabase is dormant.** RLS in `supabase/schema.sql` is the real boundary; UI
  hiding is defense in depth. Never commit keys, and never set
  `PUBLIC_SUPABASE_*` in a build until the schema has been applied — an
  unconfigured site falls back cleanly, a configured site with no table does not.
- **The habit and mood trackers are gone.** Do not reintroduce `/habits`, `/mood`,
  their stores, the heatmap renderer, or their tables/policies unless the user
  explicitly asks for them.
- **Stay scoped.** Prefer the smallest coherent change, no unrelated churn.
  Deferred work stays deferred unless the user asks for it.

## 3. Workflow

1. **Understand** — identify which layer the request belongs to and read only
   the relevant files. For multi-file changes, say which files you will touch.
2. **Implement** — make the smallest change that satisfies the request,
   following the invariants above. For new pure logic, add fixtures in the
   matching `scripts/verify-*.ts` in the same change.
3. **Verify** — run `npm run verify` before reporting any code change as done.
   It runs typecheck, build, and all fixtures (including a post-build check that
   required pages exist, retired routes are gone, and internal links resolve) —
   exactly what CI runs. Do not call work complete with a failing check.
4. **Smoke test UI changes** — start the detached dev server
   (`astro dev --background`), check the affected pages (`/`, `/blog`, a post
   page, `/admin`), then stop it with `astro dev stop`.
5. **Document** — update `README.md` when behaviour, commands, or layout
   change; keep this file current when conventions or workflow change.
6. **Hand off** — summarise what changed, the verification evidence, and any
   open risks. Fill out `.github/pull_request_template.md` when opening a PR.
   Do not commit or push unless the user asks.

## 4. Commands

```bash
npm ci                      # install from the lockfile
npm run dev                 # foreground dev server, http://localhost:4321
astro dev --background      # detached dev server (preferred for agents)
astro dev status            # status / logs / stop manage that server
npm run verify              # typecheck + build + all fixtures (same as CI)
npm run verify:fixtures     # all fixtures (run after a build)
npm run check               # astro check / TypeScript only
npm run build               # static build only
npm run new-post -- "Title" ["description"]  # scaffold a draft post in src/content/blog
```

Individual fixtures (useful when narrowing a failure):

```bash
node --experimental-strip-types scripts/verify-blog.ts          # reading time, date keys, formatting
node --experimental-strip-types scripts/verify-contrast.ts      # WCAG contrast of tokens
node --experimental-strip-types scripts/verify-new-post.ts      # post scaffold fixtures
node --experimental-strip-types scripts/verify-markdown.ts      # client markdown renderer fixtures
node --experimental-strip-types scripts/verify-markdown-editor.ts # editor toolbar text fixtures
node --experimental-strip-types scripts/verify-build.ts         # built pages, retired routes, internal links
```

`ci.yml` runs `npm run verify` on pushes and pull requests. `deploy.yml`
publishes `master` to GitHub Pages with the Supabase secrets, so keep `master`
green and never land a change that needs manual schema work without noting it.

## 5. Deferred by design

Do not take these on unless explicitly asked:

- Applying `supabase/schema.sql` to a real project and setting the env vars —
  follow `docs/supabase-setup.md` only when explicitly asked.
- Dropping the retired habit/mood tables from an existing Supabase project; the
  cleanup statements in `schema.sql` stay commented by default.
- Changing `site`/`base` in `astro.config.mjs` for a project Pages deploy.

## 6. Reference

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
