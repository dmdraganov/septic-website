import { isClosedRequest } from '@/modules/requests/domain/request-status';
import { OfficeCountSkeleton } from './OfficeSkeletons';
import {
  OfficeChartSkeleton,
  OfficeListSkeleton,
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
import { CalendarDays, ChevronRight, ClipboardPlus, Phone } from 'lucide-react';
import { addDays, dayStart } from '../../domain/office-date';
import { moscowDate } from '../../domain/service-account';
import {
  officeDashboard,
  officeDashboardResources,
} from '../../infra/office/dashboard.queries';
import {
  requestTopics,
  staffDirectory,
} from '../../infra/office/lookups.queries';
import { sources } from './labels';
import { type Search } from '@/modules/service-account/domain/office-search';
import { closeReasons } from '../../domain/office-request';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { OfficeDateField } from './OfficeDateField';
import { OfficeDashboardTasks } from './OfficeDashboardTasks';
import { OfficeChart, type ChartRow } from './OfficeChart';
import {
  calendarDate,
  compactDay,
  Empty,
  fullDay,
  Heading,
  officeHref,
  officeVisitStatus,
  OfficeVisitTime,
  Panel,
  Status,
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
      tasks={
        <OfficeDashboardTasks
          actorId={actorId}
          back={officeHref('/admin', search)}
        />
      }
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
const weekdays = 7;
const dayMs = 86400000;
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
      ? [{ value: selected, label: `${entity} №${selected} · недоступно` }]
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

function firstDayOfWeek(day: string) {
  const weekday = new Date(day + 'T12:00:00Z').getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}

export function DashboardContent({
  search,
  resources,
  tasks,
}: {
  search: Search;
  resources: ReturnType<typeof loadDashboardResources>;
  tasks?: ReactNode;
}) {
  const { today, from, until, dateError, grouped } = resources;
  const cohorts = {
    topic: search.topic,
    assignee: search.assignee,
    source: search.source,
  };
  const empty: DashboardData = {
    today,
    from,
    until,
    dateError,
    grouped,
    counts: null,
    visits: null,
    arrivals: null,
    loadVisits: null,
    services: null,
    contacts: null,
    purchases: null,
    reasons: null,
    nextVisit: null,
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
        resetKey={JSON.stringify(
          keys.some((key) =>
            ['arrivals', 'contacts', 'purchases', 'reasons'].includes(key)
          )
            ? search
            : {}
        )}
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
          <Link className="action-button" href="/admin/requests/new">
            <ClipboardPlus size={19} aria-hidden />
            Новая заявка
          </Link>
        }
      />
      <div className="office-daily">
        <Panel title="Требуют внимания" className="office-attention">
          {tasks}
          <ul className="office-task-list" aria-label="Очереди задач">
            {workQueues(today).map(({ key, title, href }) => (
              <li key={key}>
                <Link href={href}>
                  <span>{title}</span>
                  <AsyncRegion
                    value={resources.counts}
                    fallback={
                      <span className="office-task-count">
                        <OfficeCountSkeleton />
                      </span>
                    }
                    errorFallback={
                      <span
                        className="office-task-count"
                        aria-label="Данные недоступны"
                      >
                        —
                      </span>
                    }
                    label={null}
                  >
                    {(counts) =>
                      counts ? (
                        <span
                          className="office-task-count"
                          data-active={counts[key] > 0}
                        >
                          {counts[key]}
                        </span>
                      ) : (
                        <span
                          className="office-task-count"
                          aria-label="Счётчик недоступен"
                        >
                          —
                        </span>
                      )
                    }
                  </AsyncRegion>
                  <ChevronRight size={16} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel
          title="Выезды сегодня"
          className="office-visits-today"
          action={
            <Link
              className="office-text-link"
              href={officeHref('/admin/visits', { from: today, to: today })}
            >
              <CalendarDays size={18} aria-hidden />
              Календарь на сегодня
            </Link>
          }
        >
          {slot('visits', ['visits', 'nextVisit'], <OfficeListSkeleton />)}
        </Panel>
      </div>
      <section className="office-analytics" aria-labelledby="analytics-heading">
        <div className="office-analytics-heading">
          <h2 id="analytics-heading">Поток заявок</h2>
          <p>Поступление и обработка за выбранный период</p>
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
              <OfficeFilterGroup title="Период">
                <OfficeDateField
                  name="from"
                  label="Начало периода"
                  initial={search.from || from}
                  error={
                    dateError?.field === 'from' ? dateError.message : undefined
                  }
                />
                <OfficeDateField
                  name="to"
                  label="Конец периода"
                  initial={search.to || until}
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
            <Panel title="Поступление заявок" heading="h3">
              {slot('arrivals', ['arrivals'], <OfficeChartSkeleton />)}
            </Panel>
            <div className="office-indicators">
              <div>
                <h3>
                  <Phone size={20} aria-hidden />
                  До первой попытки контакта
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
            <Panel title="Причины закрытия" heading="h3">
              {slot('reasons', ['reasons'], <OfficeChartSkeleton />)}
            </Panel>
          </>
        )}
      </section>
      <section className="office-analytics" aria-labelledby="planning-heading">
        <div className="office-analytics-heading">
          <h2 id="planning-heading">Планирование работ</h2>
        </div>
        <div className="office-grid office-grid-two">
          <Panel title="Часы выездов на 7 дней" heading="h3">
            {slot('load', ['loadVisits'], <OfficeChartSkeleton />)}
          </Panel>
          <Panel title="Обслуживание на 4 недели" heading="h3">
            {slot('services', ['services'], <OfficeChartSkeleton />)}
          </Panel>
        </div>
      </section>
    </>
  );
}
type DashboardData = Awaited<ReturnType<typeof officeDashboard>>;
type ResourceKey =
  | 'counts'
  | 'visits'
  | 'nextVisit'
  | 'arrivals'
  | 'contacts'
  | 'purchases'
  | 'reasons'
  | 'loadVisits'
  | 'services'
  | 'staff'
  | 'topics';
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
  const { today, from, until, visits, grouped, dateError } = data;
  const nextVisitDay = data.nextVisit && moscowDate(data.nextVisit);

  const days: string[] = [];
  for (
    let day = grouped ? firstDayOfWeek(from) : from;
    !dateError && day <= until;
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
  const arrivals: ChartRow[] = days.map((day) => {
    const start = day < from ? from : day;
    const end =
      grouped && addDays(day, 6) < until
        ? addDays(day, 6)
        : grouped
          ? until
          : day;
    return {
      label: grouped
        ? periodLabel(start, end, from.slice(0, 4) !== until.slice(0, 4))
        : compactDay.format(dayStart(day)),
      points: Object.fromEntries(
        chartSources.map(({ value: source }) => [
          source,
          data.arrivals?.find(
            (point) => point.day === day && point.source === source
          )?.total ?? 0,
        ])
      ),
      links: Object.fromEntries(
        chartSources.map(({ value: source }) => [
          source,
          officeHref('/admin/requests', {
            ...cohorts,
            from: start,
            to: end,
            source,
          }),
        ])
      ),
    };
  });
  const active = data.loadVisits ?? [];
  const load: ChartRow[] = Array.from({ length: weekdays }, (_, offset) => {
    const day = addDays(today, offset);
    const start = dayStart(day).getTime();
    const plannedMs = active.reduce((total, { visit }) => {
      if (!visit.endsAt) return total;
      const from = Math.max(start, visit.startsAt.getTime());
      const to = Math.min(start + dayMs, visit.endsAt.getTime());
      return total + Math.max(0, to - from);
    }, 0);
    return {
      label: compactDay.format(start),
      points: { total: Number((plannedMs / 3600000).toFixed(2)) },
      links: {
        total: officeHref('/admin/visits', {
          from: day,
          to: day,
          view: 'workload',
        }),
      },
    };
  });
  const services: ChartRow[] = Array.from({ length: 4 }, (_, offset) => {
    const start = addDays(today, offset * 7);
    const end = addDays(start, 6);
    return {
      label: periodLabel(start, end),
      points: {
        total: (data.services ?? [])
          .filter(({ day }) => day && day >= start && day <= end)
          .reduce((total, point) => total + point.total, 0),
      },
      links: {
        total: officeHref('/admin/equipment', { from: start, to: end }),
      },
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
    data.purchases?.find(({ status }) => status === 'completed')?.confirmed ??
    0;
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
    visits: (
      <>
        {visits === null ? (
          <p className="action-alert" role="alert">
            Не удалось загрузить выезды.
          </p>
        ) : visits.length ? (
          <ol className="office-timeline">
            {visits.map(({ visit, topic, customer }) => {
              const status = officeVisitStatus(visit);
              const anchor = 'today-visit-' + visit.id;
              return (
                <li key={visit.id} id={anchor}>
                  <Link
                    href={
                      officeHref('/admin/requests/' + visit.requestId, {
                        back: officeHref('/admin', search) + '#' + anchor,
                      }) +
                      '#visit-' +
                      visit.id
                    }
                  >
                    <span className="office-timeline-time">
                      <OfficeVisitTime
                        day={today}
                        start={visit.startsAt}
                        end={visit.endsAt}
                      />
                    </span>
                    <span className="office-timeline-body">
                      <strong>
                        {topic} №{visit.requestId}
                      </strong>
                      <span>{visit.address || customer}</span>
                    </span>
                    <Status tone={status.tone}>{status.label}</Status>
                  </Link>
                </li>
              );
            })}
          </ol>
        ) : (
          <Empty>На сегодня выездов нет.</Empty>
        )}
        {nextVisitDay && (
          <div className="office-next-visit">
            <span>Следующий день с выездами</span>
            <Link
              className="office-text-link"
              href={officeHref('/admin/visits', {
                from: nextVisitDay,
                to: nextVisitDay,
              })}
            >
              <time dateTime={nextVisitDay}>
                {fullDay.format(dayStart(nextVisitDay))}
              </time>
              <ChevronRight size={16} aria-hidden />
            </Link>
          </div>
        )}
      </>
    ),
    arrivals: (
      <>
        {data.arrivals === null ? (
          <p className="action-alert" role="alert">
            Не удалось загрузить поступление заявок.
          </p>
        ) : (
          <OfficeChart
            title="Поступление заявок"
            rows={arrivals}
            series={chartSources.map(({ value, label }) => ({
              key: value,
              label,
            }))}
            line
          />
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
    load: (
      <>
        {data.loadVisits === null ? (
          <p className="action-alert" role="alert">
            Не удалось получить расписание.
          </p>
        ) : (
          <OfficeChart
            title="Запланированное время выездов"
            rows={load}
            series={[{ key: 'total', label: 'Выезды' }]}
            unit="ч"
          />
        )}
      </>
    ),
    services: (
      <>
        {data.services === null ? (
          <p className="action-alert" role="alert">
            Не удалось загрузить обслуживание.
          </p>
        ) : (
          <OfficeChart
            title="Предстоящее обслуживание"
            rows={services}
            series={[{ key: 'total', label: 'Установки' }]}
          />
        )}
      </>
    ),
    contacts: (
      <>
        <div className="office-indicator-result">
          {data.contacts === null ? (
            <p role="alert">Не удалось загрузить данные.</p>
          ) : data.contacts.median == null ? (
            <p>Нет зарегистрированных попыток</p>
          ) : (
            <>
              <strong>{duration(data.contacts.median)}</strong>
              <p>Медиана по заявкам с попыткой контакта</p>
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
                С попыткой контакта
              </Link>
            )}
            <Link
              href={officeHref('/admin/requests', {
                ...cohorts,
                from,
                to: until,
                view: 'uncontacted',
              })}
            >
              Без попытки контакта ({data.contacts.uncontacted})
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

function workQueues(today: string) {
  return [
    {
      title: 'Просрочен контакт',
      key: 'overdue',
      href: '/admin/requests?view=overdue',
    },
    {
      title: 'Без ответственного',
      key: 'unassigned',
      href: '/admin/requests?view=unassigned',
    },
    {
      title: 'Ждут подтверждения сегодня',
      key: 'unconfirmed',
      href: officeHref('/admin/visits', {
        from: today,
        to: today,
        view: 'pending',
      }),
    },
    {
      title: 'Просрочено обслуживание',
      key: 'service',
      href: '/admin/equipment?view=overdue',
    },
    {
      title: 'Отзывы на модерации',
      key: 'reviews',
      href: '/admin/reviews?moderation=new',
    },
    {
      title: 'Связаться после ошибки отправки',
      key: 'failed',
      href: '/admin/notifications?view=failed',
    },
    {
      title: 'Уточнить выезд',
      key: 'clarify',
      href: '/admin/visits?view=clarify&scope=all',
    },
  ] as const;
}
