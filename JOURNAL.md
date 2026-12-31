# JOURNAL: MicroMatch

> random notes on decisions, pivots, bugs, and whatever else is worth remembering later.
> newest stuff at the top.

## 2026-12-31: stopped calling our own sample tasks verified #decision

the eight tasks in the feed come from the MicroMatch Demo account, but the page said they were all from verified nonprofits. they say "example task" now, in every language.

it goes by the demo account's id in `src/lib/examples.ts`. flipping `isVerified` off in the database would've hidden them from the feed completely, so that wasn't an option.

## 2026-12-29: found /docs and /docs/api missing from the live site #incident

both pages worked everywhere except production. `.vercelignore` had a bare `docs/` line, which matches a folder called docs at any depth, so vercel was dropping `src/routes/docs` before every build and serving our own 404. rules are tied to the repo root now, and the vercel smoke check fails if the ignore file touches anything the app needs.

## 2026-12-29: moved the bee in here #decision

MicroMatch Bee started as its own repo, mostly so the hackathon work was easy to tell apart from the app. now it's in `micromatch-bee/` with its ten commits replayed, so the dates still show what's new.

it stays its own thing for now: plain pages, no build, nothing shared with the app. lint and format skip it because it carries an unchanged copy of the challenge's runtime. its own notes are in `micromatch-bee/JOURNAL.md`.

## 2026-11-26: prevented double-click badge mints on off-platform claims #decision

off-platform badge confirmation now passes a deterministic row ID (`vault_<claimId>`, or hashed for long IDs) to `awardBadge`, so concurrent confirm clicks hit a `409` at Appwrite instead of minting duplicate badges (`409` closes the claim cleanly). provisioned the prod and `_qa` tables in `micromatch-prod` and updated `verify-staging.ts`.

## 2026-11-04: built the single-player badge vault #decision #milestone

volunteers can log off-platform work now: we email the org contact, who opens a confirmation page and has to click a button (bare GET links do nothing because email scanners prefetch links and would auto-confirm claims!). only the token's SHA-256 is stored, capped at 5 open claims and 5 emails/day per volunteer, 3/day per target address, and self-emails blocked. `/v/<handle>` stays off until opted in.

## 2026-10-29: finished SvelteKit 3 migration and base-path routing #fix #decision

`go()` passes localized runtime URLs through SvelteKit's `resolve()`, sign-in falls back to `/dashboard` when `next` doesn't match a route, and `$engine`/`$styles` moved to package subpath imports after SvelteKit deprecated the old alias config.

## 2026-10-27: cleared existing Appwrite session before Google OAuth #incident

staging Google login threw `user_already_exists` (409) before the callback because a leftover fallback session was linked to another account :/ `signInWithGoogle` deletes only the current Appwrite session before starting OAuth (401 = no session, keep going), leaving other devices untouched.

## 2026-10-25: fixed scissor blades, localized emails, and bidi punctuation #design #decision

crossed the scissor blades on "How a patch is made" so they don't look like two parallel sticks, updated the trailer end card from `trymicromatch.com` to `micromatch.app`, and added Blender cloth patches (`design/blender/email-patches.blend`) to localized Plunk verification emails across all 7 locales (wrapping org names and notes in `dir="auto"` after noticing English notes in Arabic emails pushed periods to the start of the line!).

## 2026-10-19: recorded demos, ran full WCAG 2.2 AA audit, and added 7 languages #decision #milestone

cut the README GIFs, social cut, and HyperFrames trailer from one Playwright fake-clock capture (`e2e/capture/footage.mjs`, skipping 0.7s fade-out blank frames, with Kevin MacLeod CC BY 4.0 music and synthesized SFX).

ran a full axe + keyboard/reflow/contrast audit across all 7 locales (lowering target from AAA to WCAG 2.2 AA since chasing 7:1 killed our coral palette earlier). biggest fix: made the quilt behind open panels `inert` so keyboard focus couldn't wander onto dimmed 2:1 blocks behind it, and stopped ambient quilt sway 5 seconds after last input for WCAG 2.2.2.

wired all 671 Paraglide keys across 7 languages (keeping English legal pages marked `lang="en"`), fixed German compound wrapping, and checked every locale down to 320px. also added an Amish-quilt dark theme (`light-dark()` tokens), pieced an inline two-tone M mark, and pruned 48 redundant unit tests so the suite passes in shuffled order.

## 2026-10-18: split server Vitest config from SvelteKit Vite plugin #fix

Vitest 5.0.1 blew up on startup when loading the SvelteKit plugin because Rolldown choked on `node:module`. gave server tests their own `vitest.config.ts` with source aliases while keeping `vite.config.ts` for production builds.

## 2026-10-17: isolated Preview QA tables inside micromatch-prod #decision

created `_qa` copies of the 5 Appwrite tables and `_qa` teams inside `micromatch-prod` for Vercel's `staging` Preview branch (auth and `avatars` stay shared). also added an `evergreen` Boolean column to `tasks` so curated demo rows stop aging out of the feed after 30 days.

## 2026-10-16: rebuilt the frontend as one community sampler quilt #decision #pivot

ditching the generic navbar/hero/footer skeleton, every page is now a block in a sampler quilt that lifts and opens into a panel at its own URL, with a central log cabin block built from approved badges and a session-opening stitch animation.

## 2026-09-27: compiled Paraglide in build job and restored warm surfaces #fix

CI build job had its own checkout without the typecheck job's generated Paraglide files, causing 500s on localized routes (`site_meta_*` missing) until `vite build` ran Paraglide first. also restored warm cream surfaces where light overrides had drifted slate, and replaced the oversized confetti burst with a restrained indigo/green/coral shield badge.

## 2026-09-12: fixed Playwright Core lockfile skew and enabled Azure Content Safety #incident #milestone

Dependabot updated `@playwright/test` to 1.63.0 while leaving `@axe-core/playwright` on `playwright-core` 1.62.1, breaking `tsc` at `e2e/accessibility.spec.ts:387` until `playwright-core` was pinned explicitly.

also wired Azure AI Content Safety F0 (free 5,000 req/mo, fail-open when unset) and sharded PR accessibility checks across 2 browser shards, cutting CI time from ~25 min to ~12 min :)

## 2026-09-05: stood up isolated staging backend and Plunk email config #decision

set up `micromatch-staging` in Appwrite with `verify:staging` tooling and moved transactional email to Plunk (keeping password recovery with Appwrite).

## 2026-08-29: scoped Firefox indeterminate Axe reviews #fix

Firefox kept flagging `elmPartiallyObscuring` / `shortTextContent` on gradient hero text, SVG progress rings, and overlapping decorative blobs across Arabic and dashboard views even where contrast passed on rendered pixels. fixed real token contrast misses, hid decorative blobs with `aria-hidden`, and locked the remaining Firefox visual dispositions strictly to exact selectors, locales, and messages.

## 2026-08-24: switched to Paraglide locale routes and LibreTranslate #decision

moved static UI copy to Paraglide locale-prefixed routes (`/en`, `/es`, `/fr`, `/de`, `/pt`, `/zh`, `/ar`) and replaced the legacy Azure translator with a server-only self-hosted LibreTranslate client (`translate.micromatch.app`, single worker on the VM, 30s timeout, 15-min cache) moved off the page-load critical path so navigation never stalls on translation.

## 2026-08-22: replaced dotLottie with SVG-only lottie-web and grounded NGO planner #decision

swapped deprecated `dotlottie` out for `lottie-web`'s SVG-only light player to kill `eval()` warnings in production builds. also replaced the NGO calculator's made-up volunteer/turnaround predictions with a concrete daily posting schedule and explicit 3-min/submission review-time estimate :)

## 2026-08-21: rebuilt videos in HyperFrames and unified Blender device scripts #milestone #decision

ported the social cut and trailer to HyperFrames and extracted a shared `tools/device-render/device.py` script (`DEVICE_TEX`/`DEVICE_OUT`/`DEVICE_PREFIX` env contract) used identically with STAIJA instead of maintaining hand-edited `.blend` files.

## 2026-07-18: built the real 90-degree clock-arc trailer (after rejecting palette swap) #pivot #milestone

deleted my first trailer cut after the user called it out verbatim: _"I did say take inspiration. I'll concede on that. I did not, however, want a palette swap of the STAIJA video."_ moved the product-walkthrough cut to `ui-demo/` and built `trailer/` from MicroMatch's own 15-minute name (a 90-degree coral arc ticking through the loop, 53s, zero fake usage numbers).

## 2026-07-17: fixed the 1.3x cursor offset and teleporting demo clicks #incident

trailer review showed the demo cursor jumping instantly and clicking off-target: `left`/`top` had no CSS transition, and the injected cursor lived inside a `1.3x`-zoomed `<html>` while `MouseEvent` coordinates came in unzoomed! dividing `clientX`/`clientY` by zoom fixed every recording.

## 2026-07-16: caught hydration login race, stale seeded tasks, and TS 7 CI break #incident

three sneaky bugs surfaced during the trailer shoot:

1. running Playwright at zero `slowMo` let clicks hit `/login` before Svelte hydrated, submitting a native GET with the password right in the URL! fixed by waiting for `<dotlottie-player>` mount.
2. `/tasks` looked empty on prod because demo tasks seeded in May had crossed `filterTasksForFeed()`'s 30-day inactivity cutoff while `seed.ts` skipped rows that already existed by title.
3. "bump dependencies to latest" pulled TypeScript 7.0.2, crashing `svelte-check` and `typescript-eslint` until pinned back to `^5.9.3`.

## 2026-07-16: fixed unauthenticated mm_role cookie fallback #incident

security review caught `hooks.server.ts` falling back to the client-writable `mm_role` cookie when `mm_session` was missing, letting `Cookie: mm_role=ngo` pass `role === 'ngo'` gates! also added task-ownership checks to claim approve/reject endpoints and locked `/api/tasks/maintenance` to admins.

## 2026-05-09: killed the Safari ITP OAuth loop and documented missing env vars #incident

Safari's ITP blocked third-party `cloud.appwrite.io` session cookies, trapping users in an infinite OAuth loop until we switched from `createOAuth2Session` to `createOAuth2Token` and minted a first-party `mm_session` cookie on the server. also caught `APPWRITE_DB_ID` and `APPWRITE_TASKS_TABLE_ID` missing from `.env.example`, which made prod fall back to an empty in-memory store.

## 2026-05-08: fixed adapter-auto Vercel crash, millisecond ID collisions, and soft verification #incident #decision

`adapter-auto` resolved a broken `estree-walker` on Vercel while local builds stayed green, switched directly to `adapter-vercel` with `nodejs22.x`. Vitest also caught `mem-${Date.now()}` ID collisions in the in-memory fallback and forced seperate node/jsdom test projects for Svelte 5.

moved NGO `isVerified` and badge minting strictly server-side (on claim approval, not creation) and ripped out the unused Azure HelpBot (`/api/bot/token` -> 410).

## 2026-04-08: revived project, migrated TablesDB, and shipped MVP #pivot #milestone

after 8 months dormant since the Aug 2025 5-verb MVP (Heroku/DigitalOcean/learning cards), revived MicroMatch on Bun + SvelteKit + Tailwind with a warm coral/cream aesthetic, bumped `node-appwrite` v24 from Databases to TablesDB, and grounded positioning around verified closed-loop work instead of competing with Idealist's directory.
