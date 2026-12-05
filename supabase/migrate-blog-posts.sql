-- ===========================================================================
-- One-time migration: the three original blog posts into the posts table
--
-- APPLIED MANUALLY, like schema.sql: paste into the Supabase SQL editor and
-- run. Needed only once, and only for projects whose live blog should show the
-- posts that started life as markdown in src/content/blog/. Safe to re-run:
-- existing slugs are skipped.
--
-- Bodies are dollar-quoted ($$...$$) so backticks and quotes inside them need
-- no escaping. Do not use $$ inside a body when editing this file.
-- ===========================================================================
--
insert into public.posts (slug, title, description, body, pub_date, updated_date, tags, draft)
values
  (
    'contrast-as-a-test',
    'Colour contrast as a test',
    'Design tokens in CSS can be checked like any other logic — here is how both themes stay readable.',
    $$The palette on this site lives in `src/styles/global.css` as CSS variables, with a
`:root` block and a `.dark` block. That is a good home for colours, but it also means
a token change can quietly break legibility in one theme while the other still looks
fine.

The fix is to treat contrast as a fixture. `scripts/verify-contrast.ts` reads the
CSS file directly, extracts the token values from both blocks, and checks that text
colours reach 4.5:1 against each surface. Heatmap cells are harder: a habit colour is
mixed with the empty-cell fill, and the derived edge must reach 3:1. The script
computes that edge with the same colour math the browser uses and checks every
palette colour, every mood level, and a sweep of arbitrary hex fills.

Because both sides share `contrast.ts`, the test cannot drift from what the browser
renders. Add a colour to `palette.ts` or `moods.ts` and the next `npm run verify`
fails until the derived edge is compliant in light and dark mode.

Two details make this work in practice. First, the fixture parses CSS text rather
than importing it, so it runs in Node with no bundler. Second, the derived edge is
computed, not guessed: the browser does not need a hand-picked border colour for
every possible fill.

Design tokens are still just data. Once they are data, the same habits we apply to
domain logic — one source of truth, plain functions, fixtures in CI — apply to them
too.$$,
    '2026-11-24',
    null,
    array['design', 'testing'],
    false
  ),
  (
    'local-dates',
    'Streak math and the UTC trap',
    'A day is a local calendar date, not a timestamp. Here is how that shows up in streak calculations.',
    $$The first rule of the heatmap is that a "day" is a local calendar date. The obvious
way to get one is `new Date().toISOString().slice(0, 10)`, and that is wrong: at 11pm
in a positive UTC offset, you get tomorrow's date. A habit marked late at night
lands on the wrong square.

So the domain layer uses one formatter everywhere:

```ts
function toLocalDateKey(date = new Date()): string {
  const pad2 = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}
```

Everything else is derived from that key: `parseDateKey` builds a local midnight
`Date`, `addDays` shifts it, and `monthKeys` fills a month. Streak math then becomes
set membership over strings. The current streak walks backwards from today, or from
yesterday if today is not marked yet; the longest streak sorts the keys and counts
adjacent runs.

Fixtures pin the cases that are easy to get wrong: a streak crossing a month
boundary, a late-evening timestamp, February in a leap year, and a grid that ends
on today with no future days. Because the domain module has no Astro or DOM imports,
those fixtures run in plain Node with type stripping.

The takeaway is small but general: if the user thinks in days, store days. Timestamps
are for `created_at`, not for deciding which square to colour.$$,
    '2026-11-08',
    null,
    array['javascript', 'dates'],
    false
  ),
  (
    'offline-first-tracking',
    'Tracking habits without a backend',
    'Why the habit and mood trackers start in localStorage, and what that changes about the design.',
    $$The trackers on this site work with no account and no network. That is not a fallback
mode — it is the default. The data lives in `localStorage` under three keys, and the
same store interface can be swapped for a Supabase-backed one later.

That constraint shapes the code in a useful way. The domain logic has no idea where
data is stored: `habits.ts` and `moods.ts` are pure functions that run under plain
Node, and the stores expose one interface with capability flags. The UI asks
`canWrite` before offering a control instead of guessing from the environment.

It also changes what "done" means. A clear streak cannot be recovered from a server,
so there is an export/import control on both tracker pages. A JSON file is a boring
backup format, but it is readable, small, and works forever.

The nice side effect is that the site is honest about its data. Signed out, the
Supabase adapter issues no query at all: there is no half-visible state where a
request fails quietly in the background. Either the browser owns the data, or an
authenticated owner does.

If you are building something similar, start with the local adapter and keep the
storage layer behind a small interface. Adding a backend later is then a factory
change, not a rewrite.$$,
    '2026-10-18',
    null,
    array['local-first', 'habits'],
    false
  )
on conflict (slug) do nothing;