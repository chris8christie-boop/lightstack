# From now to the app stores

Your steps, in order. I build everything in between.

**How it works.** I can't sign in to Supabase, Apple, Google, Expo or Vercel, and this environment can't reach them. So every service works the same way:

1. You make the account.
2. You create a key and paste it into GitHub as a secret. Never paste a key into the chat.
3. You tell me "done". GitHub then runs the deploys and builds for me.

Step 1 is done. Start steps 2 and 3 today. Apple and Google can take one to three weeks to approve you, and that is the slowest part of the whole plan.

## Step 1. Supabase staging (done 15 December)

Kept here because production is set up the same way in step 7.

1. Sign in at supabase.com. If you have no staging project yet, press New project:
   * name it Lightstack staging
   * pick the Sydney region
   * press Generate a password, and save the password in your password manager

   The free plan is fine for staging.
2. Collect three things:
   * **Connection string.** In the project, press Connect at the top, open Session pooler and copy the string. Replace `[YOUR-PASSWORD]` with your password. If your password has symbols, set a new one with only letters and numbers under Project Settings, Database.
   * **Project ref.** Project Settings, General, Project ID.
   * **Access token.** Go to supabase.com/dashboard/account/tokens and press Generate new token. Copy it straight away.
3. Go to github.com/chris8christie-boop/lightstack/settings/environments and press New environment. Name it `staging`. Under Environment secrets, press Add environment secret three times:
   * `SUPABASE_DB_URL`: the connection string
   * `SUPABASE_PROJECT_REF`: the project ref
   * `SUPABASE_ACCESS_TOKEN`: the token
4. Tell me "staging done". I run the deploy and the access rule checks, then send you the few staging settings to switch on. That is about 5 minutes of clicking.

## Step 2. Company and D-U-N-S number (start today)

The spec says to put the stores under your company, never a contractor. Apple and Google both need the company's D-U-N-S number for that.

1. Apple only accepts organisations that are legal entities, such as a Pty Ltd. If you only have an ABN as a sole trader, tell me. You can enrol as an individual, but the store then shows your personal name. That choice is yours.
2. Look up or request your free D-U-N-S number at developer.apple.com/enroll/duns-lookup. It can take a week or two to arrive.

## Step 3. The domain (this week)

1. Choose the name. This is one of the spec's open questions.
2. Buy it from any registrar. A `.com.au` name needs an Australian ABN or company number.
3. Leave its settings alone. I'll send the records to add once Vercel is ready.
4. Set up an email sender, so sign in codes arrive. Supabase won't send our code emails without one. Until then joining by invite works, but Keep your account and Sign in on another device don't.
   1. Sign up at resend.com. It's free to start.
   2. Add your domain there. Resend shows a few records to add at the place you bought the domain.
   3. Create an API key, and add it to the GitHub `staging` environment as a secret named `RESEND_API_KEY`.
   4. Tell me. I'll connect it to Supabase.

Apple asks for your company's website when you enrol, so having the domain early helps.

## Step 4. Accounts (this week, in this order)

1. **Expo** (free). Sign up at expo.dev. Then go to Account settings, Access tokens, and create a token. Add it at github.com/chris8christie-boop/lightstack/settings/secrets/actions with New repository secret, named `EXPO_TOKEN`. This lets me build the iPhone and Android apps.
2. **Vercel.** Sign up at vercel.com with your GitHub account. The spec budgets Pro at $20 a month. Then go to Account settings, Tokens, and create a token. Add it the same way as a repository secret named `VERCEL_TOKEN`. This lets me put the website and the web app online.
3. **Apple Developer Program** ($99 a year). Once you have the D-U-N-S number, enrol at developer.apple.com/programs/enroll. Use an Apple ID with two factor sign in turned on. Approval takes a few days. When it comes through, tell me. I'll send the clicks for one App Store Connect key, about 10 minutes, so I can build and send to TestFlight.
4. **Google Play Console** ($25 once). Sign up at play.google.com/console as an organisation, with the D-U-N-S number. Google checks your identity, which takes a few days. When it comes through, tell me. I'll send the clicks to create the app and one service account key.

**Check this when you sign up with Google.** As far as I know, new personal Google accounts must run a closed test with at least 12 testers for 14 days before going public. Organisation accounts don't have to. Confirm it in the console, because Google changes these rules.

## Step 5. Private beta (end of phase 1)

**Me:**
* finish the last phase 1 parts: Sign in with Apple and Google, invite links that open the app, and RAW pairing in Create
* build the apps
* put the website and the web app online

**You:**
1. Set up Apple and Google sign in. I'll send the steps, about 20 minutes in each console.
2. Install TestFlight on your iPhone and accept the invite. On Android, open the internal testing link I send.
3. Use the app for a few days. Tell me what's wrong in plain words. Screenshots help.
4. Answer the questions at the end of this guide.
5. Make invite links in the app and send them to 10 to 30 photographers.

## Step 6. Trust and safety (phase 2)

**You:** make these accounts, then add each key to GitHub as before:
* Sentry, free to start
* Cloudflare Turnstile, free
* PostHog, free to start
* an image moderation service, which charges per photo. I'll give you two or three options with prices to choose from.

**Me:**
* the verify job and screening
* reporting and the admin dashboard
* Activity and push notifications
* delete account and download my data
* an abuse test

## Step 7. Launch readiness (phase 3)

**You:**
1. **A lawyer.** Book early. They must sign off:
   * the approach to Australian under 16s, and the age check provider
   * the privacy policy and collection notices
   * the terms of use, the community guidelines and the copyright takedown process
   * the digital duty of care risk assessment

   I draft all of it for them to review. I won't guess on any of it.
2. **The Australian age check provider.** I'll list the options, and you sign the contract.
3. **Production.** Pay for Supabase Pro ($25 a month) and make a second project in Sydney. Its three secrets go in a GitHub environment called `production`, the same way as step 1.
4. **Store listings.** I write the descriptions, review notes, privacy labels and data safety answers, and I make the screenshots. You check them, and you give a support email and a login for the reviewers.

**Me:** the production setup, speed and accessibility checks, a restore drill, and the security test.

## Step 8. Publish

1. I send the builds for review. You press Submit in App Store Connect and in the Play Console. I'll say exactly where.
2. Apple usually replies in a day or two, and Google in a few days. If either says no, send me their message and I'll fix it.
3. Once both stores approve and the lawyer has signed off, switch on "Sign ups open" in the admin. Lightstack is public.

## Questions waiting on you (answer any time)

1. **Handle changes.** Are they allowed, and how often? For now a member can change their handle at any time.
2. **Launch countries.** Is Australia first?
3. **For the lawyer:**
   * May Australian photographers join the beta with the "16 or older" tick until the real age check exists?
   * Is the Australian refusal message acceptable?
   * Is the way the app decides a member is in Australia right?

## Money, all up

* Apple: $99 a year
* Google Play: $25 once
* Supabase Pro: $25 a month, for production
* Vercel Pro: $20 a month
* The domain: a yearly fee
* Expo: free to start, then $19 a month if the free builds run out
* Later: moderation and age checks (pay per use), and the lawyer
