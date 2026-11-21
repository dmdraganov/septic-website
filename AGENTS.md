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
