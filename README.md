# Septic company website

## Stack

### Base

- NextJS
- Drizzle ORM
- TailwindCSS

### Persistence

- PostgreSQL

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
shared page wrappers, such as `DocumentLayout`, live in `layouts`.

The chat retains its `ai/presentation/assistant-chat` boundary with the same
type-based folders inside it. Its `index.ts` exposes the provider and opening
hook without exposing the internal controller. Import concrete files directly:
use relative imports within one presentation layer and `@/` imports across
module boundaries.

App Router files use the standard Next.js names: `page.tsx`, `layout.tsx`,
`not-found.tsx`, and `route.ts`. No custom `pageExtensions` setting is needed.
