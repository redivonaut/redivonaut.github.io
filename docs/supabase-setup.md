# Supabase setup (one-time, manual)

The site is static by default. Supabase is only used when **both**
`PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY` are present at build time;
otherwise the blog is built from the markdown files in `src/content/blog` and no
network request is made.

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
the `posts` table, grants access to `authenticated`, and installs the policies:
published rows (`draft = false`) are publicly readable because the blog is a
public page; drafts and every write stay owner-only. Nothing in CI or the build
applies this file.

Re-running this file is safe: the table uses `if not exists`, and every policy
is dropped before it is created (`create policy` has no `if not exists` form).
To change the owner address later, update the email everywhere in the file and
run it again — the drops replace the old policies automatically.

The file also carries commented-out `drop table` lines for the habit and mood
tables from the retired trackers. They are commented so re-applying the schema
never destroys old history; uncomment them once you no longer need that data.
While the tables remain, the schema revokes anon access and drops the old
public-read policies on them, so retired tracker history cannot be read with the
public anon key.

## 4. Configure the site

For production, add both values as repository secrets in **Settings → Secrets and
variables → Actions**, then let `deploy.yml` rebuild the site:

- `PUBLIC_SUPABASE_URL`
- `PUBLIC_SUPABASE_ANON_KEY`

For local development, copy `.env.example` to `.env` and fill in the same two keys.
The anon key is meant to ship in client-side JavaScript; it is not a secret in the
usual sense. The RLS policies, not the key, are the boundary.

## 5. Blog: account dashboard and live publishing

With the schema applied and the secrets set, the header shows a **Sign in** link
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

## 6. Verify

1. With no session, `/admin` should show the sign-in card and no queries should
   appear in the Supabase logs.
2. Sign in with the magic link. Save a published test post in `/admin`.
3. Check that `posts` contains the row and that a different signed-in account
   cannot read the draft or write to the table.
4. Confirm the post appears on `/blog` without any deploy, then delete the row.

Common symptoms:

- `PGRST205` ("could not find the table in the schema cache"): the table exists
  but the grants in step 3 were not applied.
- Empty dashboard after signing in: the policy email does not match the session
  email.

## Rollback

Remove both secrets and redeploy (or delete the two lines from `.env`). The site
returns to the markdown blog. Rows written to Supabase are **not** copied back
into `src/content/blog`, so export anything you want to keep before rolling back.
