# Проект

Сайт компании по септикам.

## Архитектура

- src/app/ содержит страницы, layouts, метаданные и API-маршруты (api/chat, api/requests). Собирай страницы из виджетов и переиспользуемых макетов.
- src/modules/<module>/ и src/shared/ используют слои domain, application, infra, presentation. UI, контроллеры и Server Actions размещай в presentation.

## Presentation

- Собирай страницы прямо в src/app/ из виджетов и переиспользуемых макетов. Выноси макет, когда он используется повторно или усложняет страницу.
- Группируй файлы по типу и создавай только нужные каталоги. В components храни небольшие части интерфейса, в widgets — готовые блоки, в layouts — переиспользуемые макеты.
- Используй hooks для хуков, providers для провайдеров, model для типов и контекстов, data для данных интерфейса, lib для вспомогательных функций, styles для стилей.
- Импортируй конкретные файлы. Внутри слоя используй относительные пути, между модулями — @/. Через публичный ai/presentation/assistant-chat/index.ts экспортируй провайдер и хук открытия чата. Контроллер держи внутри модуля.
- Подключай тему, базовые правила и общие стили через src/shared/presentation/styles/index.css в корневом layout. Стили отдельных блоков храни в *.module.css и импортируй в компонентах, которые их используют. CSS библиотек подключай рядом с компонентами, которые используют эти библиотеки.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->
