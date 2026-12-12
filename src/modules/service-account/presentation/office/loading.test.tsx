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
  const elements = descendants(DashboardContent({ search: {}, resources }));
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
  assert.ok(labels.includes('Просрочен контакт'));
  assert.ok(labels.includes('Без ответственного'));
  assert.ok(elements.some((node) => node.type === 'h3'));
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
      '<dt>Электронная почта</dt>',
      '<h2>Открытые заявки</h2>',
      '<h2>Карточка модели</h2>',
    ]) {
      assert.ok(html.includes(label), `${label} (HTML length: ${html.length})`);
    }
    assert.match(html, /class="office-detail-list" aria-hidden="true"/);
    assert.doesNotMatch(html, /<h2>Приглашение оставить отзыв<\/h2>/);
    assert.equal(query.mock.callCount(), 3);
  }
);
