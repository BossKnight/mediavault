# MediaVault

Keep your movies, TV shows, games, books, comics, and manga in one vault. Search TMDB, RAWG, IGDB,
Open Library, and VerseDB to add titles — or scan a barcode — then record your copies, rating, and notes.

## Features

- **Vault** — movies, TV shows, games, books, comics, and manga, each with your rating, notes,
  and copies (format or platform, edition, seasons owned).
- **Wishlist** — track what you want to own separately from what you already do, on its own
  page; move an item to your vault from its detail view whenever you pick it up.
- **Comics** — single issues and graphic novels in one section, with creators, main characters and key facts
  (first appearances, cameos, deaths, origins, iconic covers).
- **Barcode / ISBN scanning** — scan a book's ISBN, or a movie/TV/game/comic's barcode, with your
  phone or webcam (or just type the number in) to add it without searching by title. **Add item** offers
  this on phones and tablets only; on a computer, use **Scan barcodes** in the vault.

## Stack

- **Frontend / backend:** Next.js (App Router, TypeScript), Tailwind CSS
- **Database:** PostgreSQL via Prisma
- **Auth:** NextAuth (Auth.js) with email/password credentials
- **External metadata:** [TMDB](https://www.themoviedb.org/documentation/api) (movies & TV),
  [RAWG](https://rawg.io/apidocs) and [IGDB](https://api-docs.igdb.com) (games), [Open Library](https://openlibrary.org/developers/api)
  (books), [VerseDB](https://versedb.com) (comics and manga), [IMDb](https://data.imdb.com/non-commercial-datasets) (ratings, cast and crew) and the
  [LaunchBox Games Database](https://gamesdb.launchbox-app.com) (game boxes). Barcode scanning also draws on [UPCitemdb](https://www.upcitemdb.com/wp/docs/main/)
  (movie/TV/game UPCs) and [Google Books](https://developers.google.com/books) (backfills a
  book's cover or description when Open Library is missing one).

## Getting started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in the values:

   ```bash
   cp .env.example .env
   ```

   - `DATABASE_URL` — a PostgreSQL connection string
   - `NEXTAUTH_SECRET` — generate with `openssl rand -base64 32`
   - `TMDB_API_KEY` — a free v3 API key from [TMDB](https://www.themoviedb.org/settings/api)
   - `RAWG_API_KEY` — a free key from [RAWG](https://rawg.io/apidocs)
   - `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET` *(optional)* — a free [Twitch app](https://dev.twitch.tv/console/apps),
     for game box covers, Japanese releases and games RAWG lacks. Without it, games
     show RAWG's promo art
   - `VERSEDB_API_KEY` — a free key from a [VerseDB](https://versedb.com) account, for comics and manga
   - `GOOGLE_BOOKS_API_KEY` *(optional)* — a free [Google Books](https://console.cloud.google.com/apis/library/books.googleapis.com)
     key, which fills in covers, plots and other details Open Library is missing for an ISBN. Google
     refuses requests without one. Books themselves need no key (Open Library), and neither does
     UPCitemdb's free trial tier that powers movie/TV/game barcode lookups.
   - `OPEN_LIBRARY_CONTACT` *(optional)*: an email address sent to Open Library with each book lookup.
     It allows 3 requests a second instead of 1 to apps that give one
   - `BLOB_READ_WRITE_TOKEN` *(optional)* — the token of a private [Vercel Blob](https://vercel.com/docs/vercel-blob)
     store, for your own photos. Without it, saving a photo says storage isn't set up

3. Apply the database schema:

   ```bash
   npm run prisma:migrate
   ```

4. (Optional) Seed a demo account:

   ```bash
   npm run prisma:seed
   ```

5. Start the dev server:

   ```bash
   npm run dev
   ```

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm run typecheck` | Type-check with `tsc` |
| `npm run lint` | Lint with ESLint |
| `npm test` | Run the tests that need no database |
| `npm run test:db` | Run the database tests (see [Database tests](#database-tests)) |
| `npm run test:e2e` | Run the main flows in a real browser (see [Browser tests](#browser-tests)) |
| `npm run check:size` | Check how much JavaScript the vault downloads (see [Page size check](#page-size-check)) |
| `npm run check:functions` | Check how large the server functions are (see [Function size check](#function-size-check)) |
| `npm run prisma:migrate` | Apply migrations in development (and create new ones) |
| `npm run prisma:deploy` | Apply migrations in production |
| `npm run prisma:studio` | Browse the database |

## Database tests

Tests named `*.db.test.ts` run real queries against Postgres. CI uses version 18, the same as
the hosted database. Set `TEST_DATABASE_URL` in `.env` to a database whose name ends in `_test`,
then run them:

```bash
npm run test:db
```

The run creates the database if it doesn't exist, applies the migrations, and empties every table
before each test. It refuses any other database name, so it can't wipe your development data.

## Browser tests

The tests in `tests/e2e/` run in Chrome against the running app. They sign in, add a title, edit a
copy and sign out at desktop width, and scan barcodes and import a list at both phone and desktop
widths. Seed the demo account, start the production build with `npm run build && npm start`,
then run this in a second terminal:

```bash
npm run test:e2e
```

They remove what they add. Set `CHROME_PATH` if Chrome isn't installed in its usual place. Signing
in is limited to 10 times in 15 minutes and 20 times an hour, and each run signs in four times. That
allows two runs in 15 minutes and five an hour.

Title and barcode lookups get fixed answers, so run the app without `TMDB_API_KEY`: with it, saving
asks TMDB about the made-up movies and is refused. Chrome plays a drawn barcode as its camera, and
the app's backup reader reads it. The reader built into Chrome on Android can only be tried on a
phone.

## Page size check

CI fails when a first visit to the vault downloads more JavaScript than the limit in
`scripts/vault-size-report.ts`. To run it yourself, seed the demo account, start the production
build with `npm run build && npm start`, then run this in a second terminal:

```bash
npm run check:size
```

It needs Chrome. Set `CHROME_PATH` if `google-chrome` isn't on your path. To accept a larger page
on purpose, raise the limit in the same pull request and say why.

## Function size check

Vercel stores the server functions of every deployment it keeps, and the free plan has a storage
limit. CI fails when a page or API route needs more files than the limit in
`scripts/function-size-report.ts`. To run it yourself after `npm run build`:

```bash
npm run check:functions
```

## Project structure

- `app/` — routes, layouts, and API route handlers
- `features/` — feature-specific components (catalog and item details, scanning,
  importing, auth forms, What's new, shared navigation)
- `components/ui/` — shared, reusable UI primitives
- `lib/` — utilities, Prisma client, auth config, and the external API service layer
- `types/` — shared TypeScript types
- `scripts/` — the page size check that CI runs
- `prisma/` — database schema, migrations and seed script

## Copies

Each vault entry holds the copies owned, in the `Copy` table: a format or platform, an optional
edition, and for a TV show, the seasons that copy holds. A movie on Blu-Ray (Collector's Edition)
and 4K UHD (Anniversary Edition) is one entry with two copies, as is a show with season 4 on
Blu-Ray and season 5 on DVD. An entry's formats and seasons owned are worked out from its copies
(`lib/copies.ts`). A game's copy also has its region, completeness, box and manual.

Copies are edited in an item's dialog, and recorded when adding it. Adding a title that's already
in the vault offers to add another copy to it.

Entries saved before copies existed keep their older `platforms` / `platform` / `ownedSeasons` /
`completeSeries` values, which are read as copies until the entry's copies are next saved; that
writes real copies and clears the older fields. One case can't be read exactly: a show with seasons
recorded and several formats, where there's no telling which copy holds which seasons. Those
seasons go on the first copy, and the entry is flagged (`seasonsNeedReview`): its dialog asks the
user to check them, and saving other fields leaves the flag in place.

## Migrations

Migrations are committed in `prisma/migrations`, starting from a baseline (`0_init`). A new database
gets everything from `npm run prisma:migrate` (development) or `npm run prisma:deploy` (production).

## Hosting

`vercel.json` sets the app up for [Vercel](https://vercel.com) with a
[Neon](https://neon.com) Postgres 18 database in AWS US West 2 (Oregon), next to the app's region
(`pdx1`). Only production deploys build. Each one builds the app, then applies new migrations, so
a failed build never touches the database. Migrations wait up to 30 seconds for a
sleeping database to wake up.

The app and its migrations refuse a database whose certificate can't be verified
(`lib/database-url.ts` and `vercel.json`). A database on your own machine is exempt.

Set these for the Production environment:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Neon's pooled connection string (its host contains `-pooler`) for the `mediavault_app` login (see [Database logins](#database-logins)) |
| `DATABASE_URL_UNPOOLED` | The direct connection string for the owner login as Neon gives it, ending in `?sslmode=require` or similar, used only for migrations |
| `NEXTAUTH_SECRET` | A new random value, not the development one |
| `SIGNUP_ALLOWED_EMAILS` | Emails allowed to create an account, separated by commas |
| `RESEND_API_KEY` | Sends password reset emails (see [Password reset](#password-reset)). Without it, resets are unavailable |
| `TMDB_API_KEY`, `RAWG_API_KEY` | As in development |
| `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET` | Optional, as in development |
| `VERSEDB_API_KEY` | As in development. Without it, comics and manga can't be searched or scanned |
| `GOOGLE_BOOKS_API_KEY` | Optional, as in development |
| `OPEN_LIBRARY_CONTACT` | Optional, as in development |
| `BLOB_READ_WRITE_TOKEN` or `BLOB_STORE_ID` | Added by Vercel when a Blob store is connected (see [Your own photos](#your-own-photos)) |
| `CRON_SECRET` | A new random value. Without it, the daily updates are refused |

Leave `NEXTAUTH_URL` unset on Vercel: NextAuth uses the address of each request instead, and
reset links use Vercel's production address (`VERCEL_PROJECT_PRODUCTION_URL`). On any other host, set it to the site's full `https://` address.

Sign-up is closed in production until `SIGNUP_ALLOWED_EMAILS` is set. Removing an email later
doesn't affect an account that already exists.

Don't run `npm run prisma:seed` against a hosted database. It creates an account with a published
password.

## Database logins

The app and its deploys use different logins. Deploys use the owner, since only a table's owner can
change it. The app uses `mediavault_app`, which can only read, add, edit and delete rows.
`scripts/app-login.sql` sets its permissions, including those on tables added later, and CI runs the
browser tests with them.

To set it up on a new Neon project, after the first migration:

1. As the owner, run `CREATE ROLE mediavault_app NOLOGIN PASSWORD '<throwaway>';` and then
   `scripts/app-login.sql`. Use SQL for this: a role added in the Neon Console is an administrator.
2. In the Neon Console, reset the role's password, so the real one never appears in SQL.
3. As the owner, run `ALTER ROLE mediavault_app LOGIN;`.
4. Set `DATABASE_URL` to the role's pooled connection string and redeploy.

Permissions belong to one database. After restoring an export into a new one, run
`scripts/app-login.sql` there before pointing the app at it.

## Password reset

**Forgot password?** on the sign-in page emails a link that expires after 30 minutes and works
once. Changing the password also signs out every device. The link's token follows `#`, so it never
reaches the server's logs.

Sign-in attempts are limited by IP address, and by account for browsers that haven't signed in to
it before. A browser that has signed in or reset the password keeps its own limit, through the
`mediavault-device` cookie, so other people's attempts can't lock the owner out.

Emails go through [Resend](https://resend.com) from its shared `onboarding@resend.dev` address,
which only delivers to the email on the Resend account. That suits a single owner. To let other
people reset passwords, verify a domain in Resend and change the sender in `lib/reset-email.ts`.

## Importing a list

**Import a list** in the vault takes up to 500 titles at a time, from a CSV or text file or pasted text.
Put one title on each line, or start with a heading line that names any of these columns:

```csv
Title,Type,Format,Year,Edition,Seasons,Check
Alien,Movie,4K UHD,1979,,,
The Office,TV,DVD,,,1-3,
Halo 3,Game,Xbox 360,2007,,,yes
```

`yes` under Check holds a title for review. Importing the same list again adds nothing twice.

## Scanning a shelf

**Scan barcodes** in the vault saves each barcode as soon as the camera reads it, in the
`ScannedBarcode` table. Titles are looked up afterwards, one at a time, while the page is open.
UPCitemdb's free tier allows 6 disc and game lookups a minute and 100 a day, so a big shelf takes
several days: the scans wait until the page is next opened. A scan is deleted once its title is in
the vault.

Older paperbacks often have a UPC on the back instead of an ISBN. It names the publisher and price, and
the 5-digit add-on beside it is part of the ISBN. `lib/book-barcode.ts` joins the two using a table of
publishers, and the title found always has to be confirmed. The browser's own barcode reader leaves add-ons
out, so [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) reads them. It's about 0.4 MB, and only
downloads when a book's UPC is in view, or when the browser's reader has found nothing for about 2 seconds.
From then on it tries every frame the browser's reader can't read.

A book without a barcode has its ISBN, or an older 9-digit SBN, printed on the copyright page. Manga also has it
above the barcode. For both, **Read a printed ISBN** finds it with [tesseract-wasm](https://github.com/robertknight/tesseract-wasm), which runs in the
browser: no picture leaves the phone. Its engine and English data are about 4 MB, and only download when it's
turned on. A number counts once its check digit is right and two frames agree. Every other frame has a barcode's
bars painted out first (`features/catalog/hide-tall-shapes.ts`), since Tesseract skips text boxed in with them.

**Do I own it?** on the same page only answers whether a barcode is in the vault, and saves nothing
(`lib/ownership-check.ts`). Few copies have a barcode saved, so the rest are compared by title and year
(`lib/saved-titles.ts`), as Add item's results are. It spends the same daily lookups, up to 30 an hour.

## Title details

A title's shared details (name, cover, overview, genres, creator) come from its provider (TMDB,
RAWG, IGDB, Open Library or VerseDB), fetched by the server, not from what the browser sends. If the provider
can't be reached or isn't configured when a new title is added, the search result is used
instead, and only for that new title. A title is re-fetched when someone adds it after 30 days,
or on demand with **Refresh details** in its dialog (rate limited per user).

TMDB numbers movies and TV shows separately, so a title is identified by source, media type
and id (`@@unique([source, mediaType, externalId])`).

TMDB leaves adult movies and shows out of ordinary searches. MediaVault looks for them only when no
ordinary result has the title searched for, and labels them "Adult". An import or a scan never adds
one without asking.

## Title sort and movie series

Sorting by title skips a leading "The", "A" or "An", and compares numbers by value, so 3 Ninjas comes
before 10 Things I Hate About You. Movies in a series stay together, at the place
of the series' first film in the list: main films by release date, then spin-offs and crossovers, then remakes and reboots. The
series comes from TMDB's collections, with exceptions in `lib/movie-series.ts`. TMDB doesn't say which
film a remake is based on, so collections and films with the same name count as versions of one series,
the earliest first. A remake with a new name needs its series typed in the Edit form, such as
"Evil Dead (Reboot)". Books are grouped by the series typed in the Edit form. The Hobbit and The Lord of
the Rings are grouped without that (`lib/book-series.ts`).

TMDB has no collections for TV, so shows with the same title sort together, oldest first. Families whose
shows have different titles, such as Super Mario, are listed in `lib/tv-series.ts`. Shows that only share
a word are never grouped; the Edit form can set the series of any other show.

Stand-up shows sort under the comic's name in release order, with sets such as An Evening with Kevin
Smith kept together (`lib/stand-up.ts`). They are recognized by genre and by IMDb's cast, where the
comic plays "Self", so a new show may sort by its own title until the next daily update. Godzilla films run in
release order, which is also era order, with the Japanese films before the American ones,
Kong: Skull Island included (`lib/godzilla-series.ts`). Star Wars films run in
episode order, then the spin-offs (`lib/star-wars-series.ts`). An entry's Edit form
can change its series.

A sort title typed there wins over all of this: the entry is filed by exactly that text, out of its series
(`lib/sort-title.ts`), in the title sort and within a book's author. The comics' series sort ignores it. Titles added
later don't follow a sort title, so the built-in series rules stay. A place in the series is offered only on entries
that already have one, because gaps in those places can misplace the series' other titles.

## IMDb ratings, cast and crew

`vercel.json` runs `/api/cron/imdb` once a day (11:00 UTC). It reads IMDb's
[free data files](https://data.imdb.com/non-commercial-datasets), which allow personal,
non-commercial use only, and updates the movies and TV shows that someone owns or wants:

- **Ratings and votes:** every day.
- **Main cast and crew:** on Sundays, and on other days when a title has none and wasn't covered by
  the last read. These files are over 1 GB, so each run that reads them saves the titles IMDb had
  nobody for (`uncredited` in its `JobRun` summary), and those wait for the next read.

IMDb's files are matched by IMDb id, which comes from TMDB when a title is added. The update also
looks up ids for titles saved without one, and the series of movies saved without it, 500 per run.

To run it locally, set `CRON_SECRET` in `.env`, start the app, then:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/imdb
```

## Game box covers

RAWG only has promo art, so a game's cover comes from [IGDB](https://www.igdb.com) when it's added or
refreshed. Games are matched by title, and by release year when several share one. A game that can't
be matched keeps RAWG's art. `/api/cron/covers` looks again once a day (12:00 UTC) for up to 400 games
without a box cover, or whose series was never looked up. A game IGDB gives an error for is
skipped until the next run, and three errors in a row stop the run and record it as failed.

RAWG lists Pokémon versions sold separately as one game, such as "Pokémon X, Y".
`lib/external-apis/game-versions.ts` separates them, so each version is its own title with its own box
cover. When a new pair comes out, add RAWG's title for it there.

## Game boxes

A game shows the real box for the platform it's owned or wanted on, from the
[LaunchBox Games Database](https://gamesdb.launchbox-app.com). `/api/cron/boxes` looks for them once a day
(14:00 UTC). It reads LaunchBox's whole catalog (about 110 MB, no key needed), but only when a game was added or
changed since the last time, and on Sundays for new scans. A new game shows its IGDB cover until then.

- Boxes are matched by platform, title and release year, and saved in `GameBox`, up to 12 for each game and platform
- The North American box is shown, or the Japanese one for Famicom, Super Famicom and Japanese releases. Boxes from
  other regions are only offered under Edit > Choose box
- LaunchBox's names for platforms, and the shape of their boxes, are in `lib/game-boxes/platforms.ts`. Add new
  platforms there
- Vercel resizes each scan once, at one size (`lib/covers.ts`), to stay within its free 5,000 a month

## Game series

Games sort by series like movies. The series comes from IGDB's collections in the same request as the box
cover (`lib/external-apis/igdb-series.ts`), along with the date the game first came out, so a port sorts by its
original. Remakes go after the originals, and spin-off lines such as Mario Kart stay apart. Lines listed in
`lib/game-series.ts`, such as Forza Horizon and Dragon Quest Builders, follow their main series instead. Use Edit to correct one.

## Game search

Search, scan and import ask RAWG and IGDB together (`lib/external-apis/game-search.ts`). A game both have
is listed once, under its RAWG id. One that only IGDB has is stored with IGDB as its source.

A game sold under another title in Japan is listed twice, as "EarthBound" and "Mother 2". The Japanese
release's id is IGDB's followed by `:japan`, and its date, platforms and box come only from Japan's. Without
IGDB's keys, or while it's down, search uses RAWG alone.

## Items added by hand

When Add item can't find something, it can be added by hand (`lib/manual-item.ts`). Its source is `MANUAL`,
which no provider answers for, so Refresh details, the daily updates, scanning and import leave it alone. Its
id includes the user's, so nobody else can add it, and removing it from the vault deletes it.

## Your own photos

Photos added in Edit are cropped and shrunk in the browser, then kept in a **private** Vercel Blob store.
Create the store from the Vercel project's Storage tab with access set to Private, which can't be changed
later, and connect it to the project before deploying. `/api/images/[id]` serves a photo to its owner only.

Location and camera details never reach the store: cropping redraws the picture, and the server removes
any left (`lib/jpeg.ts`). Going over Blob's free limits locks the store for 30 days, so uploads stop at
900 MB in total (`lib/photo-storage.ts`) and 900 every 30 days (`lib/rate-limit.ts`). The weekly database
export doesn't include the picture files.

## Missing details

Some titles are added without a date, cover, plot or genre. `/api/cron/details` looks for them once a day
(13:00 UTC), from the title's own provider first, and only fills blanks:

- **Books, comics and manga:** authors too. Books and comics are then looked up by ISBN from
  VerseDB (comics), Open Library and Google Books, never by title. One without an ISBN uses the one on a
  scanned copy.
- **Games:** then from IGDB, matched like box covers. Separate versions of one RAWG game skip this.
- **Movies and TV shows:** only from TMDB.

Each title is tried on its first three days, then every 30 days.

Movies and TV shows also get their studio, duration, audience rating and backdrop here. They go first, 20 at a
time. Ones saved before those were kept don't wait for their day, and a show is checked every 30 days in case it has ended.

## Cast and crew photos

`/api/cron/people` asks TMDB once a day (15:00 UTC) for photos of the people in movie and TV credits, matched by
IMDb id. Only the photo's path is stored. Someone without a photo is asked about again after 30 days, and everyone
else after 150, because TMDB's terms allow keeping its data for six months at most.

## Seasons and episodes

`/api/cron/episodes` asks TMDB once a day (16:00 UTC) for the seasons and episodes of TV shows someone owns or
wants. A show is asked about again after a week while more may come, and after 150 days once it has ended. A new
show doesn't wait for the daily run: opening its details looks it up, and so does refreshing it.

TMDB keeps some shows, mostly anime, as one long season. When someone owns a season TMDB doesn't list, the show is
split by TMDB's alternate order of type Production, if one has that season (`lib/split-seasons.ts`).

A user's ratings of seasons and episodes, and corrections to them, are kept apart from TMDB's details, in
`SeasonEdit` and `EpisodeEdit`. An update never deletes a season or episode that has one, even when TMDB drops it.

## Daily update history

Each run of the six daily updates adds a row to the `JobRun` table when it starts, and fills in when
it finished, whether it worked and what it counted. A row with no finish time after five minutes was cut
off. Rows are deleted after 90 days. If the row can't be written, the update still runs
(`lib/job-runs.ts`).

## Rate limiting

Sign-up, sign-in, password resets, barcode lookups, and title refreshes are rate limited (see
`lib/rate-limit.ts`). Counts live in the `RateLimit` table, so they're shared across every app
instance.

Sign-up, sign-in and password reset limits are per client IP, read from the last `X-Forwarded-For` entry. Run
the app behind a reverse proxy or host (Vercel, nginx, Caddy) that sets that header: without
one, clients can send any value and sidestep the per-IP limits. The daily episode job deletes IP
addresses more than a day old.
