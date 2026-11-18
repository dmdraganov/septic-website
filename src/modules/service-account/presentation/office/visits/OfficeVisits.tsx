import { OfficeFilterForm, OfficeFilterSubmit } from '../OfficeFilterForm';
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

export async function OfficeVisits({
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
  const [periodVisits, clarifications, crews] = await Promise.all([
    dateError || allClarifications ? [] : visitRows(from, to, crew, filter),
    allClarifications
      ? paginateOffice(
          search,
          (limit, offset) =>
            visitRows(from, to, crew, filter, true, { limit, offset }),
          rowTotal
        )
      : null,
    crewRows(),
  ]);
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
  const clearFilters = officeHref('/admin/visits', {
    from,
    to,
    period: single ? 'day' : undefined,
  });
  const statusLabel = statusOptions.find(
    ({ value }) => value === filter
  )?.label;
  const crewLabel = crews.find(({ id }) => id === crew)?.name;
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
      <nav className="office-tabs" aria-label="Вид календаря">
        <Link
          href={calendarHref(selectedWeek, addDays(selectedWeek, 6))}
          aria-current={
            !single && !allClarifications && days.length === 7
              ? 'page'
              : undefined
          }
        >
          <span className="office-calendar-week">Неделя</span>
          <span className="office-calendar-agenda">Список на неделю</span>
        </Link>
        <Link
          href={calendarHref(selectedDay, selectedDay)}
          aria-current={single ? 'page' : undefined}
        >
          День
        </Link>
        {filter === 'clarify' && (
          <Link
            href={officeHref('/admin/visits', {
              view: 'clarify',
              scope: 'all',
              crew: search.crew,
            })}
            aria-current={allClarifications ? 'page' : undefined}
          >
            Уточнения за все даты
          </Link>
        )}
      </nav>
      <OfficeFilterForm
        key={JSON.stringify(search)}
        className="office-filters office-visit-filters"
        action="/admin/visits"
      >
        {single && <Hidden fields={{ period: 'day' }} />}
        {allClarifications ? (
          <Hidden fields={{ view: 'clarify', scope: 'all' }} />
        ) : (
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
        <Field
          name="crew"
          label="Бригада"
          initial={crew}
          options={[
            { value: '', label: 'Все бригады' },
            ...crews.map((item) => ({ value: item.id, label: item.name })),
          ]}
        />
        {!allClarifications && (
          <Field
            name="view"
            label="Статус"
            initial={filter}
            options={statusOptions}
          />
        )}
        <OfficeFilterSubmit>Показать</OfficeFilterSubmit>
        {(crew || filter) && (
          <Link className="office-text-link" href={clearFilters}>
            Сбросить фильтры
          </Link>
        )}
      </OfficeFilterForm>
      {(crew || filter) && (
        <p className="office-meta office-muted">
          {crew ? <span>Бригада: {crewLabel ?? 'Недоступна'}</span> : null}
          {statusLabel && <span>Статус: {statusLabel}</span>}
        </p>
      )}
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
          count={clarifications?.total}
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
              data-week={days.length === 7 && !allClarifications}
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
                      {(allClarifications
                        ? calendarDayWithYear
                        : fullDay
                      ).format(dayStart(day))}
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
                                {visit.address && (
                                  <small>{visit.address}</small>
                                )}
                                <Status tone={status.tone}>
                                  {status.label}
                                </Status>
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
        </Panel>
      )}
      {admin && (
        <Panel id="crews" title="Бригады">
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
