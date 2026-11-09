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

## Legal documents

Before deploying the application, run `npm run db:migrate` and then
`npm run db:seed`. The seed initializes the consent and privacy
documents and upgrades the original plain-text consent when it is still current.
The document management use cases support saving a Markdown draft, loading it
for preview, and publishing it with the editor's user ID. The history includes
publication dates and publisher IDs. Restoring a version publishes a new copy.

## Email authentication

Registration requires a name, email, phone, password, and consent. The account is
created after the six-digit email code is confirmed. Password recovery is
available at `/forgot-password` and also uses an email code. Password changes
invalidate earlier sessions. Existing accounts retain access after migration,
with their email treated as previously verified and their phone left empty.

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
Run them against a dedicated PostgreSQL database, with email delivery and Redis
replaced by test doubles, using
`AUTH_TEST_DB_URL=postgresql://... node --import tsx --test src/modules/auth/application/email-auth.test.ts`.
