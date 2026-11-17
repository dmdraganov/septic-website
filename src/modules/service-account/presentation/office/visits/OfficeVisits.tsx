import { OfficeFilterForm } from '../OfficeFilterForm';
import Link from 'next/link';
import { moscowDate } from '../../../domain/service-account';
import {
  parseOfficeDate,
  addDays,
  dayStart,
  officeDateRangeError,
} from '../../../domain/office-date';
import { crewRows, visitRows } from '../../../infra/office/visits.queries';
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
  clock,
  Disclosure,
  Empty,
  fullDay,
  Heading,
  officeHref,
  Panel,
  Status,
  when,
} from '../office-ui';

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
  const [visits, crews] = await Promise.all([
    dateError ? [] : visitRows(from, to, crew, filter, allClarifications),
    crewRows(),
  ]);
  const days: string[] = [];
  if (allClarifications)
    days.push(
      ...new Set(visits.map(({ visit }) => moscowDate(visit.startsAt)))
    );
  else if (!dateError)
    for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  const single = !allClarifications && (dayMode || from === to);
  const nextVisitDay = visits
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
  return (
    <>
      <Heading
        title="Выезды"
        description="Расписание бригад по московскому времени"
        action={
          <Link
            className="action-button action-secondary"
            href="/admin/requests?status=open"
          >
            Открытые заявки
          </Link>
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
            options={[
              { value: '', label: 'Все выезды' },
              { value: 'pending', label: 'Ждут подтверждения' },
              { value: 'active', label: 'Активные выезды' },
              { value: 'clarify', label: 'Требуют уточнения' },
              { value: 'confirmed', label: visitLabels.confirmed },
              { value: 'completed', label: visitLabels.completed },
              { value: 'cancelled', label: visitLabels.cancelled },
              { value: 'missed', label: visitLabels.missed },
            ]}
          />
        )}
        <button className="action-button action-secondary">Показать</button>
      </OfficeFilterForm>
      {!dateError && (
        <Panel
          className="office-visit-schedule"
          title={
            allClarifications
              ? 'Выезды, требующие уточнения'
              : single
                ? fullDay.format(dayStart(from))
                : fullDay.format(dayStart(from)) +
                  ' — ' +
                  fullDay.format(dayStart(to))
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
          {!visits.length && (
            <Empty>
              {allClarifications
                ? 'Нет выездов, требующих уточнения.'
                : 'В этом периоде выездов нет.'}
            </Empty>
          )}
          {!!visits.length && (
            <div
              className="office-calendar"
              data-single={single || allClarifications}
              data-week={days.length === 7 && !allClarifications}
            >
              {days.map((day) => {
                const items = visits.filter(
                  ({ visit }) =>
                    moscowDate(visit.startsAt) <= day &&
                    moscowDate(
                      visit.endsAt
                        ? new Date(visit.endsAt.getTime() - 1)
                        : visit.startsAt
                    ) >= day
                );
                return (
                  <section
                    key={day}
                    className="office-calendar-day"
                    data-today={day === today}
                    data-next={day === nextVisitDay}
                    data-empty={!items.length}
                  >
                    <h3>{fullDay.format(dayStart(day))}</h3>
                    {day === today ? (
                      <small>Сегодня</small>
                    ) : (
                      day === nextVisitDay && <small>Ближайшие выезды</small>
                    )}
                    {items.length ? (
                      <ol>
                        {items.map(({ visit, crew, topic }) => (
                          <li key={visit.id}>
                            <Link
                              href={
                                officeHref(
                                  '/admin/requests/' + visit.requestId,
                                  {
                                    back: allClarifications
                                      ? officeHref('/admin/visits', search)
                                      : calendarHref(from, to),
                                  }
                                ) + '#visits'
                              }
                            >
                              <strong>
                                <time dateTime={visit.startsAt.toISOString()}>
                                  {moscowDate(visit.startsAt) === day
                                    ? clock.format(visit.startsAt)
                                    : when.format(visit.startsAt)}
                                </time>
                                {visit.endsAt && (
                                  <>
                                    –
                                    <time dateTime={visit.endsAt.toISOString()}>
                                      {moscowDate(visit.endsAt) === day
                                        ? clock.format(visit.endsAt)
                                        : when.format(visit.endsAt)}
                                    </time>
                                  </>
                                )}
                              </strong>
                              <span>
                                {topic} №{visit.requestId}
                              </span>
                              <small>{crew ?? 'Бригада не указана'}</small>
                              {visit.address && <small>{visit.address}</small>}
                              <Status
                                tone={
                                  visit.status === 'scheduled'
                                    ? 'attention'
                                    : visit.status === 'confirmed'
                                      ? 'good'
                                      : 'neutral'
                                }
                              >
                                {visit.status === 'scheduled' &&
                                (!visit.crewId ||
                                  !visit.endsAt ||
                                  !visit.address ||
                                  !visit.contact)
                                  ? 'Уточнить выезд'
                                  : visitLabels[visit.status]}
                              </Status>
                            </Link>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p>Нет выездов</p>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </Panel>
      )}
      {admin && (
        <Panel title="Бригады">
          {crews.map((item) => (
            <Disclosure
              key={item.id}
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
