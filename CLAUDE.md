# Lightstack: working rules for Claude Code

Lightstack is photo sharing for serious photographers: iPhone, Android and web from one Expo app, backed by Supabase, with the website and admin on Vercel. The founder is Chris Christie.

## Where the truth lives

* `SPEC.md` says what to build and in what order. Read it fully before starting a phase.
* `design/prototype/index.html` is a working prototype of every screen. Run it (see `design/prototype/README.md`) and match it. Its script also holds the code to port: the photo pipeline, metadata readers, AI checks, the RAW matcher and the copyright writer.
* `design/screens/` has screenshots of each screen on phone and desktop, in light and dark.
* `design/tokens.md` has the colours, sizes and type.
* `supabase/migrations/` is the database. `supabase/tests/rls.test.mjs` proves its access rules (51 checks).
* `STATUS.md` is yours to keep current (create it in phase 0).

## Rules you don't break

1. **Every table has row level security.** Any schema change is a new migration plus new checks in `supabase/tests`. Never edit a migration that has run in production.
2. **The service role key never goes in an app.** It belongs only in Edge Function secrets, Vercel server variables and CI.
3. **Anything a member could fake is decided on the server:** post times, the spam guard, counts, verification results, roles, age status and AI labels found in files. The device can give instant feedback, but the server decides.
4. **Originals never get stored.** They go to `incoming` only for checks and are deleted straight after.
5. **Copy:** plain words, sentence case, no dashes of any kind (no em dash, en dash or hyphen used as punctuation), and no exclamation marks in system messages. Reuse the prototype's strings.
   * **Simple enough for a Year 10 student** (Chris, 15 December 2026): short sentences, everyday words, talk to the member as "you", and say what happens rather than using technical terms. Where a prototype string is wordy or technical, rewrite it simply.
6. **Match the prototype.** Before calling a screen done, compare it side by side with `design/screens` on a real phone size and in dark mode. Where SPEC section 5 and the screenshots differ, the SPEC wins.
7. **Accessibility:** every control has a label (take the prototype's aria labels), and touch targets are at least 44 pt.
8. **Legal:** never guess on the Australian age rules, privacy or store policies. Flag the question for Chris.

## How to work

* Build phase by phase (`SPEC.md` section 14). Don't start a phase until the previous exit checks pass.
* Keep `STATUS.md` current with four lists: Done, In progress, Blocked, and Needs Chris.
* Make small commits with clear messages, one feature at a time.
* Before saying something is done, run:
  * typecheck
  * lint
  * unit tests
  * `node supabase/tests/rls.test.mjs`
  * the app itself on an iPhone simulator or device, Android, and web
* Ask Chris only for:
  * account access and keys
  * payments
  * decisions listed in `SPEC.md` section 16
  * legal sign offs
* When a platform limit blocks a requirement, stop and set out the options with their trade offs.
* Prefer well maintained libraries:
  * Expo Router
  * `@supabase/supabase-js`
  * TanStack Query
  * `expo-image`
  * FlashList
  * Reanimated
  * Gesture Handler
  * `expo-image-picker`
  * `expo-image-manipulator`
  * `expo-notifications`
  * `expo-apple-authentication`
  * Sentry

## Porting the prototype

The prototype's script runs inside one block. These functions are worth moving to `packages/core` with tests:

| Prototype function | Purpose |
|---|---|
| `readMeta`, `jpegInfo`, `pngInfo`, `tiffTags`, `fmtExif`, `headBytes` | Camera data, Content Credentials marker, AI markers |
| `prepFrame`, `shrink`, `fit`, `isMono`, `gray` | Three sizes and checks (replace canvas with native image APIs on mobile) |
| `rightsSeg`, `withRights` | Copyright EXIF, replacing any encoder Exif block |
| `readRaw`, `largestJpeg`, `walkJpeg`, `isTiff`, `scoreRaw`, `matchScore`, `pickRaws` | RAW parsing and matching |
| `capHTML` rules | Hashtags and mentions in captions (render natively, never as HTML) |
| `mosaicHTML` rule | Tall tiles only where enough posts follow |
| `pace` | Reading room layout |
| `agoLong`, `ago`, `fullDate` | Time labels ("2 hours ago", "2h") |
| `actItems`, `actRow`, `renderActivity` | Activity: grouping likes per post, Today, This week and Earlier, Follow back (production reads the notifications table instead) |
| `contactInfo`, `openContact` | The Contact sheet on other photographers' profiles |
| `feedList`, `friendsOf`, `setGens`, `renderSee`, `trayHTML` | Feed tabs, Friends, the genres choice and the Picks tray |
| `carTap`, `openViewer`, `closeViewer` | One tap opens viewing mode at that photo, two taps like |

Fixtures for the tests are in `design/fixtures`: exports with and without camera data, black and white and cropped versions, AI marked files, PNG generation settings and small RAW files.

## Commands (create these in phase 0)

```
pnpm install
pnpm dev:mobile        # Expo dev server
pnpm dev:site          # Next.js site and admin
pnpm test              # unit tests
pnpm test:db           # node supabase/tests/rls.test.mjs
supabase start         # local Supabase
supabase db push       # apply migrations to the linked project
eas build --profile preview
```
