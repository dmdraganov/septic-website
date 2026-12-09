import type { ReactNode } from 'react';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { OfficeListSkeleton } from '../OfficeSkeletons';
import { OfficeCountSkeleton } from '../OfficeListCount';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
import { OfficeFilterBar, OfficeFilterGroup } from '../OfficeFilterBar';
import Link from 'next/link';
import { moscowDate } from '../../../domain/service-account';
import {
  parseOfficeDate,
  addDays,
  dayStart,
  officeDateRangeError,
} from '../../../domain/office-date';
import { visitRows } from '../../../infra/office/visits.queries';
import { paginateOffice, rowTotal } from '../../../infra/office/pagination';
import type { Search } from '@/modules/service-account/domain/office-search';
import { visitLabels } from '../labels';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { OfficeDateField } from '../OfficeDateField';
import styles from './visits.module.css';
import {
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
  { value: 'workload', label: 'Активные с указанным временем окончания' },
  { value: 'clarify', label: 'Требуют уточнения' },
  { value: 'confirmed', label: visitLabels.confirmed },
  { value: 'completed', label: visitLabels.completed },
  { value: 'cancelled', label: visitLabels.cancelled },
  { value: 'missed', label: visitLabels.missed },
];

const calendarDay = new Intl.DateTimeFormat('ru-RU', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'Europe/Moscow',
});

const calendarDayWithYear = new Intl.DateTimeFormat('ru-RU', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Moscow',
});

function monday(day: string) {
  const weekday = new Date(day + 'T12:00:00Z').getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}

export function OfficeVisits({ search }: { search: Search }) {
  const today = moscowDate();
  const dayMode = search.period === 'day';
  const filter = search.view;
  const allClarifications =
    filter === 'clarify' &&
    (search.scope === 'all' || (!search.from && !search.to));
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

  const days: string[] = [];
  if (!allClarifications && !dateError)
    for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  const single = !allClarifications && (dayMode || from === to);
  const selectedDay = from <= today && today <= to ? today : from;
  const selectedWeek = monday(selectedDay);
  const currentStart = single ? today : monday(today);
  const currentEnd = single ? today : addDays(currentStart, days.length - 1);
  const calendarHref = (start: string, end: string) =>
    officeHref('/admin/visits', {
      from: start,
      to: end,
      view: allClarifications ? undefined : filter,
    });
  const resetKey = JSON.stringify(search);
  const slots = Promise.all([
    dateError || allClarifications ? [] : visitRows(from, to, filter),
    allClarifications ? paginateClarifications(search, from, to, filter) : null,
  ]).then(([visits, clarifications]) =>
    visitSlots({ search, visits, clarifications, today, days, calendarHref })
  );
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
    name: 'calendar' | 'count' | 'days',
    fallback: ReactNode,
    day?: string
  ) {
    return (
      <AsyncRegion value={slots} resetKey={resetKey} fallback={fallback}>
        {(content) =>
          name === 'days' ? content.days.get(day!) : content[name]
        }
      </AsyncRegion>
    );
  }
  return (
    <>
      <Heading
        title="Выезды"
        description="Общий календарь по московскому времени"
        action={
          <Link
            className="action-button action-secondary"
            href={officeHref('/admin/requests', {
              status: 'open',
              visitDay:
                !allClarifications && !dateError && selectedDay >= today
                  ? selectedDay
                  : undefined,
            })}
          >
            {!allClarifications && !dateError && selectedDay >= today
              ? 'Назначить на ' + calendarDay.format(dayStart(selectedDay))
              : 'Открытые заявки'}
          </Link>
        }
      />
      <OfficeViewNav
        label="Разделы выездов"
        items={[
          {
            href: allClarifications
              ? calendarHref(selectedWeek, addDays(selectedWeek, 6))
              : officeHref('/admin/visits', search),
            label: 'Календарь',
            current: !allClarifications,
          },
          {
            href: officeHref('/admin/visits', {
              view: 'clarify',
              scope: 'all',
            }),
            label: 'Требуют уточнения',
            current: allClarifications,
          },
        ]}
      />
      <Panel
        className="office-visit-schedule"
        id="visit-calendar"
        title={
          allClarifications
            ? 'Выезды, требующие уточнения'
            : dateError
              ? 'Период выездов'
              : single
                ? fullDay.format(dayStart(from))
                : fullDay.format(dayStart(from)) +
                  ' — ' +
                  fullDay.format(dayStart(to))
        }
        count={
          allClarifications ? slot('count', <OfficeCountSkeleton />) : undefined
        }
        action={
          !allClarifications && (
            <div className={styles.calendarControls}>
              <OfficeViewNav
                label="Вид календаря"
                switcher
                items={[
                  {
                    href: calendarHref(selectedWeek, addDays(selectedWeek, 6)),
                    label: 'Неделя',
                    current: !single && days.length === 7,
                  },
                  {
                    href: calendarHref(selectedDay, selectedDay),
                    label: 'День',
                    current: single,
                  },
                ]}
              />
              {!dateError && (
                <nav className="action-row" aria-label="Период выездов">
                  <Link href={previous}>
                    {single
                      ? 'Предыдущий день'
                      : days.length === 7
                        ? 'Предыдущая неделя'
                        : 'Предыдущий период'}
                  </Link>
                  {(from !== currentStart || to !== currentEnd) && (
                    <Link href={calendarHref(currentStart, currentEnd)}>
                      Сегодня
                    </Link>
                  )}
                  <Link href={next}>
                    {single
                      ? 'Следующий день'
                      : days.length === 7
                        ? 'Следующая неделя'
                        : 'Следующий период'}
                  </Link>
                </nav>
              )}
            </div>
          )
        }
      >
        {!allClarifications && (
          <OfficeFilterBar
            action="/admin/visits"
            label="Фильтры выездов"
            search={search}
            openAdvanced={Boolean(dateError)}
            reset={clearFilters}
            context={{ period: single ? 'day' : undefined }}
            filters={[
              {
                name: 'view',
                label: 'Статус',
                value: statusLabel,
              },
            ]}
            advanced={
              <>
                <OfficeFilterGroup title="Период">
                  <OfficeDateField
                    name="from"
                    label={single ? 'Дата выездов' : 'Начало периода'}
                    initial={search.from || from}
                    error={
                      dateError?.field === 'from'
                        ? dateError.message
                        : undefined
                    }
                  />
                  {!single && (
                    <OfficeDateField
                      name="to"
                      label="Конец периода"
                      initial={search.to || to}
                      error={
                        dateError?.field === 'to'
                          ? dateError.message
                          : undefined
                      }
                    />
                  )}
                </OfficeFilterGroup>
                <Field
                  name="view"
                  label="Статус"
                  initial={filter}
                  options={statusOptions}
                />
              </>
            }
          />
        )}
        {allClarifications ? (
          slot('calendar', <OfficeListSkeleton />)
        ) : !dateError ? (
          <div
            className={'office-calendar' + (single ? '' : ' ' + styles.week)}
            data-single={single || undefined}
          >
            {days.map((day) => (
              <section
                className="office-calendar-day"
                data-today={day === today}
                key={day}
              >
                {!single && (
                  <h3>
                    <Link
                      className={styles.dayLink}
                      href={calendarHref(day, day)}
                      aria-label={`${calendarDay.format(dayStart(day))} — выезды за день`}
                    >
                      <time dateTime={day}>
                        {calendarDay.format(dayStart(day))}
                      </time>
                    </Link>
                  </h3>
                )}
                {slot(
                  'days',
                  <>
                    {day === today && <small>Сегодня</small>}
                    <Skeleton className="office-calendar-placeholder" />
                  </>,
                  day
                )}
              </section>
            ))}
          </div>
        ) : null}
      </Panel>
    </>
  );
}

type VisitRows = Awaited<ReturnType<typeof visitRows>>;
type ClarificationPage = Awaited<ReturnType<typeof paginateClarifications>>;

function visitSlots({
  search,
  visits,
  clarifications,
  today,
  days,
  calendarHref,
}: {
  search: Search;
  visits: VisitRows;
  clarifications: ClarificationPage | null;
  today: string;
  days: string[];
  calendarHref: (from: string, to: string) => string;
}) {
  const byDay = new Map<string, VisitRows>(days.map((day) => [day, []]));
  const [from] = days;
  const to = days.at(-1);
  for (const row of clarifications?.rows ?? visits) {
    const { visit } = row;
    const first = moscowDate(visit.startsAt);
    if (clarifications) {
      const items = byDay.get(first) ?? [];
      items.push(row);
      byDay.set(first, items);
      continue;
    }
    if (!from || !to) continue;
    const last = moscowDate(
      visit.endsAt ? new Date(visit.endsAt.getTime() - 1) : visit.startsAt
    );
    for (
      let day = first < from ? from : first;
      day <= last && day <= to;
      day = addDays(day, 1)
    ) {
      byDay.get(day)?.push(row);
    }
  }
  const back = clarifications
    ? officeHref('/admin/visits', {
        ...search,
        page: String(clarifications.page),
      })
    : from && to
      ? calendarHref(from, to)
      : '/admin/visits';

  const nextVisitDay = visits
    .filter(
      ({ visit }) =>
        visit.status === 'scheduled' || visit.status === 'confirmed'
    )
    .map(({ visit }) => moscowDate(visit.startsAt))
    .find((day) => day >= today && byDay.has(day));

  const content = new Map(
    [...byDay].map(([day, items]) => [
      day,
      <VisitDayContent
        key={day}
        day={day}
        today={today}
        nextVisitDay={nextVisitDay}
        items={items}
        back={back}
      />,
    ])
  );
  return {
    days: content,
    count: clarifications?.total,
    calendar: clarifications && (
      <>
        {content.size ? (
          <div className="office-calendar" data-single>
            {[...content].map(([day, items]) => (
              <section
                key={day}
                className="office-calendar-day"
                data-today={day === today}
              >
                <h3>{calendarDayWithYear.format(dayStart(day))}</h3>
                {items}
              </section>
            ))}
          </div>
        ) : (
          <Empty>Нет выездов, требующих уточнения.</Empty>
        )}
        <OfficePagination
          path="/admin/visits"
          search={search}
          pagination={clarifications}
          label="Страницы выездов для уточнения"
          anchor="visit-calendar"
        />
      </>
    ),
  };
}

function VisitDayContent({
  day,
  today,
  nextVisitDay,
  items,
  back,
}: {
  day: string;
  today: string;
  nextVisitDay: string | undefined;
  items: VisitRows;
  back: string;
}) {
  return (
    <>
      {day === today ? (
        <small>Сегодня</small>
      ) : (
        day === nextVisitDay && <small data-next>Ближайшие выезды</small>
      )}
      {items.length ? (
        <ol>
          {items.map(({ visit, topic }) => {
            const status = officeVisitStatus(visit);
            const anchor = `calendar-visit-${day}-${visit.id}`;
            return (
              <li key={visit.id} id={anchor}>
                <Link
                  href={
                    officeHref('/admin/requests/' + visit.requestId, {
                      back: back + '#' + anchor,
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
                  {visit.address && <small>{visit.address}</small>}
                  <Status tone={status.tone}>{status.label}</Status>
                </Link>
                {(visit.status === 'scheduled' ||
                  visit.status === 'confirmed') &&
                  visit.startsAt <= new Date() && (
                    <Link
                      className="office-text-link"
                      href={
                        officeHref('/admin/requests/' + visit.requestId, {
                          back: back + '#' + anchor,
                          focus: 'outcome',
                        }) + '#request-outcome'
                      }
                    >
                      Записать итог выезда
                    </Link>
                  )}
              </li>
            );
          })}
        </ol>
      ) : (
        <p>Нет выездов</p>
      )}
    </>
  );
}

function paginateClarifications(
  search: Search,
  from: string,
  to: string,
  filter: string | undefined
) {
  return paginateOffice(
    search,
    (limit, offset) => visitRows(from, to, filter, true, { limit, offset }),
    rowTotal
  );
}
