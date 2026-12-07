-- ===========================================================================
-- Blog schema + row level security
--
-- APPLIED MANUALLY. Paste this file into the Supabase SQL editor for your
-- project (Dashboard -> SQL Editor -> New query). Nothing in this repository
-- runs it: there is no migration runner, no CI step, and no script that
-- connects to a database. Review it before applying.
--
-- Published posts are public: the blog is a public page, so anon may SELECT
-- rows where draft is false. Drafts stay owner-only and every write is
-- owner-only. Reads and writes for the owner are limited to the address in the
-- policies below. Magic-link sign-in otherwise lets ANY email create an
-- authenticated session, the anon key ships in the public site JavaScript, and
-- the owner policies are what keep other accounts out.
--
-- Also disable "Allow new users to sign up" in Authentication -> Providers if
-- you want sign-in restricted to accounts you created.
-- ===========================================================================
--
create extension if not exists pgcrypto;
--
-- ----------------------------------------------------------------------------
-- Cleanup from the retired habit/mood trackers
-- ----------------------------------------------------------------------------
--
-- The site no longer reads or writes these tables. They are left in place so
-- re-running this file never destroys data; uncomment the drops when you are
-- ready to delete the old tracker history.
--
-- drop table if exists public.completions;
-- drop table if exists public.moods;
-- drop table if exists public.habits;
--
-- Even while the tables stay in place, an earlier revision of this file granted
-- anon SELECT and installed public-read policies on them. Grants and policies
-- are additive, so revoke/drop them explicitly or the anon key can still read
-- retired tracker history. The guard makes this a no-op once the tables are
-- dropped.
do $$
begin
  if to_regclass('public.habits') is not null then
    revoke all on public.habits from anon;
    drop policy if exists "habits are publicly readable" on public.habits;
    alter table public.habits enable row level security;
  end if;
  if to_regclass('public.completions') is not null then
    revoke all on public.completions from anon;
    drop policy if exists "completions are publicly readable" on public.completions;
    alter table public.completions enable row level security;
  end if;
  if to_regclass('public.moods') is not null then
    revoke all on public.moods from anon;
    drop policy if exists "moods are publicly readable" on public.moods;
    alter table public.moods enable row level security;
  end if;
end $$;
--
-- ----------------------------------------------------------------------------
-- Blog posts (admin-authored; read live by the blog after publish)
-- ----------------------------------------------------------------------------
--
create table if not exists public.posts (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title        text not null check (char_length(btrim(title)) between 1 and 200),
  description  text not null check (char_length(btrim(description)) between 1 and 300),
  body         text not null default '',
  pub_date     date not null,
  updated_date date,
  tags         text[] not null default '{}',
  draft        boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
--
-- ----------------------------------------------------------------------------
-- Grants
--
-- Policies filter rows; they do not grant table access. Without these, anon and
-- authenticated get PGRST205 ("Could not find the table in the schema cache")
-- even though the table exists, because PostgREST hides objects the role cannot
-- reach. RLS is still the row-level boundary; these only open the door.
-- ----------------------------------------------------------------------------
--
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.posts to authenticated;
revoke all on public.posts from anon;
grant select on public.posts to anon;
--
-- ----------------------------------------------------------------------------
-- Row level security
-- ----------------------------------------------------------------------------
--
alter table public.posts enable row level security;
--
-- `drop policy if exists` makes re-running this file safe: create policy has no
-- `if not exists` form.
--
drop policy if exists "published posts are publicly readable" on public.posts;
drop policy if exists "owner reads and writes posts" on public.posts;
--
create policy "published posts are publicly readable"
  on public.posts for select
  to anon, authenticated
  using (not draft);
--
create policy "owner reads and writes posts"
  on public.posts for all
  to authenticated
  using ((auth.jwt() ->> 'email') = 'redivonaut@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'redivonaut@gmail.com');
