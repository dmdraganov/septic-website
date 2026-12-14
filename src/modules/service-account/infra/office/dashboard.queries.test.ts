import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client } from 'pg';
import { parseOfficeSearch } from '../../presentation/office/search-params';

const testDb = process.env.SERVICE_TEST_DB_URL;

test(
  'today: Moscow deadlines, queue totals and first attempts',
  { skip: !testDb },
  async (t) => {
    assert.ok(testDb);
    const schema = `dashboard_${randomUUID().replaceAll('-', '')}`;
    const admin = new Client({ connectionString: testDb });
    await admin.connect();
    await admin.query(`create schema "${schema}"`);
    const url = new URL(testDb);
    url.searchParams.set('options', `-csearch_path=${schema},public`);
    process.env.DB_URL = url.href;
    const { db } = await import('@/shared/infra/db/db');
    t.after(async () => {
      await db.$client.end();
      await admin.query(`drop schema "${schema}" cascade`);
      await admin.end();
    });
    await migrate(db, {
      migrationsFolder: fileURLToPath(
        new URL('../../../../../drizzle/', import.meta.url)
      ),
      migrationsSchema: schema,
    });
    const { seedRoles } =
      await import('../../../../../scripts/seed/tasks/seed-roles');
    await seedRoles(db);
    const { officeDashboard, upcomingCalls } =
      await import('./dashboard.queries');
    const { requestList } = await import('./requests.queries');
    const now = new Date('2026-12-31T10:00:00+03:00');
    await db.$client.query(`
    insert into users(name,email,phone,password_hash,role_id)
    select 'Менеджер', 'manager@example.test','+79991234568','test',id from roles where name='manager';
    insert into consent_documents(text,published_at) values ('test',now());
    insert into request_topics(name,code) values ('Покупка','purchase');
    insert into requests(name, phone, topic_id, locality, consent_document_id, assignee_id, status, next_contact_at, created_at)
    select 'Клиент', '+79991234567', 1, 'Истра', 1, case when n <> 37 then 1 end,
      (case when n = 38 then 'cancelled' else 'in_progress' end)::request_status,
      case when n <= 31 then '2026-12-31 09:59+03'::timestamptz
           when n = 35 then '2026-12-31 23:59:59+03'::timestamptz
           when n = 36 then '2027-01-01 00:00+03'::timestamptz
           else '2026-12-31 10:00+03'::timestamptz end,
      '2026-12-31 08:00+03'
    from generate_series(1,38) n order by n;
    insert into request_office_events(request_id, kind, text, created_at)
    values (32,'contact','Звонок','2026-12-31 08:00+03'),
           (32,'contact','Повтор','2026-12-31 08:15+03');
  `);
    const filters = parseOfficeSearch({ ...upcomingCalls });
    const [today, past, queue, all] = await Promise.all([
      officeDashboard({}, 1, now),
      officeDashboard({ from: '2025-01-01', to: '2025-01-01' }, 1, now),
      requestList(filters, 1, now),
      requestList({ ...filters, contactPeriod: 'today' }, 1, now),
    ]);
    assert.equal(today.counts.overdue, 31);
    assert.equal(today.counts.upcoming, 4);
    assert.equal(today.counts.upcoming, queue.total);
    assert.deepEqual(
      queue.rows.map(({ request }) => request.id),
      [32, 33, 34, 35]
    );
    assert.deepEqual(
      today.counts.previews.upcoming?.map(({ id }) => id),
      [32, 33]
    );
    assert.equal(all.total, 35);
    assert.deepEqual(past.counts, today.counts);
    assert.deepEqual(today.contacts, {
      median: 0,
      contacted: 1,
      uncontacted: 37,
    });
    assert.deepEqual(past.contacts, {
      median: null,
      contacted: 0,
      uncontacted: 0,
    });
  }
);
