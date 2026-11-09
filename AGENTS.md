# Проект

Сайт компании по септикам.

## Структура

- `src/app/` — страницы, layouts, метаданные и API (`api/chat`, `api/requests`); страницы собираются из виджетов.
- `src/modules/*` — модули. Слои: `domain`, `application`, `infra`, `presentation`(UI и контроллеры или server actions).
- `src/shared/` — общее. Она тоже разбита на слои.
