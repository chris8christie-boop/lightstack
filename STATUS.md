# LightStack status

Updated 14 December 2026.

Phase 0 is built and passes every check that can run here. Its exit checks (CI green, the access rules against staging, the app on real phones) wait on the access listed under Needs Chris. Phase 1 screens are built and work end to end on the web build against the local Supabase stack.

## Done

### Phase 0: foundations

* **Repository.** pnpm workspaces for `apps/mobile` (Expo SDK 58), `apps/site` (Next.js 16), `packages/core`, `packages/db` and `services/verify`, with TypeScript strict everywhere. The commands from CLAUDE.md work: `pnpm dev:mobile`, `pnpm dev:site`, `pnpm test` and `pnpm test:db`. There are also `pnpm typecheck`, `pnpm lint`, `pnpm check` (all four), `pnpm db:start`, `pnpm db:seed`, `pnpm db:reset` and `pnpm db:types`.
* **CI** (`.github/workflows/ci.yml`), in three jobs:
  * typecheck, lint, unit tests, Edge Function tests and the database checks
  * the site build, and the app bundled for the web, iOS and Android
  * the real Supabase stack with every migration and the seed

  It has not run yet, because there is no GitHub repository.
* **Deploy to staging** (`.github/workflows/staging.yml`) runs by hand. It pushes the migrations and deploys the onboard function once the staging secrets are added.
* **Database, on the local stack.** The migrations apply. Two later migrations add the read functions (search, monographs, liked by) and `founders()`. All 44 row level security checks and all 31 read function checks pass.
* **Environment variables.** `.env.example` lists every variable and where it lives. The repository holds no secrets.
* **App shell.**
  * Navigation: a floating tab bar on phones and a side bar from 900 wide.
  * The design tokens in light and dark, with a System, Light or Dark choice.
  * Icons drawn from the logo for iOS, Android (adaptive and themed) and the web.
* **Site shell.** The tokens, light and dark, and a landing page with the welcome screen's four promises.
* **packages/core.** The prototype's photo and text logic is ported with 378 tests against `design/fixtures`:
  * metadata readers
  * AI and Content Credentials markers
  * size checks and the copyright writer
  * RAW parsers and matcher
  * caption tokens, layout rules and copy

### Phase 1: core app (web build, local stack)

* **Joining by invite link.**
  1. An anonymous session starts.
  2. The welcome screen asks for a name, a handle and the 16 or older step.
  3. The `onboard` Edge Function decides country and age status on the server.
  4. `join_lightstack` creates the profile, and the member lands on the feed.
* **Accounts.**
  * Keep your account adds an email with a six digit code. It is offered after joining and again after the first post.
  * Sign in on another device takes an email code.
* **Feed.**
  * Everyone, Following and Picks.
  * Carousels with the white border.
  * A "New posts" pill.
  * The post menu, likes, saves, comments, follows, Picks, report, block and delete.
* **Post view.**
  * The camera card, photo checks, details and comments.
  * A loupe for the 3200 px image.
  * Arrow, J, K, L and Esc keys on the web.
* **Create.**
  * The picker and the photo pipeline: three sizes made on the device, location and serial data removed, the copyright written in.
  * Refusals in the prototype's words.
  * The AI label is locked on when files carry AI markers.
  * The one post a day wait, and uploads.
* **Other screens.**
  * Edit info.
  * Search: posts, photographers and monographs.
  * The reading room.
  * Profile, Edit profile and Picks.
  * The phase 1 Settings: keep your account, handle, public profile page, appearance and sign out.
* **Compared with the design.** Every screen was compared side by side with `design/screens` at 390 by 844 and 1280 by 820, light and dark. Differences found were fixed, including web shadows that were not drawing and the desktop post view's top bar.
* **Last full check** (14 December, all passing):
  * typecheck and lint in every package
  * 378 core tests, 7 onboard tests and 1 verify test
  * 44 and 31 database checks
  * the site build
  * the app bundled for the web, iOS and Android from a clean checkout

## In progress

* **Phase 0 exit checks.** CI green, the access rules against staging, and the app on an iPhone and an Android phone. Each waits on an item under Blocked.
* **Verify with RAW in Create** (SPEC 5.6, item 6). Pairing on the device comes next. The upload and the badge need the phase 2 verify job.
* **Sign in with Apple and Google, and links that open the app** from `/join/<code>`. These need the developer accounts and the domain.
* **A known gap until phase 2.** AI labels found in files are decided on the device. The database keeps a file label locked once set, but only the phase 2 server check stops a member faking it (rule 3).

## Blocked

* **Pushing the code.** There is no GitHub repository yet. Everything is committed locally, and a git bundle of the full history comes with this update.
* **Supabase staging.** This environment cannot reach Supabase's servers. Either:
  * add the staging secrets to GitHub and run "Deploy to staging", or
  * allow this environment to reach Supabase.
* **Running on iPhone and Android.** There is no simulator or phone here. Both bundles build cleanly. A run on a phone needs an EAS build (Expo account), or `pnpm dev:mobile` with Expo Go.

## Needs Chris

Access and keys, one at a time:

1. **A private GitHub repository** for LightStack, attached to Claude Code, so the work can be pushed and CI can run.
2. **Supabase staging** in the Sydney region. Add three things as secrets in a GitHub environment called `staging`:
   * the project ref
   * the database password
   * an access token

   Staging also needs these settings:
   * Confirm email on
   * the code emails from `supabase/templates`
   * `AGE_CHECK_STUB` (see Legal sign offs)
   * Require screening off until the screen function exists (otherwise posts wait at Checking)
   * the site and redirect URLs
3. **App store and build accounts:**
   * an Expo account for EAS builds
   * the Apple Developer Program, for the bundle id, TestFlight and Sign in with Apple
   * the Google Play Console, for the package name and internal testing
   * Vercel, for the site and the web app
4. **The domain** (SPEC 16). It is needed for the site, the web app at `app.<domain>`, invite links and universal links.
5. **Later, for phase 2:**
   * Sentry
   * PostHog
   * Cloudflare Turnstile
   * the image moderation API
   * the age assurance provider

Payments (SPEC 15):

* Supabase Pro
* Vercel Pro
* EAS, if the free tier runs out
* Apple ($99 a year)
* Google Play ($25 once)
* the domain

Decisions (SPEC 16):

* **Handle changes.** Are they allowed, and how often? For now a member can change their handle at any time in Edit profile.
* **Launch countries.** Is Australia first? That sets how soon the real age check is needed.

Legal sign offs (nothing was guessed):

* **Country signals.** `onboard` treats a member as Australian when any signal says Australia: IP country, store region, device region or phone locale. Is that the right reading of "reasonable steps"? Which IP country header the Supabase Edge runtime passes must be confirmed on staging.
* **The private beta in Australia.** SPEC asks for the age step to be stubbed on staging. With `AGE_CHECK_STUB` set, an Australian tester who confirms they are 16 or older can join. May invited Australian photographers join the beta that way, or must they wait for the real age check?
* **The Australian refusal message.** Without the stub, an Australian sees: "Joining from Australia needs an age check, which is not ready yet." Is that wording acceptable?
* **RAW wording, for phase 2.** The prototype says "The RAW file was never uploaded". SPEC 7 uploads the RAW for the server check, then deletes it. The wording must match what happens.

## Choices made

These are places where the spec and the prototype differ, or the prototype has no answer:

* **Profile buttons** follow SPEC 5.10: Edit profile and Share profile. The prototype shows New post.
* **The join screen's "Not now"** became "Sign in", so a member on a new phone can get back to their account.
* **Settings** opens from a gear on your own profile.
* **Sign in and Keep your account** use six digit email codes instead of magic links. Codes work the same inside the app and on the web.

## Try it locally

```
pnpm install
pnpm db:start            # Supabase in Docker
pnpm db:seed             # Chris and Sam with the prototype's posts
pnpm dev:mobile          # press w for the web
```

Before `pnpm dev:mobile`, create `apps/mobile/.env` with two lines:

* `EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`
* `EXPO_PUBLIC_SUPABASE_KEY=` followed by the publishable key that `pnpm exec supabase status` prints

Join at `http://localhost:8081/join/LOCALTEST2026`, or sign in as `chris@lightstack.test`. The local code emails arrive in Mailpit at `http://127.0.0.1:54324`.
