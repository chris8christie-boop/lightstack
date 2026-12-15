# Lightstack build kit

Everything Claude Code needs to build Lightstack properly: iPhone, Android and web, on your own accounts.

## What's inside

| Item | What it is |
|---|---|
| `SPEC.md` | The full build spec: every screen, the server rules, verification, safety, the law, and the build phases with exit checks |
| `CLAUDE.md` | The working rules Claude Code follows |
| `supabase/` | The database, ready to apply, with 51 access rule checks that already pass |
| `design/prototype/` | The current Lightstack prototype, runnable on your computer with demo posts |
| `design/screens/` | Screenshots of every screen |
| `design/tokens.md` | Colours, sizes and type |
| `design/fixtures/` | Test photos and RAW files for the photo checks |

## Before you start: accounts

Open these in your company's name, with your own login. Start the Apple one first, because verification can take a few days.

1. **Apple Developer Program.** US$99 a year. Enrol as an organisation, which needs your company details and a DUNS number, so the App Store shows the company rather than your name.
2. **Google Play Console.** US$25 once.
3. **GitHub.** A private repository called `lightstack`.
4. **Supabase.** Pro plan, US$25 a month. Create two projects in the Sydney region: `lightstack-staging` and `lightstack-prod`.
5. **Vercel.** Pro plan, US$20 a month. The free Hobby plan is for non commercial use only.
6. **Expo.** Free to start. Starter is US$19 a month if builds queue too long.
7. **Cloudflare.** Free. This is for Turnstile, the check that stops bots joining.
8. **Sentry and PostHog.** Free tiers for crash reports and usage numbers.
9. **Later, in phase 2 and 3:** an age check provider for Australian members, an image moderation service and a lawyer. Start the lawyer conversation early.

Expect about US$45 to $65 a month to start, plus the store fees.

## Your computer

* Install Claude Code, Node 22, pnpm and Git.
* A Mac makes iPhone testing easier, but Expo builds iPhone apps in the cloud, so it isn't required.
* Install the Expo Go app on your iPhone to try builds as they happen.

## Start

1. Unzip the kit. It makes a folder called `lightstack`. Put it wherever you keep projects.
2. Open Claude Code in that folder.
3. Paste this:

```
Read CLAUDE.md and SPEC.md fully. Then start phase 0: check my machine has what's needed, set up the repository structure, connect to my Supabase staging project, apply the migration, and run the access rule tests. Create STATUS.md and keep it current. Ask me for any access you need, one item at a time.
```

4. Give it access when it asks. It puts keys in a local `.env` file that never goes to GitHub.
5. Check `STATUS.md` whenever you want to know where things stand. Anything waiting on you is listed under **Needs Chris**.

## The phases

| Phase | What you get |
|---|---|
| 0. Foundations | Repository, database live on staging, app shell running on your phone |
| 1. Core app | Every prototype screen on iPhone, Android and web. Invite your 10 to 30 photographers through TestFlight, Play testing and the web |
| 2. Trust and safety | Server side RAW and Content Credentials checks, screening, report and block, admin, push notifications, delete account |
| 3. Launch | Age checks for Australians, legal pages, store approval, audits. Then you switch on public sign ups |

## Things only you can do

* Accounts and payments.
* Choosing the domain name.
* Legal sign off on the age check approach, terms, privacy policy and community guidelines.
* Inviting the beta photographers.
* Final approval of each phase.
