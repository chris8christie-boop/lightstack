# Lightstack status

Updated 15 December 2026.

Phase 0 is built, pushed to GitHub, CI is green, and staging is live with the access rule checks passing there. One exit check remains: the app on real phones, which waits on the Expo, Apple and Google accounts. Phase 1 screens are built and work end to end on the web build against the local Supabase stack, now including the 15 December kit update (see below).

## Done

### Phase 0: foundations

* **Repository.** On GitHub at `chris8christie-boop/lightstack`, branch `main`. pnpm workspaces for `apps/mobile` (Expo SDK 58), `apps/site` (Next.js 16), `packages/core`, `packages/db` and `services/verify`, with TypeScript strict everywhere. The commands from CLAUDE.md work: `pnpm dev:mobile`, `pnpm dev:site`, `pnpm test` and `pnpm test:db`. There are also `pnpm typecheck`, `pnpm lint`, `pnpm check` (all four), `pnpm db:start`, `pnpm db:seed`, `pnpm db:reset` and `pnpm db:types`.
* **CI** (`.github/workflows/ci.yml`) runs on every push to `main` and on pull requests, in three jobs:
  * typecheck, lint, unit tests, Edge Function tests and the database checks
  * the site build, and the app bundled for the web, iOS and Android
  * the real Supabase stack with every migration, the seed, and the 51 access rule checks

  The first run passed all three jobs.
* **Supabase staging** (Sydney), set up 15 December. "Deploy to staging" (`.github/workflows/staging.yml`) runs by hand from the Actions tab. It:
  1. pushes the migrations
  2. runs the 51 access rule checks on staging, inside one transaction that is rolled back, so staging keeps no test data
  3. deploys the onboard function
  4. sets the auth settings: anonymous sign ins, confirm email, six digit codes, the site and redirect addresses
  5. sets the age check stand in (`AGE_CHECK_STUB`), as SPEC 14 asks for staging in phase 1
  6. prints the public settings a web build needs, and checks that joining works end to end: an anonymous sign in and the onboard function, with the test member deleted afterwards (passes)
  7. turns screening on or off, if chosen when starting the run (it is off on staging, so posts don't wait at Checking)

  "Beta tools" (`.github/workflows/beta.yml`) makes invite links and gives a member the founder role on staging. One invite with 30 uses exists. Chris has two staging accounts from joining twice: @christopher_christie (his phone, with his email) and @chris_christie (no email). Both have the founder role until he says which to keep.
* **The website on Vercel.** Chris connected the repository to Vercel, which builds `apps/site` on every push.
* **The web app on Vercel** (project `lightstack-mobile`, built from `apps/mobile` on every push). `apps/mobile/vercel.json` and `apps/mobile/.env.production` (public values only: the staging URL and publishable key) mean it needs no settings in Vercel. Addresses with "git-main" or a random code in them are private to Chris's Vercel account; the public address is the one under Domains, or every address once Vercel Authentication is off under Deployment Protection.
* **Database, on the local stack.** The migrations apply. Later migrations add the read functions (search, monographs, liked by), `founders()`, and the kit update's spam guard, report reason and `feed_prefs`. All 51 row level security checks and all 31 read function checks pass on the embedded database. The 51 access rule checks also pass on the real local stack, with Supabase's own auth and storage, and leave no data behind.
* **Environment variables.** `.env.example` lists every variable and where it lives. The repository holds no secrets.
* **App shell.**
  * Navigation: the classic tab bar on phones (Home, Search, Create, Activity, Profile) and a side bar from 900 wide.
  * The design tokens in light and dark, with a System, Light or Dark choice.
  * Icons drawn from the logo for iOS, Android (adaptive and themed) and the web.
* **Site shell.** The tokens, light and dark, and a landing page led by the script wordmark, with the welcome screen's lines.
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
  * Following, Friends and Everyone, saved to the account. Everyone has the Picks tray and the chosen genres.
  * Viewing mode: one tap opens a photo full screen; two taps like.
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
  * Uploads, and the spam guard's message (the server refuses a 21st post in 24 hours).
* **Other screens.**
  * Edit info.
  * Search: posts, photographers and monographs.
  * The reading room.
  * Activity: likes, comments, follows and Picks, with a dot for anything new.
  * Profile with Follow and Contact, Edit profile, and the square grid.
  * The phase 1 Settings: keep your account, handle, your feed, public profile page, appearance and sign out.
* **Compared with the design.** Every screen was compared side by side with `design/screens` at 390 by 844 and 1280 by 820, light and dark. Differences found were fixed, including web shadows that were not drawing and the desktop post view's top bar.
* **The 15 December kit update** (`design/CHANGES-2026-12-15.md`), all in:
  * the Lightstack spelling and the script wordmark in the top bar, side bar, join screen and website header
  * no daily limit, only the spam guard; the report reason Unlabelled AI edit
  * the feed tabs, genres (on the join screen and in Settings under Your feed), the Picks tray and viewing mode
  * Activity in the tab bar, the classic tab bar, the moon or sun toggle
  * the time and camera on one line, 24 pt icons, more space between posts
  * Follow and Contact on profiles, the square grid with RAW marks
  * the database changes as a new migration, because the first one had already run on staging
  * at Chris's request, Verified with RAW is left off the join screen and the website; RAW checks and the badge stay
* **Last full check** (15 December, all passing):
  * typecheck and lint in every package
  * 378 core tests, 7 onboard tests and 1 verify test
  * 51 and 31 database checks, and the 51 again on the real local stack
  * the site build
  * the app bundled for the web, iOS and Android

## In progress

* **Phase 0 exit checks.** CI is green and the access rules pass on staging. The app on an iPhone and an Android phone waits on an item under Blocked.
* **Verify with RAW in Create** (SPEC 5.6, item 6). Pairing on the device comes next. The upload and the badge need the phase 2 verify job.
* **Sign in with Apple and Google, and links that open the app** from `/join/<code>`. These need the developer accounts and the domain.
* **A known gap until phase 2.** AI labels found in files are decided on the device. The database keeps a file label locked once set, but only the phase 2 server check stops a member faking it (rule 3).

## Blocked

* **Sign in codes on staging.** Supabase won't send our code emails until the project has its own email sender (SMTP), so for now it sends its own emails with a link instead of a code. The link works: staging's site address is the web app, the app passes its own address as the return link, and the code screens finish by themselves once the link is tapped. Codes need an email service and the domain.
* **Running on iPhone and Android.** There is no simulator or phone here. Both bundles build cleanly in CI. A run on a phone needs one of these:
  * an EAS build, which needs an Expo account
  * `pnpm dev:mobile` on your computer, with Expo Go on your phone
  * a Mac with Xcode shared with this session through Remote Control in the Claude desktop app, so the iOS simulator can run there

## Needs Chris

Access and keys, one at a time:

1. **App store and build accounts:**
   * an Expo account for EAS builds
   * the Apple Developer Program, for the bundle id, TestFlight and Sign in with Apple
   * the Google Play Console, for the package name and internal testing
   * Vercel, for the site and the web app

   The step by step version is in `LAUNCH.md`.
2. **The domain** (SPEC 16). It is needed for the site, the web app at `app.<domain>`, invite links, universal links and the email sender.
3. **An email sender** for the code emails, such as Resend, set up on the domain. Its SMTP details go into Supabase under Authentication, Emails, SMTP settings.
4. **Later, for phase 2:**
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

* **Country signals.** `onboard` treats a member as Australian when any signal says Australia: IP country, store region, device region or phone locale. Is that the right reading of "reasonable steps"?
* **The IP country does not reach onboard** (tested on staging, 15 December). Supabase passes none of the country headers the function looks for, so today the country comes only from the phone's region, locale and store. The options, for the lawyer to weigh with the question above:
  * look the address up in a country database inside onboard (for example MaxMind GeoLite2, free with a licence, or a paid lookup service)
  * send the app's onboard call through Vercel, which adds the visitor's country
  * rely on the device signals and the age check provider
* **The private beta in Australia.** SPEC asks for the age step to be stubbed on staging, and it is (so Chris can join from Australia to test). With it, an Australian who confirms they are 16 or older can join. May invited Australian photographers join the beta that way, or must they wait for the real age check? Until a lawyer answers, invite links should go only to photographers outside Australia.
* **The Australian refusal message.** Without the stub, an Australian sees: "People in Australia need an age check to join, and it isn’t ready yet." Is that wording acceptable?
* **RAW wording, for phase 2.** The prototype says "The RAW file was never uploaded". SPEC 7 uploads the RAW for the server check, then deletes it. The wording must match what happens.

## Choices made

These are places where the spec and the prototype differ, or the prototype has no answer:

* **Profile buttons** follow SPEC 5.10: Edit profile and Share profile. The prototype shows New post.
* **The join screen's "Not now"** became "Sign in", so a member on a new phone can get back to their account.
* **Settings** opens from a gear on your own profile.
* **Sign in and Keep your account** use six digit email codes instead of magic links. Codes work the same inside the app and on the web.
* **Plain English.** At Chris's request (15 December), every line in the app reads simply, for a Year 10 student. Wordy prototype strings were rewritten, and the rule is in CLAUDE.md.
* **Your feed** lives in Settings, as SPEC 5.13 says. The prototype puts the same field in Edit profile; where they differ, the SPEC wins. "Change" on the genre line opens Settings.
* **The top bar** has the prototype's frosted colour. Content scrolls below it rather than under it, so the blur itself doesn't show.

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
