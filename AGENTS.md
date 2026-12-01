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
- Группируйте файлы по типу и создавайте только нужные каталоги. `components` содержит небольшие части интерфейса, `widgets` готовые блоки, `layouts` переиспользуемые макеты, `hooks` хуки, `providers` провайдеры, `model` типы и контексты, `data` данные интерфейса, `lib` вспомогательные функции, `styles` стили с точкой входа `index.css`.
- Импортируйте конкретные файлы. Внутри слоя используйте относительные пути, между модулями используйте `@/`. Публичный `index.ts` в `ai/presentation/assistant-chat` экспортирует провайдер и хук открытия чата. Контроллер остаётся внутри модуля.
