import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { PassThrough } from 'node:stream';
import { after, before, test } from 'node:test';
import { isValidElement, type ReactNode, type ReactElement } from 'react';
import { renderToPipeableStream, renderToStaticMarkup } from 'react-dom/server';
import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());

const load = createRequire(import.meta.url);
const previousCssLoader = load.extensions['.css'];
before(() => {
  // Node renders these components without the Next.js CSS pipeline.
  load.extensions['.css'] = (module) => {
    module.exports = new Proxy(
      {},
      {
        get: (_, name) =>
          typeof name === 'string' && name !== '__esModule' ? name : undefined,
      }
    );
  };
});

after(() => {
  if (previousCssLoader) load.extensions['.css'] = previousCssLoader;
  else delete load.extensions['.css'];
});

type NodeProps = {
  action?: ReactNode;
  href?: string;
  children?: ReactNode;
  title?: string;
  fallback?: ReactNode;
  value?: Promise<unknown>;
  className?: string;
};

function descendants(node: ReactNode): ReactElement<NodeProps>[] {
  if (Array.isArray(node)) return node.flatMap(descendants);
  if (!isValidElement<NodeProps>(node)) return [];
  return [node, ...descendants(node.props.children)];
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

test('table fallback renders the loaded column widths and sortable headers', async () => {
  const { DataTable, TableSkeleton, officeTableSort } =
    await import('./office-ui');
  const sorting = officeTableSort('/admin/requests', {}, [
    {
      column: 'Поступила',
      value: '',
      label: 'Сначала новые',
      direction: 'descending',
    },
    {
      column: 'Поступила',
      value: 'oldest',
      label: 'Сначала старые',
      direction: 'ascending',
    },
  ]);
  const props = {
    columns: ['Заявка', 'Поступила'],
    columnWidths: [65, 35],
    sortColumns: sorting.columns,
    numericColumns: [1],
  };
  const pending = renderToStaticMarkup(<TableSkeleton {...props} />);
  const ready = renderToStaticMarkup(
    <DataTable {...props} rows={[{ key: 1, cells: ['№1', '9 дек.'] }]} />
  );
  const heading = /<colgroup>.*?<\/thead>/;
  assert.ok(heading.test(ready));
  assert.equal(pending.match(heading)?.[0], ready.match(heading)?.[0]);
  assert.match(pending, /aria-busy="true"/);
  assert.match(pending, /<tbody role="rowgroup" aria-hidden="true">/);
});

test('changing the sort keeps the same results boundary while a new filter resets it', async () => {
  const { officeResultsKey } = await import('./OfficeResults');
  const previous = { view: 'overdue', page: '2', pageSize: '15' };
  assert.equal(
    officeResultsKey(previous),
    officeResultsKey({ ...previous, sort: 'contact-desc', page: undefined })
  );
  assert.notEqual(
    officeResultsKey(previous),
    officeResultsKey({ ...previous, view: undefined })
  );
});

test('dashboard exposes real headings and queue labels before any data resolves', async () => {
  const { DashboardContent } = await import('./OfficeDashboard');
  const never = new Promise<never>(() => {});
  const resources: Parameters<typeof DashboardContent>[0]['resources'] = {
    today: '2026-11-19',
    from: '2026-10-21',
    until: '2026-11-19',
    grouped: false,
    dateError: undefined,
    counts: never,
    arrivals: never,
    contacts: never,
    purchases: never,
    reasons: never,
    staff: never,
    topics: never,
  };
  const search = {
    from: resources.from,
    to: resources.until,
    source: 'phone',
    back: '/admin/requests',
  };
  const elements = descendants(DashboardContent({ search, resources }));
  const titles = elements.map((node) => node.props.title).filter(Boolean);
  for (const title of [
    'Сегодня',
    'Требуют внимания',
    'Поступление заявок',
    'Причины закрытия',
  ]) {
    assert.ok(titles.includes(title), title);
  }
  const labels = elements
    .filter((node) => node.type === 'span')
    .map((node) => node.props.children);
  assert.deepEqual(labels, [
    'Просрочен контакт',
    'Мои предстоящие звонки сегодня',
    'Без ответственного',
    'Отзывы на модерации',
  ]);
  const actions = elements.flatMap((node) => descendants(node.props.action));
  const hrefs = [...actions, ...elements].map((node) => node.props.href);
  for (const period of ['today', 'upcoming-today']) {
    assert.ok(
      hrefs.includes(
        `/admin/requests?view=mine&contactPeriod=${period}&sort=contact-asc`
      )
    );
  }
  const create = hrefs.find((href) => href?.startsWith('/admin/requests/new?'));
  assert.ok(create);
  const { manualRequestContext } = await import('./requests/manual-request');
  const { back } = manualRequestContext(
    Object.fromEntries(new URL(create, 'https://office.test').searchParams)
  );
  assert.equal(back, '/admin?source=phone&from=2026-10-21&to=2026-11-19');
  assert.ok(elements.some((node) => node.type === 'h3'));
});

test('dashboard call shows a Moscow deadline, lateness and anchored return', async () => {
  const { OfficeDashboardTasks } = await import('./OfficeDashboardTasks');
  const html = renderToStaticMarkup(
    <OfficeDashboardTasks
      back="/admin?source=phone"
      view="overdue"
      tasks={{
        actorId: 1,
        now: new Date('2026-12-31T07:00:00Z'),
        overdue: 1,
        upcoming: 0,
        unassigned: 0,
        reviews: 0,
        previews: {
          overdue: [
            {
              id: 8,
              name: 'Анна',
              phone: '+79991234567',
              locality: 'Истра',
              address: 'Луговая, 1',
              topic: 'Покупка',
              status: 'in_progress',
              nextContactAt: new Date('2026-12-31T06:59:00Z'),
              revision: 1,
              assignee: 'Мария',
              assigneeEmail: 'manager@example.test',
              total: 1,
            },
          ],
          upcoming: [],
          unassigned: [],
          reviews: [],
        },
      }}
    />
  );
  assert.match(html, /09:59 МСК · Просрочка: 1 мин/);
  assert.match(html, /Ответственный — Мария/);
  assert.match(html, /Истра, Луговая, 1/);
  assert.match(html, /href="tel:\+79991234567">Позвонить/);
  assert.match(
    html,
    /%23today-task-overdue-8&amp;focus=contact#request-contact/
  );
});

test('the arrival chart resolves while the reasons chart is still pending', async () => {
  const { DashboardContent } = await import('./OfficeDashboard');
  const never = new Promise<never>(() => {});
  const arrivals = deferred<[]>();
  const resources: Parameters<typeof DashboardContent>[0]['resources'] = {
    today: '2026-11-19',
    from: '2026-10-21',
    until: '2026-11-19',
    grouped: false,
    dateError: undefined,
    counts: never,
    arrivals: arrivals.promise,
    contacts: never,
    purchases: never,
    reasons: never,
    staff: never,
    topics: never,
  };
  const elements = descendants(DashboardContent({ search: {}, resources }));
  const chart = elements.find(
    (node) => node.props.title === 'Поступление заявок'
  );
  const reasons = elements.find(
    (node) => node.props.title === 'Причины закрытия'
  );
  const chartRegion = descendants(chart?.props.children).find(
    (node) => node.props.value
  );
  const reasonRegion = descendants(reasons?.props.children).find(
    (node) => node.props.value
  );
  assert.ok(chartRegion?.props.value);
  assert.ok(reasonRegion?.props.value);
  let reasonsResolved = false;
  void reasonRegion.props.value.then(() => {
    reasonsResolved = true;
  });
  arrivals.resolve([]);
  const value = await chartRegion.props.value;
  assert.deepEqual(value, { arrivals: [] });
  assert.equal(reasonsResolved, false);
});

test(
  'detail pages stream their structure before the first database query resolves',
  { timeout: 5000 },
  async (t) => {
    const { db } = await import('@/shared/infra/db/db');
    const pending = new Promise<never>(() => {});
    const query = t.mock.method(db.$client, 'query', () => pending);
    const { OfficeRequestDetail } =
      await import('./requests/OfficeRequestDetail');
    const { OfficeClient } = await import('./clients/OfficeClients');
    const { OfficeProductEditor } =
      await import('@/modules/products/presentation/office/OfficeProductEditor');

    const id = 123;
    const search = {};
    const html = await new Promise<string>((resolve, reject) => {
      const output = new PassThrough();
      let received = '';
      output.setEncoding('utf8');
      output.on('data', (chunk) => {
        received += chunk;
      });
      const { pipe, abort } = renderToPipeableStream(
        <html lang="ru">
          <body>
            <OfficeRequestDetail id={id} search={search} admin actorId={id} />
            <OfficeClient id={id} search={search} admin actorId={id} />
            <OfficeProductEditor id={id} />
          </body>
        </html>,
        {
          onShellReady() {
            output.once('data', () => {
              setImmediate(() => {
                resolve(received);
                abort();
              });
            });
            pipe(output);
          },
          onShellError: reject,
          onError: reject,
        }
      );
    });

    for (const label of [
      '<small>Следующий контакт, МСК</small>',
      '<h2>Доступ клиента к заявке</h2>',
      'Аккаунт №123',
      '<h2>Заявки</h2>',
      '<h2>Основные данные</h2>',
    ]) {
      assert.ok(html.includes(label), `${label} (HTML length: ${html.length})`);
    }
    assert.match(html, /class="office-detail-list" aria-hidden="true"/);
    assert.doesNotMatch(html, /<h2>Приглашение оставить отзыв<\/h2>/);
    assert.equal(query.mock.callCount(), 3);
  }
);
