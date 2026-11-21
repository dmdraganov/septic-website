# Septic company website

## Stack

### Base

- NextJS
- Drizzle ORM
- TailwindCSS

### Persistence

- PostgreSQL
- Redis

Set `REDIS_HOST`, `REDIS_PORT`, and a non-empty `REDIS_PASSWORD` in `.env`.
For local development, use `REDIS_HOST=127.0.0.1` and run
`docker compose -f compose.yml -f compose.dev.yml up -d redis`.
In production, use `REDIS_HOST=redis` for an app on the same Docker network.

### Public request and sign-in limits

Set `TRUSTED_CLIENT_IP_HEADER` to a header your ingress overwrites with a single
client IP on every request. Restrict direct access to the app origin so callers
cannot set this header themselves. The app groups IPv6 addresses by `/64`.
With no trusted IP, global limits still apply and sign-in uses an email-only
limit.

The request form accepts up to 8 KiB of JSON within five seconds. Redis limits
submissions to 60 per minute across the app and five per minute per trusted IP.

### Public AI endpoints

The chat and draft endpoints share a Redis limit of 60 requests per minute
and 8 concurrent requests, with up to 2 per IP bucket and 1 per session.
Chat allows 8 requests per browser session and 12 per IP bucket per minute.
Draft generation allows 3 per session and 4 per IP bucket per minute.
IPv6 addresses are grouped by `/64`.

Chat and draft generation use the same `TRUSTED_CLIENT_IP_HEADER` setting as
requests and sign-in. With no trusted IP, AI requests share one IP bucket.
Keep the same Redis instance and AI key across replicas so they share limits
and recognize session cookies.

`AI_DAILY_TOKEN_LIMIT` and `AI_MONTHLY_TOKEN_LIMIT` default to 1,000,000 and
10,000,000 tokens across both endpoints. The counters reset at midnight UTC
and the start of each UTC month. The app reserves a UTF-8 size estimate plus
the output cap before each model step and reconciles it against the provider's
usage when available. Without usage, the reservation counts towards the quota.
Use provider billing controls for a monetary spending cap.

### Linting and formatting

- ESLint
- Prettier

## Source structure

- `src/app` — Next.js App Router routes, page composition, metadata, and
  application providers. Each `page.tsx` composes presentation widgets and reusable
  layouts directly. Simple containers and grids may be declared in a page; a
  layout is extracted only when it is reusable or sufficiently complex.
- `src/modules/<module>/presentation` — module UI, styles, and presentation data:
  `products`, `reviews`, `requests`, `services`, and `ai`.
- `src/shared/presentation` — shared layout, forms, dialogs, navigation, and styles.

Presentation files are grouped by type. A folder is created only when it has
files:

- `components` — focused UI parts, such as cards, buttons, fields, and navigation.
- `widgets` — complete interface blocks, such as a gallery, carousel, form,
  header, footer, or page section.
- `layouts` — reusable wrappers that arrange page content.
- `hooks` — React hooks and UI state management.
- `providers` — components that provide shared UI state.
- `model` — presentation types, contexts, and initial state.
- `data` — display data, choices, and navigation configuration.
- `lib` — formatting, validation, and other non-React helpers.
- `styles` — CSS, with `index.css` as the stylesheet entry point.

For example, products keep cards in `components`, complete product sections in
`widgets`, and product types in `model`. Page composition lives in `src/app`
route files; there are no separate page folders. Requests separate their
form widget, provider, context, hook, and validation into the corresponding
folders. Shared form and navigation controls are grouped within `components`;
the legal document wrapper lives in `documents/presentation/layouts`.

The chat retains its `ai/presentation/assistant-chat` boundary with the same
type-based folders inside it. Its `index.ts` exposes the provider and opening
hook without exposing the internal controller. Import concrete files directly:
use relative imports within one presentation layer and `@/` imports across
module boundaries.

App Router files use the standard Next.js names: `page.tsx`, `layout.tsx`,
`not-found.tsx`, and `route.ts`. No custom `pageExtensions` setting is needed.

## Search indexing

Set `APP_BASE_URL` to the public site origin (for example, `https://example.ru`)
at both build time and runtime on the public production deployment.
The prerendered pages use it for canonical URLs. `/robots.txt` links to
`/sitemap.xml`, which lists public pages and currently published, non-archived
products.
In development, both files use `APP_BASE_URL` or default to
`http://localhost:3000`. For a preview running in production mode, leave
`APP_BASE_URL` empty to disable crawling and keep the sitemap unavailable.

The homepage and public legal documents read PostgreSQL during `npm run build`.
Product pages are generated on their first visit. Publishing changes in the
office invalidates the affected pages and public data. For deployments with
multiple Next.js instances, configure a shared ISR and data cache with
coordinated invalidation.

## Uploaded images

Uploads are stored as WebP in `MEDIA_STORAGE_DIR`, which defaults to
`./var/media` relative to the app process. In production, mount a persistent
directory writable by the app and back it up together with PostgreSQL. Keep it
outside `public` so media reads go through the application. Set `APP_BASE_URL`
to the public website origin behind a reverse proxy. Allow an upload body of
at least 11 MiB at the proxy to accommodate product photos and form fields.

The profile uploads a public avatar with `PUT /api/account/avatar` and a
multipart `file` field up to 2 MiB. The response is `200 { avatarPath }`.
Review submissions store their own copy of the avatar or the uploaded photo.
The copy becomes accessible by URL when the review is approved.

The catalog upload contract and database role setup are in
[the admin panel guide](docs/ADMIN_PANEL.md#загрузка-фото-товара).

## Database seed

Set `DB_URL` in `.env` or in the shell, then run `npm run db:migrate`.
The initial migration starts from an empty database, so use a new database
when switching from the earlier development migration history. Migrations
create the request and visit statuses as PostgreSQL enums.

```sh
npm run db:seed
npm run db:seed -- products
npm run db:seed -- roles request-topics
npm run db:seed -- --help
```

Without arguments, the seed runs all four groups. Selected groups always run
in the order below, in a single transaction.

- `roles` adds the `user`, `manager`, and `admin` roles.
- `request-topics` adds standard topics and updates their names by code.
- `legal-documents` publishes the initial consent and privacy documents where
  a published version is missing.
- `products` adds products and their photos for slugs absent from the catalog.
  Re-run this group to move legacy seed photo references in existing products
  and their drafts to `/media/products/…`.

Both catalog and demo seeds copy their bundled photos from
`scripts/seed/data/images` into `MEDIA_STORAGE_DIR`. Use the same storage
directory for the seed and the app.

## Legal documents

The document management use cases support saving a Markdown draft, loading it
for preview, and publishing it with the editor's user ID. The history includes
publication dates and publisher IDs. Restoring a version publishes a new copy.

## Review invitations

Managers can create a single-use, 30-day review invitation from a completed
request in `/admin/requests` using the «Создать ссылку» button.

## Customer service account

Apply the migrations and seed the request topics. The customer service
sections open at `/account` after sign-in.

The staff workspace opens at `/admin` for managers and administrators. Apply
the migrations, run `npm run db:seed`, and assign the
first administrator using [the bootstrap instructions](docs/ADMIN_PANEL.md).
The administrator can then grant access to staff and add crews under
«Выезды».

After applying the migrations, run
`docker compose --profile office up -d --build reminders-worker` when the site
uses the Compose database. Set `APP_BASE_URL` to the site origin and add the
SMTP settings below to `.env`. For a separately hosted database, run
`npm run reminders:worker` under the site's process supervisor with the site
environment. Monitor the container health or run
`node --import tsx scripts/deliver-reminders.ts --health` from the supervisor.
The notifications page also shows the worker heartbeat and overdue jobs.
The notifications page marks an email as accepted once the SMTP server accepts
it. An office change can commit while SMTP is processing a previously authorized
send. The email can then reach the previous recipient. The queue records both the
cancellation and the SMTP acceptance when both occur. A connection or database
failure after SMTP acceptance can cause a duplicate on retry. Retries use the same
Message-ID.

The service workflow integration test uses a temporary schema in a dedicated
PostgreSQL database with pgvector available. Run it with
`SERVICE_TEST_DB_URL=postgresql://... node --import tsx --test src/modules/service-account/application/service-account.test.ts`.

## Email authentication

Registration requires a name, email, phone, password, and consent. The account is
created after the six-digit email code is confirmed. If the address already has
an account, the confirmation screen is the same and the email explains how to
sign in or recover access. Password recovery is
available at `/forgot-password` and also uses an email code. Password changes
invalidate earlier sessions by advancing the account's authentication counter.
The migration that restores this counter requires a fresh sign-in and new
codes for pending account changes and password recovery.

Set `SMTP_HOST` and `SMTP_FROM_EMAIL` to the SMTP server and an email address
the server allows as a sender. `SMTP_PORT` defaults to `587` and requires
STARTTLS. Use port `465` for implicit TLS. Set both `SMTP_USER` and
`SMTP_PASSWORD` if the server requires authentication. The site and reminder
worker use these settings to send email with Nodemailer.

Set `AUTH_CODE_SECRET` to at least 32 characters with `openssl rand -hex 32`.
Keep the secret stable across app instances and restarts. Run
`npm run db:migrate` before starting the updated application.

Codes expire after 10 minutes and allow 5 attempts. Resending replaces the code
and requires a 60-second pause. Delivery is capped at 5 emails per address per
hour and 100 emails across the application per hour. Redis enforces delivery
limits. Pending registration stores a password hash, and codes are stored as
HMAC digests. Expired challenges are cleaned up when another code is issued.
Registration and recovery each have separate request limits. Recovery requests
for unknown addresses count toward request limits and leave the shared delivery
quota available. Sign-in allows 15 attempts per email and trusted IP pair in
15 minutes, 30 per trusted IP per minute, and 120 per minute across the app.
Each app process runs up to four password hashes or checks concurrently.

The database authentication tests create and drop their own temporary schema.
Run them against a dedicated PostgreSQL database with pgvector available.
The tests replace email delivery and Redis with test doubles. Run them with
`AUTH_TEST_DB_URL=postgresql://... node --import tsx --test src/modules/auth/application/email-auth.test.ts`.
