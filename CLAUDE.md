# Potluck

Mobile-first SPA platform for potlucks: hosts sign up and create events;
guests join via `/p/<slug>` share links with no login; live coverage stats.
Vite + React 19 + Tailwind v4 + shadcn/ui subset, TanStack Query. Backend is
Supabase Postgres only — SECURITY DEFINER RPC functions are the whole API
(auth is custom Postgres too — NOT GoTrue). The only server code is the
link-preview functions (`previews/`, `api/`). See README.md for architecture.

## Commands

- `pnpm dev` / `pnpm build` / `pnpm typecheck`
- `pnpm e2e` — Playwright suite against a local Postgres + PostgREST-protocol
  shim (`e2e/rest-shim.mjs`). Requires local Postgres running
  (`sudo service postgresql start`); `e2e/setup-local.sh` provisions the
  `potluck_e2e` database from the real migrations on every run.

## Rules

- The API contract lives in `supabase/migrations/` (current:
  `0002_platform.sql`, with `potluck_my_events` replaced in
  `0004_coverage_by_kind.sql` and `potluck_create_event` /
  `potluck_update_event` in `0005_event_time.sql` and `potluck_delete_event`
  in `0006_deleted_events.sql`), namespaced so the same SQL works dedicated or
  colocated in a shared Supabase project. When changing it, keep: tables in
  the private `potluck`/`potluck_private` schemas, RLS-enabled, no policies;
  functions `potluck_`-prefixed in `public` with `security definer`,
  `set search_path = ''`, fully-qualified names; grants scoped per function —
  NEVER `revoke ... on all ... in schema public` (it would break the host
  project when colocated); raw ids/hashes (`owner_id`, `host_user_id`,
  `password_hash`, `token_hash`, other users' emails) never serialized to
  clients.
- Schema changes = a new numbered migration file, applied to the Supabase
  project; also re-run `pnpm e2e` (the local rig always applies all
  migrations in order).
- Auth: bcrypt via pgcrypto (`extensions.crypt`), session tokens hashed with
  sha256 in `potluck_private.sessions`. Do not introduce GoTrue/supabase-js —
  custom Postgres auth is deliberate (e2e-testable, shared-project-safe).
- Frontend errors: Postgres `raise exception 'snake_case_code'` maps to
  friendly copy in `ERROR_MESSAGES` (`src/lib/api.ts`). Add new codes there.
- Routing is the hand-rolled `src/lib/router.tsx` (history API, 5 routes).
  Don't add react-router. New routes need `parseRoute` + the switch in
  `App.tsx`; the `vercel.json` SPA rewrite already covers them.
- No emojis in the UI; lucide-react icons only. Light/dark theme toggle in the
  header (storage key `potluck-theme`, pre-paint script in `index.html`).
- Mobile-first: most users are on phones. App views stay inside `max-w-2xl`;
  the landing page may use wider marketing sections (`max-w-6xl`). Test at
  ~390 px width.
- The look is a two-ink printed cookbook, and the inks mean something. Blue is
  the working ink (text, buttons, anything settled); tomato always means "still
  needed" (unclaimed, servings short, destructive). No other hues in the UI. In
  the dark theme the paper turns blue and the working ink pale, so never write
  copy that calls a settled thing "blue". Tokens are in `src/index.css`;
  canvas code reads the same colours from `src/print/inks.ts`, so change both.
- Pictures are printed by `src/print/` (separate into two plates, then screen
  into dots). Dishes are drawn in code (`dishes.ts`); add a dish there plus its
  names in `NAMED_DISHES`. Event covers are chosen from the name in
  `covers.ts`: a bundled photo, or drawn dishes when there is no honest photo.
- Photos in `src/assets/photos/` are real photographs. Never add AI-generated
  images. Every photo needs a row in `CREDITS.md` there with its licence.
- Link previews (`previews/`): the only place for server code, and guests must
  never depend on it. `vercel.json` sends browsers the static page and only link
  readers to `api/page.js`; keep it that way (tested in `e2e/previews.spec.ts`).
  A card's first and last frames are the finished picture, its words never move,
  and it never shows the address, description or anyone's name. Words stay 130 px
  in from the sides, because some apps trim them. Raise `EDITION`
  in `previews/event.ts` when the card's design changes. Keep the PNG under
  300 kB and the GIF under 1 MB. `@napi-rs/canvas`, `gifenc` and
  `h264-mp4-encoder` are for this folder only, never for `src/`. Code in
  `src/print/` that both use has to run without a browser.
- Motion: one big moment, on the landing page only (`src/pages/landing/`).
  `gsap` and `lenis` may be imported only from `landing/scene.ts`, which loads
  on demand; guests on `/p/<slug>` must never download it (tested). Everything
  there needs a still version for `prefers-reduced-motion`. App screens get
  small, quick transitions and nothing more.
- The hero's biggest circle holds "the special" (`landing/specials.ts`) and the
  one next to it "the side", never the same dish. Each changes every five seconds,
  by turns, and on every visit. The still version has only the special, and it
  only changes between visits. Never the potato salad, which the headline asks
  about and the scroll answers. Every dish is screened on the same dot grid
  (`plateUp` in `press.ts`) so one can turn into the next. The two circles are
  the first two in `WIDE_BLOBS` and `TALL_BLOBS`; keep the side's plate clear of
  the special's circle when moving them.
- The occasions accordion (`landing/occasions.tsx`) plays without hovering, on
  purpose: pictures take turns when side by side, and open with the scroll when
  stacked. No pause buttons on the landing page: the owner asked for them to go.
  Reduced motion is the way to stop things there, so keep that working.
- Coverage is one guest's plate, not a pile of servings: a dish counts at most
  one serving per guest, so spare servings of one dish never hide a shortage of
  another, and dishes are weighted by kind (mains most, drinks least). The rule
  and `WEIGHTS` live only in `src/lib/coverage.ts`; `potluck_my_events` just
  counts per kind (`plates`), so never put weights in SQL.
- The event cover (`event-cover.tsx`) is one big "Add to calendar" button: the
  date is a real button stretched over the card, so anything else tappable on it
  needs `relative z-10`. Links are built in `src/lib/calendar.ts`, per device
  from `src/lib/device.ts`. On iPhones the calendar file must stay a plain link
  typed `text/calendar`, without `download`.
- An event's `time` is the time where the potluck is: no time zone, never
  converted, never without a date. Format it with `formatEventDate`.
- Editing an event never changes its slug; only `potluck_rotate_slug` does. The
  edit form fills itself in when it opens and ignores later polls, so live
  updates cannot wipe what the host is typing.
- Deleting a potluck moves it, dishes included, to `potluck.deleted_events` for
  two weeks, so no other function has to check for deleted ones. Rows there are
  JSON: a new `not null` column on events or dishes must be filled in there too,
  or restoring fails.
- Host controls show only when the database says `isHost`. Signing in or out
  drops every remembered event, so they cannot flash up for anyone else.
- Live updates are polling by design (1.5 s on the event page, 5 s on the
  dashboard) — don't introduce websockets or Supabase Realtime without being
  asked.
- Keep dependencies lean: no supabase-js (the ~50-line `src/lib/rpc.ts` is
  the client; note the `potluck_` RPC prefix default), only the shadcn
  components actually used.
- One keyless third-party API is called from the browser: Photon
  (`src/lib/geocode.ts`, address suggestions). Rules: no API keys ever; it
  fails silently to a plain text field, bound by an AbortSignal timeout.
  Lookups run only while the host is actively typing (never on a prefilled
  value). E2E stubs it via `page.route` — keep new tests hermetic.
