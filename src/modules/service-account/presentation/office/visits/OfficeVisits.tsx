import type { ReactNode } from 'react';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import {
  LinesSkeleton,
  FieldSkeleton,
} from '@/shared/presentation/components/DataSkeleton';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
import { OfficeFilterBar, OfficeFilterOption } from '../OfficeFilterBar';
import Link from 'next/link';
import { moscowDate } from '../../../domain/service-account';
import {
  parseOfficeDate,
  addDays,
  dayStart,
  officeDateRangeError,
} from '../../../domain/office-date';
import { crewRows, visitRows } from '../../../infra/office/visits.queries';
import { paginateOffice, rowTotal } from '../../../infra/office/pagination';
import {
  integer,
  type Search,
} from '@/modules/service-account/domain/office-search';
import { visitLabels } from '../labels';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeDateField } from '../OfficeDateField';
import { OfficeForm } from '../OfficeForm';
import { officeAction } from '../office-actions';
import {
  Disclosure,
  Empty,
  fullDay,
  Heading,
  officeHref,
  OfficePagination,
  OfficeViewNav,
  Panel,
  Status,
  officeVisitStatus,
  OfficeVisitTime,
} from '../office-ui';

const statusOptions = [
  { value: '', label: 'Все выезды' },
  { value: 'pending', label: 'Ждут подтверждения' },
  { value: 'active', label: 'Активные выезды' },
  { value: 'workload', label: 'Выезды в расчёте загрузки' },
  { value: 'clarify', label: 'Требуют уточнения' },
  { value: 'confirmed', label: visitLabels.confirmed },
  { value: 'completed', label: visitLabels.completed },
  { value: 'cancelled', label: visitLabels.cancelled },
  { value: 'missed', label: visitLabels.missed },
];

const calendarDayWithYear = new Intl.DateTimeFormat('ru-RU', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Moscow',
});

export function OfficeVisits({
  search,
  admin,
}: {
  search: Search;
  admin: boolean;
}) {
  const today = moscowDate();
  const dayMode = search.period === 'day';
  const filter = search.view;
  const crew = integer(search.crew);
  const allClarifications =
    filter === 'clarify' &&
    (search.scope === 'all' || (!search.from && !search.to));
  function monday(day: string) {
    const weekday = new Date(day + 'T12:00:00Z').getUTCDay();
    return addDays(day, -((weekday + 6) % 7));
  }
  const from =
    parseOfficeDate(search.from) ?? (dayMode ? today : monday(today));
  const to = dayMode ? from : (parseOfficeDate(search.to) ?? addDays(from, 6));
  const dateError = allClarifications
    ? undefined
    : officeDateRangeError(
        search.from,
        dayMode ? undefined : search.to,
        from,
        to,
        31
      );

  const visitsPromise = Promise.all([
    dateError || allClarifications ? [] : visitRows(from, to, crew, filter),
    allClarifications
      ? paginateClarifications(search, from, to, crew, filter)
      : null,
  ]);
  const crewsPromise = crewRows();
  const days: string[] = [];
  if (!allClarifications && !dateError)
    for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  const single = !allClarifications && (dayMode || from === to);
  const selectedDay = from <= today && today <= to ? today : from;
  const selectedWeek = monday(selectedDay);
  const calendarHref = (start: string, end: string) =>
    officeHref('/admin/visits', {
      from: start,
      to: end,
      crew: search.crew,
      view: filter,
    });
  const previous = calendarHref(
    addDays(from, -days.length),
    addDays(to, -days.length)
  );
  const next = calendarHref(
    addDays(from, days.length),
    addDays(to, days.length)
  );
  const clearFilters = { from, to, period: single ? 'day' : undefined };
  const statusLabel = statusOptions.find(
    ({ value }) => value === filter
  )?.label;
  function slot(
    name: keyof ReturnType<typeof visitSlots>,
    fallback: ReactNode,
    day?: string
  ) {
    const value: Promise<Parameters<typeof visitSlots>[0]['data']> =
      name === 'crews' || name === 'crewFilter'
        ? crewsPromise.then((crews) => [[], null, crews])
        : visitsPromise.then(([periodVisits, clarifications]) => [
            periodVisits,
            clarifications,
            [],
          ]);
    return (
      <AsyncRegion
        value={value}
        resetKey={JSON.stringify(search)}
        fallback={fallback}
      >
        {(data) => {
          const result = visitSlots({ search, admin, data })[name];
          return name === 'days'
            ? (result as Map<string, ReactNode>).get(day!)
            : (result as ReactNode);
        }}
      </AsyncRegion>
    );
  }
  return (
    <>
      <Heading
        title="Выезды"
        description="Расписание бригад по московскому времени"
        action={
          <div className="action-row">
            <Link
              className="action-button action-secondary"
              href="/admin/requests?status=open"
            >
              Открытые заявки
            </Link>
            {admin && (
              <Link className="office-text-link" href="#crews">
                К бригадам
              </Link>
            )}
          </div>
        }
      />
      <OfficeViewNav
        label="Вид календаря"
        items={[
          {
            href: calendarHref(selectedWeek, addDays(selectedWeek, 6)),
            label: (
              <>
                <span className="office-calendar-week">Неделя</span>
                <span className="office-calendar-agenda">Список на неделю</span>
              </>
            ),
            current: !single && !allClarifications && days.length === 7,
          },
          {
            href: calendarHref(selectedDay, selectedDay),
            label: 'День',
            current: single,
          },
          ...(filter === 'clarify'
            ? [
                {
                  href: officeHref('/admin/visits', {
                    view: 'clarify',
                    scope: 'all',
                    crew: search.crew,
                  }),
                  label: 'Уточнения за все даты',
                  current: allClarifications,
                },
              ]
            : []),
        ]}
      />
      <OfficeFilterBar
        action="/admin/visits"
        label="Фильтры выездов"
        search={search}
        reset={clearFilters}
        hidden={
          <Hidden
            fields={{
              period: single ? 'day' : undefined,
              view: allClarifications ? 'clarify' : undefined,
              scope: allClarifications ? 'all' : undefined,
            }}
          />
        }
        filters={[
          {
            name: 'crew',
            label: 'Бригада',
            advanced: true,
            value: search.crew && (
              <OfficeFilterOption id={search.crew} options={crewsPromise} />
            ),
          },
          {
            name: 'view',
            related: filter ? ['scope'] : undefined,
            label: 'Статус',
            advanced: !allClarifications,
            value: statusLabel,
          },
        ]}
        advanced={
          <>
            {slot(
              'crewFilter',
              <FieldSkeleton name="crew" label="Бригада" value={search.crew} />
            )}
            {!allClarifications && (
              <Field
                name="view"
                label="Статус"
                initial={filter}
                options={statusOptions}
              />
            )}
          </>
        }
      >
        {!allClarifications && (
          <>
            <OfficeDateField
              name="from"
              label={single ? 'Дата выездов' : 'Начало периода'}
              initial={search.from || from}
              error={
                dateError?.field === 'from' ? dateError.message : undefined
              }
            />
            {!single && (
              <OfficeDateField
                name="to"
                label="Конец периода"
                initial={search.to || to}
                error={
                  dateError?.field === 'to' ? dateError.message : undefined
                }
              />
            )}
          </>
        )}
      </OfficeFilterBar>
      {!dateError && (
        <Panel
          className="office-visit-schedule"
          id="visit-calendar"
          title={
            allClarifications
              ? 'Выезды, требующие уточнения'
              : single
                ? fullDay.format(dayStart(from))
                : fullDay.format(dayStart(from)) +
                  ' — ' +
                  fullDay.format(dayStart(to))
          }
          count={
            allClarifications
              ? slot('count', <Skeleton className="h-4 w-8" />)
              : undefined
          }
          action={
            !allClarifications && (
              <nav className="action-row" aria-label="Период выездов">
                <Link href={previous}>
                  {single
                    ? 'Предыдущий день'
                    : days.length === 7
                      ? 'Предыдущая неделя'
                      : 'Предыдущий период'}
                </Link>
                <Link href={calendarHref(today, today)}>Сегодня</Link>
                <Link href={next}>
                  {single
                    ? 'Следующий день'
                    : days.length === 7
                      ? 'Следующая неделя'
                      : 'Следующий период'}
                </Link>
              </nav>
            )
          }
        >
          {allClarifications ? (
            slot('calendar', <LinesSkeleton lines={5} />)
          ) : (
            <div className="office-calendar" data-single={single}>
              {days.map((day) => (
                <section
                  className="office-calendar-day"
                  data-today={day === today}
                  key={day}
                >
                  <h3>{fullDay.format(dayStart(day))}</h3>
                  {slot('days', <LinesSkeleton />, day)}
                </section>
              ))}
            </div>
          )}
        </Panel>
      )}
      {admin && (
        <Panel id="crews" title="Бригады">
          {slot('crews', <LinesSkeleton lines={4} />)}
          <Disclosure title="Добавить бригаду">
            <OfficeForm action={officeAction} submit="Добавить бригаду">
              <Hidden fields={{ operation: 'crew' }} />
              <Field name="name" label="Название" maxLength={100} required />
              <label className="action-check">
                <input type="checkbox" name="active" defaultChecked />
                Доступна для назначения выездов
              </label>
            </OfficeForm>
          </Disclosure>
        </Panel>
      )}
    </>
  );
}
function visitSlots({
  search,

  data,
}: {
  search: Search;
  admin: boolean;
  data: readonly [
    Awaited<ReturnType<typeof visitRows>>,
    Awaited<ReturnType<typeof paginateClarifications>> | null,
    Awaited<ReturnType<typeof crewRows>>,
  ];
}) {
  const today = moscowDate();
  const dayMode = search.period === 'day';
  const filter = search.view;
  const crew = integer(search.crew);
  const allClarifications =
    filter === 'clarify' &&
    (search.scope === 'all' || (!search.from && !search.to));
  function monday(day: string) {
    const weekday = new Date(day + 'T12:00:00Z').getUTCDay();
    return addDays(day, -((weekday + 6) % 7));
  }
  const from =
    parseOfficeDate(search.from) ?? (dayMode ? today : monday(today));
  const to = dayMode ? from : (parseOfficeDate(search.to) ?? addDays(from, 6));
  const dateError = allClarifications
    ? undefined
    : officeDateRangeError(
        search.from,
        dayMode ? undefined : search.to,
        from,
        to,
        31
      );
  const [periodVisits, clarifications, crews] = data;
  const visits = clarifications?.rows ?? periodVisits;
  const byDay = new Map<string, typeof visits>();
  if (!allClarifications && !dateError)
    for (let day = from; day <= to; day = addDays(day, 1)) byDay.set(day, []);
  for (const row of visits) {
    const { visit } = row;
    const first = moscowDate(visit.startsAt);
    if (allClarifications) {
      const items = byDay.get(first);
      if (items) items.push(row);
      else byDay.set(first, [row]);
      continue;
    }
    const last = moscowDate(
      visit.endsAt ? new Date(visit.endsAt.getTime() - 1) : visit.startsAt
    );
    for (
      let day = first < from ? from : first;
      day <= last && day <= to;
      day = addDays(day, 1)
    )
      byDay.get(day)?.push(row);
  }
  const days = [...byDay.keys()];
  const single = !allClarifications && (dayMode || from === to);
  const nextVisitDay = visits
    .filter(
      ({ visit }) =>
        visit.status === 'scheduled' || visit.status === 'confirmed'
    )
    .map(({ visit }) => moscowDate(visit.startsAt))
    .find((day) => day >= today && days.includes(day));

  const calendarHref = (start: string, end: string) =>
    officeHref('/admin/visits', {
      from: start,
      to: end,
      crew: search.crew,
      view: filter,
    });

  return {
    calendar: (
      <>
        {!visits.length && (
          <Empty>
            {allClarifications
              ? 'Нет выездов, требующих уточнения.'
              : crew || filter
                ? 'Выездов с такими фильтрами нет. Сбросьте фильтры или выберите другой период.'
                : 'В этом периоде выездов нет.'}
          </Empty>
        )}
        {!!visits.length && (
          <div
            className="office-calendar"
            data-single={single || allClarifications}
          >
            {[...byDay].map(([day, items]) => {
              return (
                <section
                  key={day}
                  className="office-calendar-day"
                  data-today={day === today}
                  data-next={day === nextVisitDay}
                  data-empty={!items.length}
                >
                  <h3>
                    {(allClarifications ? calendarDayWithYear : fullDay).format(
                      dayStart(day)
                    )}
                  </h3>
                  {day === today ? (
                    <small>Сегодня</small>
                  ) : (
                    day === nextVisitDay && <small>Ближайшие выезды</small>
                  )}
                  {items.length ? (
                    <ol>
                      {items.map(({ visit, crew, topic }) => {
                        const status = officeVisitStatus(visit);
                        const visitAnchor = `calendar-visit-${day}-${visit.id}`;
                        return (
                          <li key={visit.id} id={visitAnchor}>
                            <Link
                              href={
                                officeHref(
                                  '/admin/requests/' + visit.requestId,
                                  {
                                    back:
                                      (clarifications
                                        ? officeHref('/admin/visits', {
                                            ...search,
                                            page: String(clarifications.page),
                                          })
                                        : calendarHref(from, to)) +
                                      '#' +
                                      visitAnchor,
                                  }
                                ) +
                                '#visit-' +
                                visit.id
                              }
                            >
                              <strong>
                                <OfficeVisitTime
                                  day={day}
                                  start={visit.startsAt}
                                  end={visit.endsAt}
                                />
                              </strong>
                              <span>
                                {topic} №{visit.requestId}
                              </span>
                              <small>{crew ?? 'Бригада не указана'}</small>
                              {visit.address && <small>{visit.address}</small>}
                              <Status tone={status.tone}>{status.label}</Status>
                            </Link>
                          </li>
                        );
                      })}
                    </ol>
                  ) : (
                    <p>Нет выездов</p>
                  )}
                </section>
              );
            })}
          </div>
        )}
        {clarifications && (
          <OfficePagination
            path="/admin/visits"
            search={search}
            pagination={clarifications}
            label="Страницы выездов для уточнения"
            anchor="visit-calendar"
          />
        )}
      </>
    ),
    count: clarifications?.total,
    days: new Map(
      [...byDay].map(([day, items]) => [
        day,
        <>
          {day === today ? (
            <small>Сегодня</small>
          ) : (
            day === nextVisitDay && <small>Ближайшие выезды</small>
          )}
          {items.length ? (
            <ol>
              {items.map(({ visit, crew, topic }) => {
                const status = officeVisitStatus(visit);
                const visitAnchor = `calendar-visit-${day}-${visit.id}`;
                return (
                  <li key={visit.id} id={visitAnchor}>
                    <Link
                      href={
                        officeHref('/admin/requests/' + visit.requestId, {
                          back:
                            (clarifications
                              ? officeHref('/admin/visits', {
                                  ...search,
                                  page: String(clarifications.page),
                                })
                              : calendarHref(from, to)) +
                            '#' +
                            visitAnchor,
                        }) +
                        '#visit-' +
                        visit.id
                      }
                    >
                      <strong>
                        <OfficeVisitTime
                          day={day}
                          start={visit.startsAt}
                          end={visit.endsAt}
                        />
                      </strong>
                      <span>
                        {topic} №{visit.requestId}
                      </span>
                      <small>{crew ?? 'Бригада не указана'}</small>
                      {visit.address && <small>{visit.address}</small>}
                      <Status tone={status.tone}>{status.label}</Status>
                    </Link>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p>Нет выездов</p>
          )}
        </>,
      ])
    ),
    crewFilter: (
      <Field
        name="crew"
        label="Бригада"
        initial={crew}
        options={[
          { value: '', label: 'Все бригады' },
          ...crews.map((item) => ({ value: item.id, label: item.name })),
        ]}
      />
    ),
    crews: (
      <>
        {crews.map((item) => (
          <Disclosure
            key={item.id}
            id={'crew-' + item.id}
            title={
              <span className="office-meta">
                <span>{item.name}</span>
                {!item.active && <Status>Отключена</Status>}
              </span>
            }
          >
            <OfficeForm action={officeAction} submit="Сохранить бригаду">
              <Hidden fields={{ operation: 'crew', crewId: item.id }} />
              <Field
                name="name"
                label="Название"
                initial={item.name}
                maxLength={100}
                required
              />
              <label className="action-check">
                <input
                  type="checkbox"
                  name="active"
                  defaultChecked={item.active}
                />
                Доступна для назначения выездов
              </label>
            </OfficeForm>
          </Disclosure>
        ))}
      </>
    ),
  };
}
function paginateClarifications(
  search: Search,
  from: string,
  to: string,
  crew: number | undefined,
  filter: string | undefined
) {
  return paginateOffice(
    search,
    (limit, offset) =>
      visitRows(from, to, crew, filter, true, { limit, offset }),
    rowTotal
  );
}
