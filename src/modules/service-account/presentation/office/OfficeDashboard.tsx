import { isClosedRequest } from '@/modules/requests/domain/request-status';
import {
  OfficeChartSkeleton,
  OfficeCountSkeleton,
  OfficeRegionLoading,
} from './OfficeSkeletons';
import type { ReactNode } from 'react';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { FieldSkeleton } from '@/shared/presentation/components/DataSkeleton';
import {
  OfficeFilterBar,
  OfficeFilterGroup,
  OfficeFilterOption,
  officeFilterPeriod,
} from './OfficeFilterBar';
import Link from 'next/link';
import { ChevronRight, ClipboardPlus, Phone } from 'lucide-react';
import { addDays, dayStart, firstDayOfWeek } from '../../domain/office-date';
import {
  upcomingCalls,
  defaultDashboardDays,
  officeDashboard,
  officeDashboardResources,
} from '../../infra/office/dashboard.queries';
import {
  requestTopics,
  staffDirectory,
} from '../../infra/office/lookups.queries';
import { requestQueueLabels, sources } from './labels';
import { type Search } from '@/shared/domain/office-search';
import { closeReasons } from '../../domain/office-request';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { OfficeDateField } from './OfficeDateField';
import styles from './OfficeDashboard.module.css';
import { OfficeDashboardTasks } from './OfficeDashboardTasks';
import { OfficeListReturn } from './OfficeListReturn';
import { OfficeChart, type ChartRow } from './OfficeChart';
import {
  calendarDate,
  compactDay,
  Empty,
  fullDay,
  Heading,
  officeHref,
  Panel,
} from './office-ui';

export function OfficeDashboard({
  search,
  actorId,
}: {
  search: Search;
  actorId: number;
}) {
  return (
    <DashboardContent
      search={search}
      resources={loadDashboardResources(search, actorId)}
    />
  );
}
function loadDashboardResources(search: Search, actorId: number) {
  return {
    ...officeDashboardResources(search, actorId),
    staff: staffDirectory().catch(() => null),
    topics: requestTopics().catch(() => null),
  };
}
const sourceOptions = Object.entries(sources).map(([value, label]) => ({
  value,
  label,
}));

function appliedOptions(
  selected: string | undefined,
  all: string,
  entity: string,
  options: { value: number; label: string }[]
) {
  return [
    { value: '', label: all },
    ...options,
    ...(selected && !options.some(({ value }) => value === Number(selected))
      ? [
          {
            value: selected,
            label: `Нет доступа: ${entity.toLowerCase()} №${selected}`,
          },
        ]
      : []),
  ];
}

function duration(minutes: number) {
  const unit = minutes >= 1440 ? 'day' : minutes >= 60 ? 'hour' : 'minute';
  const value = minutes / (unit === 'day' ? 1440 : unit === 'hour' ? 60 : 1);
  return new Intl.NumberFormat('ru-RU', {
    style: 'unit',
    unit,
    unitDisplay: 'long',
    maximumFractionDigits: 1,
  }).format(value);
}

function periodLabel(start: string, end: string, includeYear = false) {
  const formatter =
    includeYear || start.slice(0, 4) !== end.slice(0, 4)
      ? calendarDate
      : compactDay;
  return formatter.formatRange(dayStart(start), dayStart(end));
}

export function DashboardContent({
  search,
  resources,
}: {
  search: Search;
  resources: ReturnType<typeof loadDashboardResources>;
}) {
  const { today, from, until, dateError, grouped } = resources;
  const cohorts = {
    topic: search.topic,
    assignee: search.assignee,
    source: search.source,
  };
  const back = officeHref('/admin', {
    ...cohorts,
    from: search.from,
    to: search.to,
  });
  const analyticsKey = officeHref('/admin', { ...cohorts, from, to: until });
  const empty: DashboardData = {
    today,
    from,
    until,
    dateError,
    grouped,
    arrivals: null,
    contacts: null,
    purchases: null,
    reasons: null,
  };
  function slot(
    name: keyof ReturnType<typeof dashboardSlots>,
    keys: ResourceKey[],
    fallback: ReactNode
  ) {
    const promise = Promise.all(
      keys.map(async (key) => [key, await resources[key]] as const)
    ).then((entries) => Object.fromEntries(entries) as ResolvedResources);
    return (
      <AsyncRegion
        value={promise}
        resetKey={
          keys.some((key) =>
            ['arrivals', 'contacts', 'purchases', 'reasons'].includes(key)
          )
            ? analyticsKey
            : undefined
        }
        fallback={fallback}
      >
        {(values) =>
          dashboardSlots({
            search,
            data: { ...empty, ...values },
            staff: values.staff ?? null,
            topics: values.topics ?? null,
          })[name]
        }
      </AsyncRegion>
    );
  }
  return (
    <>
      <Heading
        title="Сегодня"
        description={fullDay.format(dayStart(today)) + ' (МСК)'}
        action={
          <Link
            className="action-button"
            href={officeHref('/admin/requests/new', { back })}
          >
            <ClipboardPlus size={19} aria-hidden />
            Новая заявка
          </Link>
        }
      />
      <Panel
        title="Требуют внимания"
        action={
          <Link
            href={officeHref('/admin/requests', {
              ...upcomingCalls,
              contactPeriod: 'today',
            })}
          >
            Все мои на сегодня
          </Link>
        }
      >
        <AsyncRegion
          value={resources.counts}
          fallback={null}
          label={null}
          errorFallback={null}
        >
          {() => <OfficeListReturn path="/admin" />}
        </AsyncRegion>
        <div className={styles.queues}>
          {workQueues.map(({ key, title, href }) => (
            <section key={key} className={styles.queue}>
              <h3>
                <Link href={href} className={styles.queueLink}>
                  <span>{title}</span>
                  <AsyncRegion
                    value={resources.counts}
                    fallback={<OfficeCountSkeleton />}
                    errorFallback={unavailableQueueCount}
                    label={null}
                  >
                    {(counts) => {
                      const count = counts[key];
                      return count === null ? (
                        unavailableQueueCount
                      ) : (
                        <span
                          className="office-task-count"
                          data-active={count > 0}
                        >
                          {count}
                        </span>
                      );
                    }}
                  </AsyncRegion>
                  <ChevronRight size={16} aria-hidden />
                </Link>
              </h3>
              <AsyncRegion
                value={resources.counts}
                fallback={null}
                label={null}
              >
                {(tasks) => (
                  <OfficeDashboardTasks tasks={tasks} view={key} back={back} />
                )}
              </AsyncRegion>
            </section>
          ))}
        </div>
      </Panel>
      <section className="office-analytics" aria-labelledby="analytics-heading">
        <div className="office-analytics-heading">
          <h2 id="analytics-heading">Поток заявок</h2>
          <p>
            {dateError
              ? 'Укажите корректный период для аналитики.'
              : `Период: ${periodLabel(from, until, true)} (МСК)`}
          </p>
        </div>
        <OfficeFilterBar
          action="/admin"
          label="Фильтры аналитики"
          search={search}
          filters={[
            {
              name: 'from',
              related: ['to'],
              label: 'Период',
              value: officeFilterPeriod(
                dateError ? search.from : from,
                dateError ? search.to : until
              ),
            },
            {
              name: 'source',
              label: 'Источник',
              value: sourceOptions.find(({ value }) => value === search.source)
                ?.label,
            },
            {
              name: 'topic',
              label: 'Тема',
              value: search.topic && (
                <OfficeFilterOption
                  id={search.topic}
                  options={resources.topics}
                />
              ),
            },
            {
              name: 'assignee',
              label: 'Ответственный',
              value: search.assignee && (
                <OfficeFilterOption
                  id={search.assignee}
                  options={resources.staff}
                />
              ),
            },
          ]}
          openAdvanced={Boolean(dateError)}
          advanced={
            <>
              <OfficeFilterGroup title="Период (МСК)">
                <OfficeDateField
                  name="from"
                  label="Начало периода"
                  initial={search.from}
                  hint={`По умолчанию — ${defaultDashboardDays} дней по дату окончания включительно.`}
                  error={
                    dateError?.field === 'from' ? dateError.message : undefined
                  }
                />
                <OfficeDateField
                  name="to"
                  label="Конец периода"
                  initial={search.to}
                  hint="По умолчанию — сегодня."
                  error={
                    dateError?.field === 'to' ? dateError.message : undefined
                  }
                />
              </OfficeFilterGroup>
              <OfficeFilterGroup title="Заявки">
                <Field
                  name="source"
                  label="Источник"
                  initial={cohorts.source}
                  options={[
                    { value: '', label: 'Все источники' },
                    ...sourceOptions,
                  ]}
                />
                {slot(
                  'topics',
                  ['topics'],
                  <FieldSkeleton
                    name="topic"
                    label="Тема"
                    value={search.topic}
                  />
                )}
                {slot(
                  'staff',
                  ['staff'],
                  <FieldSkeleton
                    name="assignee"
                    label="Ответственный"
                    value={search.assignee}
                  />
                )}
              </OfficeFilterGroup>
            </>
          }
        />
        {!dateError && (
          <>
            <div className="office-indicators">
              <div>
                <h3>
                  <Phone size={20} aria-hidden />
                  Время до первой попытки контакта
                </h3>
                {slot(
                  'contacts',
                  ['contacts'],
                  <OfficeRegionLoading>
                    Рассчитываем показатель…
                  </OfficeRegionLoading>
                )}
              </div>
              <div>
                <h3>
                  <ClipboardPlus size={20} aria-hidden />
                  Доля подтверждённых покупок
                </h3>
                {slot(
                  'purchases',
                  ['purchases', 'topics'],
                  <OfficeRegionLoading>
                    Рассчитываем показатель…
                  </OfficeRegionLoading>
                )}
              </div>
            </div>
            <Panel title="Поступление заявок" heading="h3">
              {slot('arrivals', ['arrivals'], <OfficeChartSkeleton />)}
            </Panel>
            <Panel title="Причины закрытия" heading="h3">
              <p className="office-chart-hint">
                Заявки, закрытые без результата. Период считается по дате
                закрытия.
              </p>
              {slot('reasons', ['reasons'], <OfficeChartSkeleton />)}
            </Panel>
          </>
        )}
      </section>
    </>
  );
}
type DashboardData = Omit<
  Awaited<ReturnType<typeof officeDashboard>>,
  'counts'
>;
type ResourceKey =
  'arrivals' | 'contacts' | 'purchases' | 'reasons' | 'staff' | 'topics';
type ResolvedResources = Partial<DashboardData> & {
  staff?: Awaited<ReturnType<typeof staffDirectory>> | null;
  topics?: Awaited<ReturnType<typeof requestTopics>> | null;
};
function dashboardSlots({
  search,
  data,
  staff,
  topics,
}: {
  search: Search;
  data: DashboardData;
  staff: ResolvedResources['staff'];
  topics: ResolvedResources['topics'];
}) {
  const { from, until, grouped, dateError } = data;

  const days: string[] = [];
  for (
    let day = grouped ? firstDayOfWeek(from) : from;
    data.arrivals?.length && !dateError && day <= until;
    day = addDays(day, grouped ? 7 : 1)
  )
    days.push(day);
  const chartSources = sourceOptions.filter(
    ({ value: source }) => !search.source || source === search.source
  );
  const cohorts = {
    topic: search.topic,
    assignee: search.assignee,
    source: search.source,
  };
  const topicOptions = (topics ?? []).map(({ id, name }) => ({
    value: id,
    label: name,
  }));
  const assigneeOptions = (staff ?? []).map(({ id, name, email }) => ({
    value: id,
    label: name ?? email,
  }));
  const totalsByDayAndSource = new Map(
    data.arrivals?.map(({ day, source, total }) => [`${day}:${source}`, total])
  );
  const arrivals: ChartRow[] = days.map((day) => {
    const start = day < from ? from : day;
    const end =
      grouped && addDays(day, 6) < until
        ? addDays(day, 6)
        : grouped
          ? until
          : day;
    const points: ChartRow['points'] = {};
    const links: ChartRow['links'] = {};
    for (const { value: source } of chartSources) {
      const total = totalsByDayAndSource.get(`${day}:${source}`) ?? 0;
      points[source] = total;
      if (total > 0) {
        links[source] = officeHref('/admin/requests', {
          ...cohorts,
          from: start,
          to: end,
          source,
        });
      }
    }
    return {
      label: grouped
        ? periodLabel(start, end, from.slice(0, 4) !== until.slice(0, 4))
        : compactDay.format(dayStart(day)),
      points,
      links,
    };
  });
  const reasons: ChartRow[] = (data.reasons ?? []).flatMap(
    ({ reason, total }) => {
      if (!reason || !Object.hasOwn(closeReasons, reason)) return [];
      return [
        {
          label: closeReasons[reason as keyof typeof closeReasons],
          points: { total },
          links: {
            total: officeHref('/admin/requests', {
              ...cohorts,
              closedFrom: from,
              closedTo: until,
              reason,
              status: 'cancelled',
            }),
          },
        },
      ];
    }
  );
  const purchaseTotal = (data.purchases ?? []).reduce(
    (total, row) => total + row.total,
    0
  );
  const purchases =
    data.purchases?.find(({ status }) => status === 'completed')?.total ?? 0;
  const purchasing = (data.purchases ?? [])
    .filter(({ status }) => !isClosedRequest(status))
    .reduce((total, row) => total + row.total, 0);
  const purchaseTopic = topics?.find(({ code }) => code === 'purchase');
  const purchaseHref = officeHref('/admin/requests', {
    ...cohorts,
    from,
    to: until,
    topic: purchaseTopic ? String(purchaseTopic.id) : undefined,
  });

  return {
    arrivals: (
      <>
        {data.arrivals === null ? (
          <p className="action-alert" role="alert">
            Не удалось загрузить поступление заявок.
          </p>
        ) : data.arrivals.length ? (
          <OfficeChart
            id="arrivals"
            title="Поступление заявок"
            rows={arrivals}
            series={chartSources.map(({ value, label }) => ({
              key: value,
              label,
            }))}
            line
          />
        ) : (
          <Empty>
            За выбранный период заявок нет. Измените период или фильтры.
          </Empty>
        )}
      </>
    ),
    reasons: (
      <>
        {data.reasons === null ? (
          <p className="action-alert" role="alert">
            Не удалось загрузить причины закрытия.
          </p>
        ) : reasons.length ? (
          <OfficeChart
            id="reasons"
            title="Причины закрытия"
            rows={reasons}
            series={[{ key: 'total', label: 'Заявки' }]}
            rowHeading="Причина"
          />
        ) : (
          <Empty>
            За этот период нет заявок с зафиксированной причиной закрытия.
          </Empty>
        )}
      </>
    ),
    contacts: (
      <>
        <div className="office-indicator-result">
          {data.contacts === null ? (
            <p role="alert">Не удалось загрузить данные.</p>
          ) : data.contacts.median == null ? (
            <p>Медиана пока не рассчитана</p>
          ) : (
            <>
              <strong>{duration(data.contacts.median)}</strong>
              <p>Медиана от поступления заявки до первой попытки связи</p>
            </>
          )}
        </div>
        {data.contacts && (
          <div className="office-indicator-links">
            {data.contacts.median != null && (
              <Link
                href={officeHref('/admin/requests', {
                  ...cohorts,
                  from,
                  to: until,
                  view: 'contacted',
                })}
              >
                По {data.contacts.contacted}{' '}
                {new Intl.PluralRules('ru').select(data.contacts.contacted) ===
                'one'
                  ? 'заявке'
                  : 'заявкам'}{' '}
                с попыткой связи
              </Link>
            )}
            <Link
              className={styles.uncontacted}
              href={officeHref('/admin/requests', {
                ...cohorts,
                from,
                to: until,
                view: 'uncontacted',
              })}
            >
              Без попытки: {data.contacts.uncontacted}
            </Link>
          </div>
        )}
      </>
    ),
    purchases: (
      <>
        <div className="office-indicator-result">
          {data.purchases === null ? (
            <p role="alert">Не удалось загрузить данные.</p>
          ) : purchaseTotal ? (
            <>
              <strong>{Math.round((purchases / purchaseTotal) * 100)}%</strong>
              <p>
                Подтверждено {purchases} из {purchaseTotal} заявок на покупку
              </p>
            </>
          ) : (
            <p>За этот период нет заявок на покупку</p>
          )}
        </div>
        {purchaseTotal > 0 && purchaseTopic && (
          <div className="office-indicator-links">
            <Link href={purchaseHref}>Все заявки на покупку</Link>
            <Link
              href={officeHref('/admin/requests', {
                ...cohorts,
                from,
                to: until,
                topic: String(purchaseTopic.id),
                status: 'completed',
                view: 'confirmed-purchase',
              })}
            >
              Подтверждённые ({purchases})
            </Link>
            <Link
              href={officeHref('/admin/requests', {
                ...cohorts,
                from,
                to: until,
                topic: String(purchaseTopic.id),
                status: 'open',
              })}
            >
              Открытые ({purchasing})
            </Link>
          </div>
        )}
      </>
    ),
    topics: (
      <>
        <Field
          name="topic"
          label="Тема"
          initial={cohorts.topic}
          hint={topics === null ? 'Не удалось загрузить темы.' : undefined}
          options={appliedOptions(
            cohorts.topic,
            'Все темы',
            'Тема',
            topicOptions
          )}
        />
      </>
    ),
    staff: (
      <>
        <Field
          name="assignee"
          label="Ответственный"
          initial={cohorts.assignee}
          hint={
            staff === null ? 'Не удалось загрузить сотрудников.' : undefined
          }
          options={appliedOptions(
            cohorts.assignee,
            'Все сотрудники',
            'Сотрудник',
            assigneeOptions
          )}
        />
      </>
    ),
  };
}

const workQueues = [
  {
    title: requestQueueLabels.overdue,
    key: 'overdue',
    href: '/admin/requests?view=overdue',
  },
  {
    title: 'Мои предстоящие звонки сегодня',
    key: 'upcoming',
    href: officeHref('/admin/requests', upcomingCalls),
  },
  {
    title: requestQueueLabels.unassigned,
    key: 'unassigned',
    href: '/admin/requests?view=unassigned&sort=oldest',
  },
  {
    title: 'Отзывы на модерации',
    key: 'reviews',
    href: '/admin/reviews?moderation=new&sort=oldest',
  },
] as const;

const unavailableQueueCount = (
  <span className="office-task-count">
    <span className="sr-only">Счётчик недоступен</span>
    <span aria-hidden>—</span>
  </span>
);
