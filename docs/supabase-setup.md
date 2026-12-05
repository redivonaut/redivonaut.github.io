# Supabase setup (one-time, manual)

The site is local-first by default. Supabase is only used when **both**
`PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY` are present at build time;
otherwise the stores stay in localStorage and no network request is made.

Do the steps below in order. The important part is step 4: the tables are protected
by row level security, so setting the env vars before the schema exists gives you a
site that looks configured but cannot read or write anything.

## 1. Project and auth

1. Create a Supabase project (or use an existing one you control).
2. In **Authentication → Providers → Email**, enable email and magic-link sign-in.
3. Disable **Allow new users to sign up**. Otherwise any email can create a session;
   RLS is what keeps those sessions out, but there is no reason to allow them.
4. In **Authentication → URL Configuration**, add the deployed origin
   (`https://redivonaut.github.io`) and `http://localhost:4321` as allowed redirect
   URLs. Set the site URL to the deployed origin.

## 2. Set the owner address

`supabase/schema.sql` hardcodes one email in the owner RLS policies. Change every
occurrence (and the `OWNER_EMAIL` constant in `src/pages/admin.astro`) to the address
you will actually sign in with. If that address does not match the email claim in the
session, every query is refused and the site will look empty rather than broken.

## 3. Apply the schema

Paste `supabase/schema.sql` into **SQL Editor → New query** and run it. It creates
`habits`, `completions`, `moods`, and `posts`, grants access to `authenticated`,
revokes anonymous access, and installs owner-only policies for all operations
including SELECT. The one exception is `posts`: published rows (`draft = false`)
are publicly readable, because the blog is a public page; drafts stay owner-only.
Nothing in CI or the build applies this file.

Re-running this file is always safe: tables, columns, and indexes use
`if not exists`, and every policy is dropped before it is created (`create policy`
has no `if not exists` form). That includes projects carrying an older version of
the file. To change the owner address later, update the email everywhere in the
file and run it again — the drops replace the old policies automatically.

## 4. Configure the site

For production, add both values as repository secrets in **Settings → Secrets and
variables → Actions**, then let `deploy.yml` rebuild the site:

- `PUBLIC_SUPABASE_URL`
- `PUBLIC_SUPABASE_ANON_KEY`

For local development, copy `.env.example` to `.env` and fill in the same two keys.
The anon key is meant to ship in client-side JavaScript; it is not a secret in the
usual sense. The RLS policies, not the key, are the boundary.

## 5. Blog: account dashboard and live publishing

With the schema applied and the secrets set, the header shows a **Sign in** button
(that becomes **Account** once signed in) opening `/admin`: the owner dashboard
with the magic-link sign-in card and the post editor (owner address only; RLS
refuses anyone else).

The `posts` table is the blog's source in configured mode, and the blog reads it
**live in the browser**: saving a published post puts it on `/blog` immediately —
no deploy, no GitHub Actions. Post URLs for database-only slugs are rendered by
the 404 page's client shim (GitHub Pages serves `404.html` for unknown paths),
which fetches the post by slug.

- **Drafts** are invisible to anon reads. Preview them in the editor; uncheck
  Draft and save to publish.
- **The markdown files are ignored in configured builds.** They remain the source
  of truth for local dev and CI, so keep them in the repo, or delete them once
  you no longer need local mode.
- **Deleting a row removes the post** from configured-mode blog and index; its
  URL falls back to a plain 404.

### One-time migration of the original three posts

The first posts were written as markdown. Run `supabase/migrate-blog-posts.sql`
in the SQL editor once to bring them into `posts`; it is safe to re-run and
skips slugs that already exist.

## 6. Verify

1. With no session, `/habits` and `/mood` should show the sign-in prompt and no
   queries should appear in the Supabase logs.
2. Sign in with the magic link. Create a habit, toggle a day, and set a mood.
3. Check that the four tables contain the rows and that a different signed-in
   account sees none of them.
4. Sign in from the header button, save a published test post in `/admin`, and
   confirm it appears on `/blog` without any deploy; then delete the row.

Common symptoms:

- `PGRST205` ("could not find the table in the schema cache"): the tables exist but
  the grants in step 3 were not applied.
- Empty lists after signing in: the policy email does not match the session email.
- `Sign in to change habits.`: there is no active session, which is expected when
  signed out.

## Rollback

Remove both secrets and redeploy (or delete the two lines from `.env`). The site
returns to local mode. Note that rows written to Supabase are **not** copied back
into the browser; the export/import controls only cover localStorage data.
