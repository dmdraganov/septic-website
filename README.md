# Сайт производителя септиков

Сайт с каталогом, формой заявки и ИИ-помощником. Клиенты отслеживают заявки и обслуживание в личном кабинете, сотрудники работают с заявками и выездами в админ-панели.

Проект использует Next.js, React, TypeScript, Tailwind CSS, PostgreSQL с pgvector, Drizzle ORM и Redis.

## Локальный запуск

Понадобятся Node.js 24, npm и Docker с Compose.

1. Установите зависимости и создайте `.env` из шаблона.

   ```sh
   npm ci
   test -e .env || cp .env.example .env
   ```

2. Заполните в `.env` переменные `DB_USER`, `DB_NAME`, `DB_PASSWORD` и `REDIS_PASSWORD`. Для почтового входа и ИИ-помощника заполните также настройки [почты](docs/DEPLOYMENT.md#почта-и-напоминания) и [ИИ](docs/DEVELOPMENT.md#ии-помощник).
3. Запустите PostgreSQL и Redis, примените миграции, загрузите начальные данные и запустите сайт.

   ```sh
   docker compose -f compose.yml -f compose.dev.yml up -d --wait postgres redis
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```

Откройте [локальный сайт](http://localhost:3000). Команда `npm run check` запускает линтер и проверку типов.

## Структура проекта

- `src/app/` содержит страницы, макеты, метаданные и маршруты API.
- `src/modules/` содержит модули приложения и их интерфейсы.
- `src/shared/` содержит общие компоненты и инфраструктуру.

## Документация

- [Развёртывание и эксплуатация](docs/DEPLOYMENT.md)
- [Разработка, начальные данные и тесты](docs/DEVELOPMENT.md)
- [Лимиты заявок, входа и ИИ](docs/LIMITS.md)
- [Админ-панель](docs/ADMIN_PANEL.md), [первый администратор](docs/ADMIN_PANEL.md#первый-администратор) и [демоданные](docs/ADMIN_PANEL.md#демоданные-для-ручной-проверки)
- [Требования к сайту](docs/SPEC.md) и [дизайн-система](docs/DESIGN.md)
