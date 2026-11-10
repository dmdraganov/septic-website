import Link from 'next/link';
import { CalendarDays, ChevronRight, ClipboardPlus, Phone } from 'lucide-react';
import {
  addDays,
  dayStart,
  crewRows,
  officeDashboard,
  requestTopics,
  sources,
  staffDirectory,
  value,
  visitLabels,
  type Search,
} from '../../infra/office-queries';
import { closeReasons } from '../../application/office-commands';
import { Field, OfficeDateField } from './OfficeForm';
import { OfficeChart, type ChartRow } from './OfficeChart';
import {
  clock,
  compactDay,
  Empty,
  fullDay,
  Heading,
  officeHref,
  Panel,
  Status,
} from './office-ui';

const weekdays = 7;
const dayMs = 86400000;
const sourceOptions = Object.entries(sources).map(([value, label]) => ({
  value,
  label,
}));
const compactMinutes = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 1,
});

function firstDayOfWeek(day: string) {
  const weekday = new Date(day + 'T12:00:00Z').getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}

export async function OfficeDashboard({
  search,
  actorId,
}: {
  search: Search;
  actorId: number;
}) {
  const [data, staff, topics, crewDirectory] = await Promise.all([
    officeDashboard(search, actorId),
    staffDirectory().catch(() => null),
    requestTopics().catch(() => null),
    crewRows().catch(() => null),
  ]);
  const { today, from, until, counts, visits, grouped } = data;
  const work = counts
    ? [
        {
          title: 'Просрочен контакт',
          count: counts.overdue,
          href: '/admin/requests?view=overdue',
        },
        {
          title: 'Без ответственного',
          count: counts.unassigned,
          href: '/admin/requests?view=unassigned',
        },
        {
          title: 'Выезды без подтверждения',
          count: counts.unconfirmed,
          href: officeHref('/admin/visits', {
            from: today,
            to: today,
            view: 'pending',
          }),
        },
        {
          title: 'Просрочено обслуживание',
          count: counts.service,
          href: '/admin/equipment?view=overdue',
        },
        {
          title: 'Отзывы на модерации',
          count: counts.reviews,
          href: '/admin/reviews?view=new',
        },
        {
          title: 'Ошибки уведомлений',
          count: counts.failed,
          href: '/admin/notifications?view=failed',
        },
        {
          title: 'Уточнить выезд',
          count: counts.clarify,
          href: '/admin/visits?view=clarify',
        },
      ]
    : null;
  const days: string[] = [];
  for (
    let day = grouped ? firstDayOfWeek(from) : from;
    day <= until;
    day = addDays(day, grouped ? 7 : 1)
  )
    days.push(day);
  const chartSources = sourceOptions.filter(
    ({ value: source }) =>
      !value(search, 'source') || source === value(search, 'source')
  );
  const cohorts = {
    topic: value(search, 'topic'),
    assignee: value(search, 'assignee'),
    source: value(search, 'source'),
  };
  const arrivals: ChartRow[] = days.map((day) => {
    const start = day < from ? from : day;
    const end =
      grouped && addDays(day, 6) < until
        ? addDays(day, 6)
        : grouped
          ? until
          : day;
    return {
      label: compactDay.format(dayStart(day)),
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
  const active = (data.loadVisits ?? []).filter(
    ({ visit, crew }) =>
      crew &&
      visit.crewId &&
      visit.endsAt &&
      (visit.status === 'scheduled' || visit.status === 'confirmed')
  );
  const crews = (crewDirectory ?? [])
    .filter(
      (crew) =>
        crew.active || active.some(({ visit }) => visit.crewId === crew.id)
    )
    .map(({ id, name }) => [String(id), name] as const);
  const load: ChartRow[] = Array.from({ length: weekdays }, (_, offset) => {
    const day = addDays(today, offset);
    const start = dayStart(day).getTime();
    return {
      label: compactDay.format(start),
      points: Object.fromEntries(
        crews.map(([key]) => [
          key,
          Number(
            (
              active
                .filter(({ visit }) => String(visit.crewId) === key)
                .reduce(
                  (total, { visit }) =>
                    total +
                    Math.max(
                      0,
                      Math.min(start + dayMs, visit.endsAt!.getTime()) -
                        Math.max(start, visit.startsAt.getTime())
                    ),
                  0
                ) / 3600000
            ).toFixed(2)
          ),
        ])
      ),
      links: Object.fromEntries(
        crews.map(([key]) => [
          key,
          officeHref('/admin/visits', {
            from: day,
            to: day,
            crew: key,
            view: 'active',
          }),
        ])
      ),
    };
  });
  const services: ChartRow[] = Array.from({ length: 4 }, (_, offset) => {
    const start = addDays(today, offset * 7);
    const end = addDays(start, 6);
    return {
      label: compactDay.format(dayStart(start)),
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
    .filter(({ status }) => status !== 'completed' && status !== 'cancelled')
    .reduce((total, row) => total + row.total, 0);
  const purchaseTopic = topics?.find(({ code }) => code === 'purchase');
  const purchaseHref = officeHref('/admin/requests', {
    ...cohorts,
    from,
    to: until,
    topic: purchaseTopic ? String(purchaseTopic.id) : undefined,
  });
  return (
    <>
      <Heading
        title="Сегодня"
        description={fullDay.format(dayStart(today)) + ' · московское время'}
        action={
          <Link className="office-button" href="/admin/requests/new">
            <ClipboardPlus size={19} aria-hidden />
            Новая заявка
          </Link>
        }
      />
      <div className="office-daily">
        <Panel title="Требуют внимания" className="office-attention">
          {work ? (
            <ul className="office-task-list">
              {work.map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>
                    <span className="office-task-count">{item.count}</span>
                    <span>{item.title}</span>
                    <ChevronRight size={16} aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="office-alert" role="alert">
              Не удалось загрузить рабочие счётчики.
            </p>
          )}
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
          {visits === null ? (
            <p className="office-alert" role="alert">
              Не удалось загрузить выезды.
            </p>
          ) : visits.length ? (
            <ol className="office-timeline">
              {visits.map(({ visit, crew, topic, customer }) => (
                <li key={visit.id}>
                  <Link href={'/admin/requests/' + visit.requestId + '#visits'}>
                    <span className="office-timeline-time">
                      {clock.format(visit.startsAt)}
                      {visit.endsAt ? '–' + clock.format(visit.endsAt) : ''}
                    </span>
                    <span className="office-timeline-body">
                      <strong>{topic}</strong>
                      <span>{visit.address || customer}</span>
                      <span>{crew ?? 'Бригада не указана'}</span>
                    </span>
                    <Status
                      tone={
                        visit.status === 'scheduled'
                          ? 'attention'
                          : visit.status === 'confirmed'
                            ? 'good'
                            : 'neutral'
                      }
                    >
                      {visit.endsAt && crew
                        ? visitLabels[visit.status]
                        : 'Уточнить выезд'}
                    </Status>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <div className="office-open-day">
              <CalendarDays size={28} aria-hidden />
              <p>На сегодня выездов нет.</p>
              <Link
                className="office-text-link"
                href="/admin/requests?status=open"
              >
                Открыть заявки
              </Link>
            </div>
          )}
        </Panel>
      </div>
      <section className="office-analytics" aria-labelledby="analytics-heading">
        <div className="office-analytics-heading">
          <h2 id="analytics-heading">Поток заявок</h2>
          <p>Поступление и обработка за выбранный период</p>
        </div>
        <form className="office-filters" action="/admin" method="get">
          <OfficeDateField name="from" label="С" initial={from} />
          <OfficeDateField name="to" label="По" initial={until} />
          <Field
            name="source"
            label="Источник"
            initial={cohorts.source}
            options={[{ value: '', label: 'Все источники' }, ...sourceOptions]}
          />
          <Field
            name="topic"
            label="Тема"
            initial={cohorts.topic}
            options={[
              { value: '', label: 'Все темы' },
              ...(topics ?? []).map((item) => ({
                value: item.id,
                label: item.name,
              })),
            ]}
          />
          <Field
            name="assignee"
            label="Ответственный"
            initial={cohorts.assignee}
            options={[
              { value: '', label: 'Все сотрудники' },
              ...(staff ?? []).map((item) => ({
                value: item.id,
                label: item.name ?? item.email,
              })),
            ]}
          />
          <button className="office-button office-secondary">Применить</button>
        </form>
        <Panel title="Поступление заявок">
          {data.arrivals === null ? (
            <p className="office-alert" role="alert">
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
        </Panel>
        <div className="office-indicators">
          <div>
            <Phone size={21} aria-hidden />
            <span>До первой попытки контакта</span>
            <strong>
              {data.contacts === null ? (
                'Ошибка загрузки'
              ) : data.contacts.median == null ? (
                'Нет данных'
              ) : (
                <Link
                  href={officeHref('/admin/requests', {
                    ...cohorts,
                    from,
                    to: until,
                    view: 'contacted',
                  })}
                >
                  {compactMinutes.format(data.contacts.median) + ' мин'}
                </Link>
              )}
            </strong>
            {data.contacts && (
              <Link
                href={officeHref('/admin/requests', {
                  ...cohorts,
                  from,
                  to: until,
                  view: 'uncontacted',
                })}
              >
                Без попытки контакта — {data.contacts.uncontacted}
              </Link>
            )}
          </div>
          <div>
            <ClipboardPlus size={21} aria-hidden />
            <span>Подтверждённые покупки</span>
            <strong>
              {data.purchases === null
                ? 'Ошибка загрузки'
                : purchaseTotal
                  ? Math.round((purchases / purchaseTotal) * 100) + '%'
                  : 'Нет данных'}
            </strong>
            {purchaseTotal > 0 && (
              <div className="office-actions">
                <Link href={purchaseHref}>
                  {purchaseTotal} заявок на покупку
                </Link>
                <Link
                  href={officeHref('/admin/requests', {
                    ...cohorts,
                    from,
                    to: until,
                    topic: String(purchaseTopic?.id ?? ''),
                    status: 'completed',
                    view: 'confirmed-purchase',
                  })}
                >
                  {purchases} подтверждено
                </Link>
                <Link
                  href={officeHref('/admin/requests', {
                    ...cohorts,
                    from,
                    to: until,
                    topic: String(purchaseTopic?.id ?? ''),
                    status: 'open',
                  })}
                >
                  В работе {purchasing}
                </Link>
              </div>
            )}
          </div>
        </div>
        <div className="office-grid office-grid-two">
          <Panel title="Загрузка бригад">
            {data.loadVisits === null || crewDirectory === null ? (
              <p className="office-alert" role="alert">
                Не удалось загрузить загрузку бригад.
              </p>
            ) : (
              <OfficeChart
                title="Загрузка бригад"
                rows={load}
                series={crews.map(([key, label]) => ({ key, label }))}
                unit="ч"
              />
            )}
          </Panel>
          <Panel title="Предстоящее обслуживание">
            {data.services === null ? (
              <p className="office-alert" role="alert">
                Не удалось загрузить обслуживание.
              </p>
            ) : (
              <OfficeChart
                title="Предстоящее обслуживание"
                rows={services}
                series={[{ key: 'total', label: 'Установки' }]}
              />
            )}
          </Panel>
        </div>
        <Panel title="Причины закрытия">
          {data.reasons === null ? (
            <p className="office-alert" role="alert">
              Не удалось загрузить причины закрытия.
            </p>
          ) : reasons.length ? (
            <OfficeChart
              title="Причины закрытия"
              rows={reasons}
              series={[{ key: 'total', label: 'Заявки' }]}
            />
          ) : (
            <Empty>
              За этот период нет заявок с зафиксированной причиной закрытия.
            </Empty>
          )}
        </Panel>
      </section>
    </>
  );
}
