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
on the public production deployment. `/robots.txt` links to `/sitemap.xml`,
which lists public pages and currently published, non-archived products.
In development, both files use `APP_BASE_URL` or default to
`http://localhost:3000`. For a preview running in production mode, leave
`APP_BASE_URL` empty to disable crawling and keep the sitemap unavailable.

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
uses the Compose database. Set `APP_BASE_URL` to the site origin and configure
the Resend sender and API key in `.env`. For a separately hosted database, run
`npm run reminders:worker` under the site's process supervisor with the site
environment. Monitor the container health or run
`node --import tsx scripts/deliver-reminders.ts --health` from the supervisor.
The notifications page also shows the worker heartbeat and overdue jobs.
Configure the Resend webhook for `email.delivered`, `email.bounced`,
`email.failed` and `email.suppressed` at `/api/reminders/resend`, then set
`RESEND_WEBHOOK_SECRET` to its signing secret.

The service workflow integration test uses a temporary schema in a dedicated
PostgreSQL database with pgvector available. Run it with
`SERVICE_TEST_DB_URL=postgresql://... node --import tsx --test src/modules/service-account/application/service-account.test.ts`.

## Email authentication

Registration requires a name, email, phone, password, and consent. The account is
created after the six-digit email code is confirmed. Password recovery is
available at `/forgot-password` and also uses an email code. Password changes
invalidate earlier sessions by advancing the account's authentication counter.
The migration that restores this counter requires a fresh sign-in and new
codes for pending account changes and password recovery.

Set `RESEND_API_KEY`, `RESEND_FROM_EMAIL` (an address on a verified Resend domain),
and `AUTH_CODE_SECRET` (at least 32 characters, generated with
`openssl rand -hex 32`). Keep the secret stable across app instances and restarts.
Run `npm run db:migrate` before starting the updated application. Email is sent
through the [Resend REST API](https://resend.com/docs/api-reference/emails/send-email).
Without these settings, email registration and recovery report an unavailable
service. Existing sign-in remains available.

Codes expire after 10 minutes and allow 5 attempts. Resending replaces the code
and requires a 60-second pause. Delivery is capped at 5 emails per address per
hour and 100 emails across the application per hour. Redis enforces delivery
limits. Pending registration stores a password hash, and codes are stored as
HMAC digests. Expired challenges are cleaned up when another code is issued.
Password sign-in allows 15 attempts per email in 15 minutes.

The database authentication tests create and drop their own temporary schema.
Run them against a dedicated PostgreSQL database with pgvector available.
The tests replace email delivery and Redis with test doubles. Run them with
`AUTH_TEST_DB_URL=postgresql://... node --import tsx --test src/modules/auth/application/email-auth.test.ts`.
