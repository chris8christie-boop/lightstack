# Lightstack build spec

Version 1 · 15 December 2026 · Founder: Chris Christie

This is the source of truth for the production build. The working prototype in `design/prototype` shows how every screen looks and behaves. Where the prototype and this spec disagree, this spec wins.

## Contents

1. Product
2. Decisions already made
3. Architecture
4. Joining and accounts
5. Screens
6. Photos: processing, storage and protection
7. Trust: verification, AI checks and screening
8. Rules the server enforces
9. Data
10. Notifications
11. Safety, moderation and the law
12. Design
13. Quality bar
14. Build phases and exit checks
15. Accounts and running costs
16. Open questions

## 1. Product

Lightstack is photo sharing for serious photographers, laid out like Instagram so it feels familiar on day one.

Principles, in order of importance:

1. **Photographs only.** No video, reels or stories.
2. **Up to 10 photos in a post**, shown uncropped in their own shape.
3. **Trust you can see.** Photos can be verified against their RAW file or their camera's Content Credentials. AI edits are allowed and labelled. Fully generated images are refused.
4. **You choose your feed.** Following and Friends are yours, newest first, with no algorithm. Everyone is ours, curated, with Picks on top. The app remembers your choice. Every feed ends with "You're all caught up", with no endless scroll.
5. **Monographs.** Three or more photos in one series become a monograph, read as a story in a reading room.
6. **Picks.** The founder chooses standout posts. They sit in a tray at the top of Everyone, where classic Instagram had stories.
7. **Craft first.** Camera, lens, settings and lighting notes travel with every photo.

## 2. Decisions already made

| Topic | Decision |
|---|---|
| Platforms | iPhone, Android and web from one Expo (React Native) app |
| Backend | Supabase: Auth, Postgres with row level security, Storage, Realtime, Edge Functions |
| Website and admin | Next.js on Vercel: landing page, public profile and post pages, legal pages, admin dashboard |
| Like counts | Shown publicly. This makes Lightstack an age restricted platform in Australia, so Australians pass an age check before joining (section 11) |
| Nudity | Not allowed at launch. Automatic screening holds possible nudity for review |
| Beta access | Invite link with no login wall: tap the link, pass the age step, type a name, you're in. Members are prompted to add Apple, Google or email so they keep their account on a new phone |
| Posting | No daily limit. A spam guard refuses more than 20 posts in 24 hours |
| Feed | Tabs Following, Friends and Everyone (section 5.2) |
| Brand | The script wordmark leads in the app and on the website. The round logo is only the app icon and favicon (section 12) |
| Founder | Chooses Picks. Can remove any post. Exempt from the spam guard |
| Type | System fonts: San Francisco on Apple devices, Roboto on Android, the system stack on web |
| Copy | Plain words, sentence case, no dashes of any kind (use commas and full stops) |

## 3. Architecture

### Repository

```
lightstack/
  apps/mobile        Expo app with Expo Router: iOS, Android and web (app.<domain>)
  apps/site          Next.js on Vercel: <domain> landing, /@handle, /p/<id>, legal, /admin
  packages/core      Shared TypeScript: metadata readers, AI checks, RAW matcher,
                     copyright EXIF writer, validation, copy strings
  services/verify    Node 22 job: RAW and Content Credentials checks
  supabase           migrations, tests, edge functions, seed
```

Use pnpm workspaces. TypeScript in strict mode everywhere.

### Services

* **Supabase project** in the Sydney region (`ap-southeast-2`) so member data stays in Australia. Separate projects for staging and production. Local development uses the Supabase CLI.
* **Edge Functions** (Deno) for short jobs: `onboard` (country and age step), `age-callback` (age check provider webhook), `screen` (image moderation call), `push` (Expo push sending), `delete-account`, `export-data`, `signed-large` (signed links for the 3200 px images).
* **Verify job** (`services/verify`) for heavy work. Supabase Edge Functions allow 256 MB of memory and 2 seconds of CPU per request, which RAW files exceed. Run it as a Vercel Function on the Node runtime with the most memory available, or as a small container if measured limits require it. Triggered from the database when a photo's verification is `pending`.
* **Expo Application Services** for builds, store submission and over the air updates.
* **Vercel** for `apps/site`, the verify job and the web build of the app.
* **Third parties** (accounts owned by the founder): an age assurance provider, an image moderation API, Sentry for errors, PostHog for product analytics with IP capture off, Cloudflare Turnstile to protect anonymous sign in.

### Environments and secrets

* dev (local), staging, production. Each has its own Supabase project, EAS channel and Vercel environment.
* The apps only ever hold the Supabase URL and the public key. The service role key lives only in Edge Function secrets, Vercel server environment variables and CI.
* No secrets in the repository. `.env.example` lists every variable with a comment.

## 4. Joining and accounts

### Invite link flow (beta)

1. Founder creates an invite code in the admin (limits: uses, expiry).
2. Link: `https://<domain>/join/<code>`. On a phone with the app it opens the app (universal links and Android app links). Otherwise it opens the web app, with store badges.
3. Welcome screen, as in the prototype join screen: the wordmark, the four feature lines, a Join button.
4. The app signs in anonymously (Supabase anonymous sign in, protected with Turnstile).
5. `onboard` Edge Function works out the country from layered signals: request IP country, device region, store region and phone locale. It creates the `account_private` row.
6. Age step:
   * Australia: age check through the provider (section 11). Only a pass lets the member continue.
   * Everywhere else: "I'm 16 or older" confirmation, recorded as `declared`.
7. Name and handle. The handle is suggested from the name and must be unique: 3 to 30 characters, lowercase letters, numbers, full stops and underscores. Optional on the same screen: "What do you want to see?", one row of genre chips, saved to `feed_prefs`.
8. `join_lightstack(name, handle, code)` creates the profile. The member lands on the feed.
9. Keep your account: a sheet offers Apple, Google or email to link to the anonymous account (Supabase identity linking). It is offered after joining and again after the first post, never forced. Copy: "Add a way to sign in, so a new phone doesn't mean a new account."

### Public launch

The founder turns on "Sign ups open" in admin. The invite code is then optional and everything else is the same.

### Signing in on another device

Apple, Google or an email code. On iOS, Sign in with Apple must be offered because Google is offered (App Store guideline 4.8).

### Delete account and download data

* Settings → Delete account. Confirm with the account name typed. `delete-account` removes storage files, then the auth user; database rows cascade. Apple requires deletion inside the app (guideline 5.1.1(v)).
* Settings → Download my data. `export-data` builds a zip with the profile, post details, comments, likes, saves and the display size photos, and returns a short lived link.

## 5. Screens

Match the prototype's layout, spacing, copy and interactions. Screenshots for every screen are in `design/screens`. Where this section adds something, it is new for production. The layout follows classic Instagram. Where this section and the screenshots differ, this section wins.

### 5.1 Navigation

* **Phone tab bar:** classic Instagram style. Flat and full width, pinned to the bottom edge above the safe area, with a solid background and a hairline on top. It stays put while content scrolls. Five icons with no labels: Home, Search, Create (a plus in a circle), Activity (heart, with an unread dot) and Profile (avatar). Inactive icons are outlines and the active one is filled; the avatar gets a thin ring. Do not use the floating glass tab bar that iOS 26 draws by default.
* **Phone top bar:** the script wordmark in the centre (`design/brand/wordmark.svg`), never the round logo. The appearance toggle on the right is a line moon in light mode and a line sun in dark mode. Keep the bar's frosted background and opacity exactly as in the prototype.
* **Wide screens:** left side bar with the wordmark, Home, Search, Monographs, Create, Activity, Profile, and the appearance toggle at the bottom.

### 5.2 Feed

* **Tabs:** Following, Friends, Everyone, in that order. Following and Friends are the member's own choices. Everyone is ours.
  * **Following:** posts from people you follow, plus your own, newest first.
  * **Friends:** people you follow who follow you back, plus your own, newest first. There is no list to manage.
  * **Everyone:** our curated feed (below).
* The choice is saved to the account (`feed_prefs`), so the app opens on the tab you last chose, on every device, and never switches you back to a default. New members start on Everyone.
* Nothing else sits on the tabs row: no buttons and no chips. Above the first photo there is only the wordmark bar and the tabs, plus the Picks tray in Everyone.
* Pages of 20 posts. A "Show more" button, then "You're all caught up". No endless scroll.
* New posts arriving while reading show a "New posts" pill at the top. The list never jumps on its own.
* Pull to refresh.
* **Post card:**
  * Header: avatar, name, verification seal, and a line with AI edited, Pick and location separated by dots. Three dots open the post menu.
  * Photos: a carousel in the first photo's shape, kept between 2:3 and 2:1. A single photo keeps its own shape (limited to 1:4 and 4:1). Counter top right ("2/3"). Dots sit below the photo, with the active dot in blue.
  * One tap opens viewing mode at that photo. Two taps like the post with the heart burst and don't open it. Pinching zooms in place, like Instagram.
  * Actions: heart with count, comment with count, and save on the right.
  * "Liked by <name> and others", using someone the viewer follows when possible.
  * Caption with the name first, clamped with "more". Hashtags open a search.
  * "View all N comments", then the time and camera on one line ("2 hours ago · Leica Q2"), tight under the comments, with more space before the next post. The camera shows only when the photo carries camera data.
  * On your own posts: "Saved by N members. Only you see this."

#### Everyone (ours)

* **Genres:** members pick what they want to see in an optional row on the join screen ("What do you want to see?") and change it in Settings, under Your feed. All is the default. There are no genre chips in the feed.
* **When genres are set:** one quiet line under the tabs, "Showing Landscape, Street · Change", and each post's header shows "Because you chose Landscape". When it's All, nothing shows.
* **Picks tray** at the top, where classic Instagram had stories: the latest Picks as square thumbnails. Tapping one opens the post view, stepping through Picks.
* **At launch:** newest first within the chosen genres, with the Picks tray on top.
* **After launch, the fair first look.** Turn it on once there are enough members for the numbers to mean something:
  1. Every new post goes to a small group of members who chose its genre.
  2. If they linger, it reaches more people. The strongest go to the founder for Picks.
  3. Signals: time on the photo, opening it full size, zooming in, swiping to the end of a carousel, and saves. Likes count least. Every signal stays private.
  4. Never rank for time spent. The aim is good work seen fairly, and then the feed ends.
  5. Now and then, a post from outside your genres, labelled "Outside your usual".
  6. Photographers get private insights, such as which frame people stopped on.
* **Weekly theme:** we set one each week (for example "One lens only"), with Picks from it at the end of the week.
* Following and Friends never use any of this. They stay newest first.

#### Viewing mode

* Opens when you tap a photo in the feed, at that photo. Full screen and black, one post per screen. Swipe up for the next post, and sideways for the next photo in a carousel.
* Nothing sits on the photo except a close button and the "1/3" counter. Tap to show the name, caption, time and camera, and tap again to hide them.
* It uses the current tab's posts and ends with "You're all caught up".
* On the web: Escape closes, up and down move between posts, left and right move between photos.

### 5.3 Post menu (three dots)

A sheet headed "About this photo":

* Name · Photo k of n · date.
* Verification callout when verified ("Verified with RAW" or "Content Credentials"), with the score or signer.
* Camera card: camera, RAW or JPEG badge, lens, date, then ISO, focal length, aperture and shutter speed.
* Lighting notes, the checks line, and a link to the monograph when there is one.

Rows, depending on who is looking: View full size, Edit (own), Add to Picks or Remove from Picks (founder and admin), Follow or Unfollow, View profile, Report (others' posts), Block (others), Delete (own, or staff; red, with a confirm).

### 5.4 Post view

* Full screen photo. Swipe between photos, then between posts.
* Loupe: pinch or double tap loads the 3200 px image through a signed link and allows panning.
* Details below on phones, in a side panel on wide screens: header, caption, likes, verification, camera card, photo checks, details list and comments.
* Keyboard on the web: arrows move between photos, J and K between posts, L opens the loupe, Esc closes.

### 5.5 Comments

* A sheet with the caption at the top, then comments. Each shows the avatar, name and short time ("2h") on one line, the text below, then Delete or Report.
* The photographer can delete any comment on their own post (`hide_comment`).
* Input: your avatar, "Add a comment for <name>" ("Add a comment" on your own post), and Post. Enter posts on keyboards; Shift and Enter adds a new line.

### 5.6 Create (composer)

1. Create opens the system photo picker for up to 10 photos, in the order chosen.
2. The photos are prepared on the device (section 6). Files that can't be used are left out with a plain reason: video, GIF, under 1080 px, a RAW file, or marked as fully AI generated. These messages are already written in the prototype.
3. Strip of previews: remove button on each, an add tile while under 10, and a count ("3 photos, swipe to see all").
4. Caption field with your avatar.
5. Rows: Location, Series (suggests your existing series), Genre, Lighting, White border switch, AI label switch. The AI label is on and locked when the files carry AI edit markers.
6. Verify with RAW: choose RAW files. The device pairs each one to a photo and shows the result for each file (section 7).
7. Fine print: "Sharing confirms these are your own photographs. Location and serial data are removed from the files, and your name and copyright are written into them."
8. Share: uploads with progress and retry, then `publish_post`. If you have already posted today: "You can post again in 6h. Share your best frames, not the whole shoot."

### 5.7 Edit info

A sheet with Cancel, "Edit info" and Done, using the same rows as Create. The AI label can't be turned off when it came from the files.

### 5.8 Search

* Search field, then tabs: Posts, Photographers, Monographs.
* **Posts:** genre chips and a mosaic grid with tall tiles only where enough posts follow, so the grid has no holes. Search matches captions, hashtags and camera models.
* **Photographers:** search by name, handle and location; an "Open to commissions" filter; follow buttons; Invite photographers for staff.
* **Monographs:** search by series title or photographer; monograph cards.

### 5.9 Reading room (monograph)

Cover, title, photographer and years, the foreword (the photographer can write and edit it), then the plates. Pacing: similar verticals pair up, other verticals sit inset, and landscapes alternate between full bleed and inset. Tapping a plate opens the post view.

### 5.10 Profile

* Instagram layout: avatar, name with a Founder pill when it applies, posts, followers and following counts, bio, location and website.
* If open to commissions: an "Open to commissions" tag under the bio.
* Buttons: Edit profile and Share profile (own), or Follow and Contact (others). Contact opens a sheet with the website and, when open to commissions, the enquiries email with a copy button. Hide Contact when there is neither. There is no messaging.
* Highlights row: a circle for each monograph, cover photo inside and title below. Tapping one opens the reading room.
* Tabs: grid, and Saved (own only).
* Grid: square tiles, three across, edge to edge with 2 pt gaps and no rounded corners. Photos fill the square, centred. A stack icon at top right marks posts with more than one photo, and a small RAW mark at bottom left marks verified posts.

### 5.11 Edit profile

A sheet with Cancel, "Edit profile" and Done. The photo sits at the top with "Change profile photo" (or "Add profile photo"); tapping the photo also changes it. Rows: Name, Handle, Location, What you shoot (up to three chips), Bio ("Add a bio"), Website (https only), and the Open to commissions switch with an enquiries email.

### 5.12 Activity (new)

* Grouped into Today, This week and Earlier.
* Likes are grouped ("Sam and 3 others liked your post"). Also comments, follows (with Follow back) and Picks ("Your post was added to Picks").
* Tapping an item opens the post or profile. Items are marked read when the screen opens.

### 5.13 Settings (new)

* Keep your account (link Apple, Google or email), Handle.
* Your feed: the genres Everyone shows.
* Notifications: switches for likes, comments, follows and Picks.
* Public profile page on the website (on by default) and Blocked accounts.
* Appearance: System, Light or Dark.
* Community guidelines, Terms, Privacy, Report a problem, Contact.
* Download my data, Delete account and Sign out.

### 5.14 Admin (website, staff only)

* Reports queue with the item, the reason, the history and these actions: dismiss, remove the post, hide the comment, suspend the member.
* Held posts from screening: approve or remove.
* Members: search, suspend or restore.
* Picks.
* Invites: create a code, set uses and expiry, copy the link.
* Settings: Sign ups open, Require screening.
* Audit log.

### 5.15 Website

* Landing page with app store badges.
* `/@handle`: public profile with the grid in display size images, when the member's public page is on.
* `/p/<id>`: the post, with Open Graph tags. The preview image is the 1600 px display version, the title is the photographer's name and the description is the start of the caption.
* The header shows the wordmark, not the logo.
* "Open in Lightstack" buttons, plus the legal pages.
* Signed out visitors can view but not like or comment.

## 6. Photos: processing, storage and protection

### On the device

Port the prototype's pipeline from `design/prototype/index.html` (`prepFrame`, `shrink`, `fit`, `headBytes`, `readMeta`, `rightsSeg`, `withRights`) into `packages/core`, then adapt the decoding to native image APIs.

* **Accepted:** JPEG, PNG, HEIC and HEIF, WebP, AVIF, up to 120 MB each, at least 1080 px on the long edge.
* **Three sizes,** all with the long edge at most:
  * large: 3200 px at quality 0.92
  * display: 1600 px at quality 0.88
  * thumb: 800 px at quality 0.82
* **Colour:** keep Display P3 where the device supports it; otherwise sRGB.
* **Metadata:** strip everything, then write EXIF Artist and Copyright ("Copyright <year> <name>. All rights reserved."), replacing any Exif block the encoder added, so each file has exactly one.
* **Kept as data, not in the file:** camera, lens, date taken, ISO, focal length, aperture and shutter speed, plus a blurhash for the loading placeholder.
* **Never kept:** GPS and serial numbers.

### Storage

| Bucket | Visibility | Holds |
|---|---|---|
| `photos` | Public, through the CDN | Display and thumb sizes |
| `large` | Private | 3200 px images, shown through signed links that last one hour |
| `avatars` | Public | Profile photos at 400 px |
| `incoming` | Private | RAW files, originals with Content Credentials and metadata blocks waiting for checks. Deleted by the job straight after |

Every member writes only inside a folder named with their user id (storage policies in the migration).

### Protection

* No save, copy or share menu on photos in the app.
* On the web, keep the prototype's protections: photos aren't hit targets, there's no context menu or dragging, and printing and the save and print shortcuts are blocked.
* Full size images only through short lived signed links.
* Copyright written into every file.
* Be honest in copy and support answers: no app or website can stop a screenshot.

## 7. Trust: verification, AI checks and screening

### Content Credentials (strongest)

1. On the device, detect a C2PA manifest in the original file. The prototype's `readMeta` sets `cr`.
2. If one is there, upload the original to `incoming/<uid>/c2pa/<photoId>`.
3. The verify job validates it with `@contentauth/c2pa-node` (Node 22): signature, trust list and hash binding.
4. If it is a valid camera capture, set `verification = 'content_credentials'` and save a short summary (signer, camera, date) in `credentials`.
5. Delete the original.

### RAW match

1. The check on the device gives instant feedback. Port `pickRaws` and the matcher (`scoreRaw`, `matchScore` and the RAW parsers in the prototype) to `packages/core`.
2. On publish, upload each matched RAW to `incoming/<uid>/raw/<photoId>` as a resumable upload, and set the photo to `pending`.
3. The verify job:
   1. Parses the RAW container (CR2, CR3, NEF, ARW, RAF, ORF, RW2, DNG, PEF).
   2. Extracts the embedded preview and the camera data.
   3. Checks the camera and capture time against the photo.
   4. Computes the structure match against the display image.
   5. At 0.65 or higher, it sets `verification = 'raw'`, `raw_score`, and `raw_hash` (the RAW file's `SHA-256` hash).
   6. Deletes the RAW.
4. A failure sets `failed` and tells the member why in plain words.
5. Decode the sensor data too, not only the embedded preview. Check the RAW holds real sensor data at the camera's resolution and that it matches the display image. A RAW built around a JPEG must fail.

### RAW challenge (phase 2)

Private flagging, settled by the photographer's own RAW.

1. Members flag a post from the post menu: AI generated, unlabelled AI edit, or not their work. Nothing shows on the post.
2. Reports are weighted by the reporter's record. Reports from members whose past reports held up count more, and so do RAW verified members. Members who keep flagging photos that pass are slowed down, then ignored.
3. When the weighted flags pass a threshold, or a moderator decides, the photographer gets a private request with the reason and a 7 day deadline: verify against the RAW, or turn on the AI label.
4. Verifying uses the same upload, match and delete as posting (above). The server decides, never the phone.
5. A match clears the flags and shields the post from further AI reports. "Not their work" reports still go to a moderator.
6. Film and JPEG only shooters can send a photo of the negative or the camera screen privately to the moderation queue.
7. No reply by the deadline, or a failed check, removes the post. The photographer is told why and can appeal. Quiet means private, never unannounced.
8. A RAW match is strong evidence, not proof. Anyone can build a RAW file around a JPEG, so keep a moderator on "not their work" claims and repeat cases.
5. Measured on the prototype: unrelated photos scored 0.20 to 0.39, and real matches without camera data scored 0.72 to 0.98. Keep 0.65 and log every score so the threshold can be tuned with real data.
6. Members can share before verification finishes. The badge appears when the job completes.

### AI checks

1. Port `readMeta` and its rules exactly. It reads Content Credentials, the IPTC digital source type, TIFF Software, XMP CreatorTool and softwareAgent history, the EXIF user comment, and PNG text chunks (tEXt, iTXt, zTXt), including chunks after the image data.
2. Rules:
   * A file declared fully generated is refused, unless it is a camera capture with AI parts composited in.
   * Generation settings, or a known generator with no camera data, is refused.
   * AI edit markers set the label automatically and lock it on.
3. The server checks again. The device uploads each original's first 2 MB, plus any PNG text chunks after the image data, as `incoming/<uid>/meta/<photoId>.bin`. A job runs `readMeta` again, upgrades the label or holds the post, and deletes the file.
4. Members can also declare AI edits themselves.

### Screening

1. `publish_post` sets `screening` while "Require screening" is on.
2. The `screen` function sends the display image to the image moderation API. If nudity, sexual content or graphic violence scores above the threshold, the post becomes `held`. The member sees "Under review" and staff are alerted. Otherwise it goes `live`. Target: under 10 seconds.
3. Choose the provider by testing on 200 sample photos, including fine art portraits, to keep false holds low. Held posts are reviewed, never auto deleted.

## 8. Rules the server enforces

All of these are in `supabase/migrations/20261215000000_init.sql` and covered by `supabase/tests/rls.test.mjs` (51 checks, all passing).

| Rule | How |
|---|---|
| Post times come from the server | Trigger sets `created_at` |
| Spam guard: 20 posts in 24 hours, founder exempt | Trigger refuses the 21st (`post_limit`) |
| Feed choices | `feed_prefs` is private to its member; the tab and genres are checked |
| Up to 10 photos, sizes in range | Constraints, plus `publish_post` checks positions |
| Like, comment and photo counts | Triggers; members can't edit them |
| Verification results | Only the service role can set them |
| Roles (founder, admin, moderator) | Only the service role can grant them |
| Age gate | `join_lightstack` requires `age_ok` |
| Comment flood | 10 a minute |
| Report flood | 30 a day |
| Blocks | Hide both ways and end follows |
| Picks | Founder and admin only |
| Removed comments | The photographer hides them from their own post for everyone |
| Saves | Private; the photographer sees only the count |
| Website links | https only |
| Suspended members | Disappear and can't write |
| Staff actions | Audit logged |
| Storage | Each member writes only to their own folder; bucket size and type limits |

Also turn on: Turnstile on anonymous sign in, Supabase auth rate limits, and leaked password protection if passwords are ever enabled.

## 9. Data

The migration is the reference. Main tables:

* `profiles`, `account_private` (country and age, private), `user_roles`, `app_settings`, `invites`
* `posts`, `photos`, `likes`, `saves`, `comments`, `picks`, `monograph_notes`
* `follows`, `blocks`, `notifications`, `push_tokens`, `reports`, `audit_log`, `feed_prefs`

Query notes:

* **Everyone feed:** live posts, newest first, paged by `created_at` (keyset, not offset), with photos and author embedded, filtered to the member's genres when they chose any.
* **Following:** the same, filtered to authors the viewer follows plus their own posts.
* **Friends:** the same, filtered to mutual follows plus their own posts.
* **Picks tray:** join `picks`, ordered by `picked_at`.
* **Monographs:** group live posts by author and `series_key`. Three or more photos make a monograph, read in posting order. The title and foreword come from `monograph_notes`.
* **Search:** the full text index on captions, `tags` for hashtags, and trigram indexes on names and handles.
* **Realtime:** new live posts (for the "New posts" pill), comments in an open sheet, likes on visible posts, and notifications for the badge.

Every schema change is a new migration with tests. Never edit a migration that has run in production.

## 10. Notifications

1. Database triggers create notification rows (already in the migration).
2. A database webhook calls the `push` function, which sends through the Expo push service.
3. It respects each member's switches, groups likes within 10 minutes, keeps the badge count, and deep links to the post or profile.
4. No marketing notifications.

## 11. Safety, moderation and the law

### Community guidelines (summary for the published page)

* Post only your own photographs.
* No nudity.
* No harassment.
* AI edits must be labelled, and fully generated images are not allowed.
* No spam.
* Breaking the rules can lead to removal and suspension.

### Reporting and moderation

* Report posts, comments and profiles. Reasons: spam, nudity, harassment, not their work, AI generated, unlabelled AI edit, illegal, under 16, other.
* AI and "not their work" reports follow the RAW challenge in section 7.
* Staff aim to review within 24 hours.
* Illegal content is removed immediately, kept for the authorities and reported as the law requires. Take legal advice on the exact obligations.

### Australia: social media minimum age

* Because like counts are shown, treat Lightstack as an age restricted social media platform. It must take reasonable steps to stop Australians under 16 having accounts. Penalties reach A$109.2 million.
* Use a layered approach: age estimation first, with another method offered.
* Never require government ID or Digital ID as the only way to prove age.
* Use age data only for the check. Keep only the result, method and date.
* Act on signals of under 16 users, including reports with the reason "under 16".
* Keep records of the steps taken.
* A lawyer must sign this off before public launch.

### Digital duty of care

Passed November 2026 and expected to apply from December 2027. Small businesses are not exempt. Write the risk assessment during phase 3 and review it yearly. Include the Everyone feed and, once it is on, the fair first look.

### Privacy

* A privacy policy and collection notices written for the Australian Privacy Principles.
* Data stored in Sydney.
* Collect only what's needed. Deletion and export are built in.

### Copyright

* A takedown contact and process, and a repeat infringer policy.
* "Not their work" reports go to the top of the queue.

### App stores

**Apple:**
* Filtering, reporting, blocking and a contact for user generated content (guideline 1.2).
* Sign in with Apple (4.8).
* Account deletion in the app (5.1.1(v)).
* Accurate privacy labels and age rating.

**Google Play:** the user generated content policy and the data safety form.

## 12. Design

* **Tokens:** `design/tokens.md` (colours for light and dark, radii, spacing, type sizes) taken from the prototype CSS.
* **Brand:** the script wordmark (`design/brand/wordmark.svg`, traced from the founder's artwork) leads in the top bar, the side bar, the join screen and the website header. The round aperture logo with the orange dot (#FF4A00) is only the app icon, the favicon and the Picks avatar in Activity. Before launch, have the wordmark redrawn as a clean vector by a lettering designer.
* **Colour:**
  * Hearts are red (#ff3040) when liked.
  * Links and active dots are blue (#0095f6).
  * The verified seal is orange. Orange is only for verification, never for likes or the active tab.
* **Icons:** one set with one stroke weight: the prototype's stroke icons, 1.9 on a 24 grid, through `react-native-svg`. The tab bar and the post actions are both 24 pt.
* **Motion:** sheets rise in 0.34 s with an ease out curve. The heart pops on like. The burst shows on double tap. Respect Reduce Motion.
* **Haptics:** light on like, success on share.
* **Accessibility:**
  * Every control has the label the prototype gives it (see its aria labels).
  * Dynamic Type to XL.
  * WCAG AA contrast.
  * 44 pt touch targets.
  * Focus moves into sheets and back to what opened them.
* **Copy:** the prototype's strings are the baseline. Plain words, sentence case, no dashes, no exclamation marks in system messages.

## 13. Quality bar

* **Speed:**
  * Cold start under 2 s on an iPhone 12.
  * Feed scrolls at 60 fps with FlashList and `expo-image` caching.
  * First photo shows under 1 s on 4G with a warm CDN.
  * Ten photos prepared under 4 s on an iPhone 13.
* **Tests:**
  * `packages/core` unit tests use the prototype's fixtures (normal exports, black and white conversions, crops, AI marked files, PNG generation settings, RAW files).
  * Database tests: `supabase/tests`, ported to pgTAP.
  * Maestro flows on iOS and Android: join, post, like, comment, report, block, delete account.
  * Playwright for the website and admin.
* **Monitoring:** Sentry in the apps, site and verify job. Uptime checks. Alerts to the founder's email.
* **Security:**
  * No service key in any app bundle.
  * Row level security tests in CI.
  * Dependency audit in CI.
  * An external penetration test before public launch.
* **Backups:** Supabase daily backups. One restore drill before launch.
* **Releases:** EAS channels for staging and production. Store builds through EAS Submit. Over the air updates only for JavaScript fixes.

## 14. Build phases and exit checks

### Phase 0: Foundations

* Repo, workspaces, lint, typecheck and CI.
* Supabase staging project with the migration applied.
* Expo app shell with navigation and tokens.
* Next.js site shell.

**Exit:** CI green. The row level security tests pass against staging. The app runs on an iPhone, an Android phone and the web.

### Phase 1: Core app, private beta

* Joining by invite link: anonymous session, onboarding, age step stubbed for staging.
* Every screen in section 5 except Admin and Settings extras. Activity is in from the start because it has a tab; push notifications come in phase 2.
* Photo pipeline, uploads, likes, comments, saves, follows, Picks, monographs, search and profile.
* Feed tabs with Friends, genre chips, the Picks tray and viewing mode.

**Exit:** every prototype flow works on all three platforms. TestFlight, Play internal testing and the web build are shared with 10 to 30 invited photographers.

### Phase 2: Trust and safety

* Verify job (RAW and Content Credentials), the server AI check and screening.
* Report and block, the RAW challenge, admin dashboard and push notifications.
* Delete account, download data, Turnstile and Sentry.

**Exit:** an abuse test pass. None of the earlier review's findings can be reproduced: fake verification, pinned future posts, giant sizes, founder spoofing or comment floods.

### Phase 3: Launch readiness

* The real age assurance provider for Australia.
* Legal pages, published guidelines and the takedown process.
* Store listings and review notes, plus the public website pages with previews.
* Performance and accessibility audit, penetration test and restore drill.
* Digital duty of care risk assessment.

**Exit:** App Store and Google Play approval, a lawyer's sign off on the age approach and legal pages, and "Sign ups open" switched on.

### After launch

* The fair first look in Everyone, private insights for photographers, and weekly themes (section 5.2).

## 15. Accounts and running costs

Owned by the founder or the company, never by a contractor.

| Service | Cost (USD) |
|---|---|
| Supabase Pro | $25 a month |
| Vercel Pro | $20 a month per member (Hobby is for non commercial use) |
| Expo EAS | Free tier (limited builds) or Starter $19 a month |
| Apple Developer Program | $99 a year; enrol as an organisation with a DUNS number |
| Google Play | $25 one time |
| Age assurance, image moderation | Pay per use |
| Sentry, PostHog | Free tiers to start |
| Domain | Yearly fee |

Expect about US$45 to $65 a month before usage, plus the yearly store fees.

## 16. Open questions

* Domain name.
* Handle changes: allowed, and how often?
* Messaging between members (not in version 1).
* Launch countries (Australia first?).
* A paid tier later (larger loupe, portfolio themes, analytics).
