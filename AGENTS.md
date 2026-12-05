# Проект

Сайт компании по септикам.

## Стек

- Next.js (App Router), React, TypeScript, Tailwind CSS
- PostgreSQL (pgvector), Drizzle ORM, Redis
- Vercel AI SDK, Mastra RAG, Nodemailer (SMTP)
- npm, Docker Compose

## Структура

- `src/app/` — страницы, layouts, метаданные и API (`api/chat`, `api/requests`); страницы собираются из виджетов.
- `src/modules/*` — модули. Слои: `domain`, `application`, `infra`, `presentation`(UI и контроллеры или server actions).
- `src/shared/` — общее. Она тоже разбита на слои.

## Слой presentation

- Собирайте страницы из виджетов и переиспользуемых макетов прямо в `src/app/`. Выносите макет, когда он используется повторно или усложняет страницу.
- Группируйте файлы по типу и создавайте только нужные каталоги. `components` содержит небольшие части интерфейса, `widgets` готовые блоки, `layouts` переиспользуемые макеты, `hooks` хуки, `providers` провайдеры, `model` типы и контексты, `data` данные интерфейса, `lib` вспомогательные функции, `styles` стили.
- Импортируйте конкретные файлы. Внутри слоя используйте относительные пути, между модулями используйте `@/`. Публичный `index.ts` в `ai/presentation/assistant-chat` экспортирует провайдер и хук открытия чата. Контроллер остаётся внутри модуля.
- Подключайте тему, базовые правила и общие стили через `shared/presentation/styles/index.css` в корневом layout. Стили отдельных блоков храните в `*.module.css` и импортируйте в компонентах, которые их используют. CSS библиотек подключайте рядом с компонентами, которые используют эти библиотеки.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
