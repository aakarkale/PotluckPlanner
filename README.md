# Potluck

A mobile-first web platform for potlucks. **Hosts** sign up, create potlucks,
and share one link per event; **guests** open that link and add or claim
dishes with no account, no app, no login wall. Coverage (how much
of the menu each guest can have) updates live on every phone.

Stack: **Vite + React SPA on Vercel, Supabase Postgres as the entire
backend** — including authentication.

## Architecture

```
Browser (static SPA on Vercel, client-side router)
   │  POST /rest/v1/rpc/potluck_<fn>   (publishable anon key)
   ▼
Supabase PostgREST
   ▼
Postgres — SECURITY DEFINER functions are the API
           (tables are RLS deny-all in private schemas;
            only the potluck_* RPC surface is callable)
```

There is no application server for the app itself. Every operation — sign up/in/out, create and
manage events, add/claim/edit/delete dishes — is a Postgres function defined
in `supabase/migrations/` (the current contract is `0002_platform.sql`,
with `potluck_my_events` replaced by `0004_coverage_by_kind.sql` and
`potluck_create_event` / `potluck_update_event` by `0005_event_time.sql`;
`0006_deleted_events.sql` replaces `potluck_delete_event` and adds
`potluck_deleted_events` / `potluck_restore_event`).

### Auth model (deliberate, documented)

Host accounts are implemented **entirely in Postgres**, not GoTrue/Supabase
Auth: bcrypt password hashes (pgcrypto) in `potluck_private.users`, and
256-bit session tokens stored only as sha256 digests in
`potluck_private.sessions` (30-day expiry; sign-in burns equal bcrypt time
for unknown emails so timing doesn't leak account existence). Why:

- The whole API stays e2e-testable against the local Postgres rig (`e2e/`).
- When colocated in a shared Supabase project, potluck signups stay out of
  the host project's `auth.users` (whose triggers must not fire for us).
- No server code and no supabase-js, same as everything else here.

Accepted limitations for this app's stakes, on purpose: no email
verification, no password-reset email (there is no mail service), and no
per-IP rate limiting (bcrypt cost + generic `invalid_credentials` are the
brake). The session token lives in localStorage — standard SPA tradeoff.

### Guest model

The share link IS the capability: `/p/<slug>` where the slug is a random
12-char code (~59 bits, no-lookalike alphabet). Hosts can rotate it at any
time, which revokes the old link instantly. Per-device dish ownership works
like v1: the browser generates a `potluck-owner-id` UUID (localStorage); the
database computes a `mine` boolean per request and never returns raw owner
ids. Convenience-grade, not adversary-safe — by design.

### Authorization

- Event admin (edit details, guest count, delete, restore, rotate link) requires the
  host's session token; checked in-database against `host_user_id`.
- A dish can be edited/deleted by the device that created it **or** the
  event's host (admin override). Anyone with the link can claim an
  unclaimed dish (race-safe: first write wins).
- Abuse fuses: 25 events per account, 200 dishes per event.

### Deleting

Deleting a potluck moves it and its dishes to `potluck.deleted_events` for two
weeks. Everything else reads `potluck.events`, so the link and the dishes are out
of reach at once, for guests and by id. Only its host can list or restore it, on
their dashboard, and restoring brings back the same link, dishes and per-device
dish ownership.

There is no scheduled job: after two weeks a potluck can no longer be listed or
restored, and its row is removed the next time any host opens a dashboard.

### Coverage

Measured from one guest's seat: how much of the menu can land on their plate. A
plate takes one serving of each dish, so for 12 guests a dish that serves 5
counts 5, and a dish that serves 40 counts 12. Spare pancakes do not make up for
missing hot chocolate.

Running out of a main hurts more than running out of a drink, so each dish is
weighted by kind: main 4, appetizer and side 3, dessert 2, drink and other 1.
Coverage is the weighted servings that reach a plate over the weighted servings
it would take for everyone to have everything, so it never passes 100%.

The rule and the weights are in `src/lib/coverage.ts` and nowhere else. For the
dashboard the database only counts dishes and servings per kind (`plates`), so
changing a weight needs no migration.

### Address suggestions (keyless, optional)

The Location field suggests addresses from [Photon](https://photon.komoot.io)
(OpenStreetMap), called straight from the browser with no API key. It receives
what the host types in that field and nothing else. If it is slow, rate-limited
or blocked, the field is simply a plain text field.

- "Dana's backyard, past the gate" works fine, and picked addresses are clamped
  to the 120 chars the database accepts.
- Lookups are debounced per keystroke and only run while the host is typing.
- Swapping providers means reimplementing `searchAddresses` in
  `src/lib/geocode.ts`; nothing else touches it.

### Calendar and directions

Tapping an event's cover offers to add the potluck to a calendar; tapping the
address opens directions. Both are plain links made in the browser
(`src/lib/calendar.ts`), with no API or key, and nothing leaves the page until
someone taps one.

| Device         | Calendar                              | Directions  |
| -------------- | ------------------------------------- | ----------- |
| iPhone, iPad   | Apple Calendar first, then Google     | Apple Maps  |
| Mac            | Apple Calendar first, then Google     | Apple Maps  |
| Android        | Google first, then an `.ics` file     | Google Maps |
| anything else  | Google first, then an `.ics` file     | Google Maps |

- With a start time the entry lasts three hours, since hosts only give a start;
  without one it is an all-day event. The time has no time zone: it is the time
  where the potluck is, on every guest's screen and in every calendar.
- On an iPhone only Safari can pass a file to Apple Calendar, and only as a
  plain link typed `text/calendar`: with a `download` attribute it is saved to
  Files instead. Other iPhone browsers get Google Calendar and a note.

### Link previews

Chat apps read a page's HTML but never run it, so a shared link needs its title
and picture filled in before it is served. Two small Vercel Functions do that,
and nothing else:

| Address                            | Function      | What                              |
| ---------------------------------- | ------------- | --------------------------------- |
| any page, asked for by a chat app  | `api/page.js` | the app shell with the right tags |
| `/card.*`, `/p/<slug>/card.*`      | `api/card.js` | the picture (`png`, `gif`, `mp4`) |

- **People never go through them.** `vercel.json` sends browsers the static
  page as before; only link readers (by name, or because they do not send
  `Sec-Fetch-Dest` as browsers do) reach `api/page.js`. If the database is slow
  or paused, they get Potluck's own card after 2.5 s.
- **The card** is the event's cookbook cover: its name, date and picture. It
  moves: the cover's dots fall away to a set, empty table, then the dishes
  people have added swell in. The first frame is always the finished picture,
  because many apps never play the rest.
- **Three files, because no format moves everywhere.** Messages plays the MP4 by
  itself; Slack and Discord are given the GIF; WhatsApp and the rest show the
  still, which stays far below WhatsApp's 600 kB limit.
- **What a card says** is only the name, date, time and kinds of dish. The address,
  description and people's names are left out, since a preview lands in a group
  chat. Event pages are also marked `noindex`.
- **Freshness.** The picture's address carries a version that changes when the
  card would look different. A chat app still keeps whatever it fetched when the
  link was sent. After a link is rotated its tags go generic at once; a picture
  already fetched can stay in Vercel's cache for up to a day.

The code is in `previews/`, reuses `src/print/`, and is bundled into
`dist-previews/` by `pnpm build`.

## Design

A cookbook printed in two inks. **Blue** is the working ink: text, buttons,
anything settled. **Tomato** always means "still needed": an unclaimed dish,
missing servings, a destructive action. Nothing else gets a colour. The dark
theme is the same book on blue paper.

- **Pictures** go through a tiny press in `src/print/`: artwork is separated
  into a blue plate and a tomato plate, then each is screened into dots at its
  own angle, like real two-colour printing.
- **Dishes** are drawn in code, fifteen of them, seven Indian. A dish card
  picks its drawing from the dish's name, then its category.
- **Event covers** are chosen from the potluck's name: a halftone print of a
  matching photo, or drawn dishes when there is no photo that fits (Diwali gets
  samosas, jalebi and gulab jamun). Everything ships with the app, so a guest's
  phone contacts nobody else.
- **Photos** are real photographs from FoodiesFeed, credited in
  [`src/assets/photos/CREDITS.md`](src/assets/photos/CREDITS.md).
- **The landing page** has one big scroll scene: loose ink gathers into one
  dish, then a full table (WebGL2, driven by GSAP and Lenis). It is a separate
  download that guests never pay for, and there is a still version for people
  who prefer reduced motion or whose browser lacks WebGL2. Before the scroll,
  the biggest circle and the one next to it each hold a dish. Both change every
  five seconds and on every visit, and they never show the same one
  (`src/pages/landing/specials.ts`).
- **Type** is Caprasimo and Figtree, self-hosted under the SIL Open Font
  License (`src/assets/fonts/`).

## Routes

| Route        | Who    | What                                             |
| ------------ | ------ | ------------------------------------------------ |
| `/`          | anyone | landing page                                     |
| `/signin`, `/signup` | hosts | email + password auth                    |
| `/dashboard` | hosts  | all your potlucks with stats, create/manage      |
| `/p/<slug>`  | anyone | the potluck: tracker + overview tabs; host admin |

Routing is a ~70-line history-API router (`src/lib/router.tsx`) — same
philosophy as the 40-line RPC client. `vercel.json` rewrites all paths to the
one page so deep links work. The Vercel build renames `index.html` to `app.html`,
so that `/` goes through those rewrites too instead of being served directly.

## Run & operate

- `pnpm dev` — run locally (needs `.env.local`, see `.env.example`)
- `pnpm build` / `pnpm typecheck` — production build / typecheck
- `pnpm e2e` — full Playwright walkthrough against a local replica of the
  production architecture (local Postgres + a PostgREST-protocol shim running
  the real migrations; see `e2e/`). A persistent host context and a guest
  context walk one potluck through its entire life, plus wire-level
  hardening probes.

### Deploy

1. **Supabase**: create (or reuse) a project and apply the migrations in
   `supabase/migrations/` in order. The whole contract is namespaced
   (`potluck` / `potluck_private` schemas, `potluck_*` functions, per-function
   grants), so it works in a dedicated project **or** colocated inside a
   shared one — see [`supabase/colocation/README.md`](supabase/colocation/README.md).
2. **Vercel**: import the repo; framework preset Vite. Set env vars
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (publishable key — safe
   to expose; tables are sealed and only the RPC surface is executable), or
   commit them in `.env.production` as this repo does.
3. That's it — hosts sign up in the app and mint their own share links.

## Where things live

- Database schema + entire API: `supabase/migrations/0002_platform.sql`, plus
  `0004_coverage_by_kind.sql`
- Link previews: `previews/` (functions in `api/`, routing in `vercel.json`)
- RPC client: `src/lib/rpc.ts` (tiny fetch wrapper — no SDK), `src/lib/api.ts`
- Router: `src/lib/router.tsx`; identity/session: `src/lib/identity.ts`
- Auth hooks: `src/hooks/use-auth.ts`; data hooks: `src/hooks/use-potluck.ts`
- Pages: `src/pages/landing/`, `auth.tsx`, `dashboard.tsx`, `event.tsx`
- Event views: `src/components/tracker-view.tsx`, `overview-view.tsx`
- Address autocomplete: `src/lib/geocode.ts`, `src/components/address-input.tsx`
- Event covers: `src/print/covers.ts`, `src/components/header-backdrop.tsx`
- Printing: `src/print/` (halftone, drawn dishes, ink colours)
- Theme tokens (light + dark): `src/index.css`
