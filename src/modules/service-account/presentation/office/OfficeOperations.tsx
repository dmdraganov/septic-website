import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { moscowDate } from '../../domain/service-account';
import { parseOfficeDate } from '../../domain/office-date';
import {
  addDays,
  auditRows,
  clientDetail,
  clientList,
  crewRows,
  dayStart,
  equipmentDetail,
  equipmentRows,
  integer,
  notificationRows,
  productOptions,
  requestLabels,
  reviewRows,
  value,
  visitLabels,
  visitRows,
  type Search,
} from '../../infra/office-queries';
import { Field, Hidden, OfficeDateField, OfficeForm } from './OfficeForm';
import { officeAction } from './office-actions';
import {
  clock,
  DataTable,
  Disclosure,
  Empty,
  fullDay,
  Heading,
  notificationState,
  notificationTime,
  OfficePagination,
  notificationKind,
  officeHref,
  Panel,
  Status,
  when,
} from './office-ui';

const roleLabels: Record<string, string> = {
  user: 'Клиент',
  manager: 'Менеджер',
  admin: 'Администратор',
};
const moderationLabels = {
  new: 'На модерации',
  accepted: 'Одобрен',
  rejected: 'Отклонён',
};

export async function OfficeVisits({
  search,
  admin,
}: {
  search: Search;
  admin: boolean;
}) {
  const today = moscowDate();
  const dayMode = value(search, 'period') === 'day';
  function monday(day: string) {
    const weekday = new Date(day + 'T12:00:00Z').getUTCDay();
    return addDays(day, -((weekday + 6) % 7));
  }
  const from =
    parseOfficeDate(value(search, 'from')) ?? (dayMode ? today : monday(today));
  const candidate = dayMode
    ? from
    : (parseOfficeDate(value(search, 'to')) ?? addDays(from, 6));
  const to =
    candidate < from
      ? from
      : candidate > addDays(from, 30)
        ? addDays(from, 30)
        : candidate;
  const filter = value(search, 'view');
  const crew = integer(value(search, 'crew'));
  const allClarifications =
    filter === 'clarify' && !value(search, 'from') && !value(search, 'to');
  const [visits, crews] = await Promise.all([
    visitRows(from, to, crew, filter, allClarifications),
    crewRows(),
  ]);
  const days: string[] = [];
  if (allClarifications)
    days.push(
      ...new Set(visits.map(({ visit }) => moscowDate(visit.startsAt)))
    );
  else for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  const single = days.length === 1;
  const selectedDay = from <= today && today <= to ? today : from;
  const selectedWeek = monday(selectedDay);
  const calendarHref = (start: string, end: string) =>
    officeHref('/admin/visits', {
      from: start,
      to: end,
      crew: value(search, 'crew'),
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
        description="Интервалы бригад и подтверждения клиентов · московское время"
        action={
          <Link
            className="office-button office-secondary"
            href="/admin/requests?status=open"
          >
            Открытые заявки
          </Link>
        }
      />
      <nav className="office-tabs" aria-label="Вид календаря">
        <Link
          href={calendarHref(selectedWeek, addDays(selectedWeek, 6))}
          aria-current={!single ? 'page' : undefined}
        >
          Неделя
        </Link>
        <Link
          href={calendarHref(selectedDay, selectedDay)}
          aria-current={single ? 'page' : undefined}
        >
          День
        </Link>
      </nav>
      <form className="office-filters" action="/admin/visits" method="get">
        {single && <Hidden fields={{ period: 'day' }} />}
        <OfficeDateField
          name="from"
          label={single ? 'Дата выездов' : 'С'}
          initial={from}
        />
        {!single && <OfficeDateField name="to" label="По" initial={to} />}
        <Field
          name="crew"
          label="Бригада"
          initial={crew}
          options={[
            { value: '', label: 'Все бригады' },
            ...crews.map((item) => ({ value: item.id, label: item.name })),
          ]}
        />
        <Field
          name="view"
          label="Статус"
          initial={filter}
          options={[
            { value: '', label: 'Все выезды' },
            { value: 'pending', label: 'Ждут подтверждения' },
            { value: 'active', label: 'Назначены и подтверждены' },
            { value: 'clarify', label: 'Требуют уточнения' },
            { value: 'confirmed', label: visitLabels.confirmed },
            { value: 'completed', label: visitLabels.completed },
            { value: 'cancelled', label: visitLabels.cancelled },
            { value: 'missed', label: visitLabels.missed },
          ]}
        />
        <button className="office-button office-secondary">Показать</button>
      </form>
      <Panel
        title="Календарь"
        action={
          !allClarifications && (
            <nav className="office-actions" aria-label="Период выездов">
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
        {allClarifications && days.length === 0 && (
          <Empty>Нет выездов, требующих уточнения.</Empty>
        )}
        <div className="office-calendar" data-single={single}>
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
              >
                <h3>{fullDay.format(dayStart(day))}</h3>
                {items.length ? (
                  <ol>
                    {items.map(({ visit, crew, topic }) => (
                      <li key={visit.id}>
                        <Link
                          href={
                            officeHref('/admin/requests/' + visit.requestId, {
                              back: allClarifications
                                ? officeHref('/admin/visits', search)
                                : calendarHref(from, to),
                            }) + '#visits'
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
                            {topic} · №{visit.requestId}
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
      </Panel>
      {admin && (
        <Panel title="Бригады">
          {crews.map((item) => (
            <Disclosure
              key={item.id}
              title={item.name + (item.active ? '' : ' · отключена')}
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
                <label className="office-check">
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
              <label className="office-check">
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

export async function OfficeClients({
  search,
  access = false,
}: {
  search: Search;
  access?: boolean;
}) {
  const clients = await clientList(search, true);
  const path = access ? '/admin/access' : '/admin/clients';
  return (
    <>
      <Heading
        title={access ? 'Доступ' : 'Клиенты'}
        description={
          access
            ? 'Выдавайте и отзывайте доступ сотрудников.'
            : 'Найдите аккаунт, связанные заявки и историю обслуживания.'
        }
      />
      <form className="office-filters" action={path} method="get">
        <Field
          name="q"
          label="Поиск аккаунта"
          type="search"
          initial={value(search, 'q')}
          placeholder="Номер, имя, телефон или email"
          maxLength={100}
        />
        <button className="office-button office-secondary">Найти</button>
      </form>
      <Panel title={access ? 'Аккаунты и роли' : 'Аккаунты клиентов'}>
        {clients.length ? (
          <DataTable
            columns={['Аккаунт', 'Телефон', 'Роль']}
            rows={clients.map((client) => ({
              key: client.id,
              cells: [
                <>
                  <Link
                    className="office-record-link"
                    href={officeHref('/admin/clients/' + client.id, {
                      back: officeHref(path, search),
                    })}
                  >
                    {client.name ?? client.email}
                  </Link>
                  {client.name && <small>{client.email}</small>}
                </>,
                client.phone ? (
                  <a href={'tel:' + client.phone}>{client.phone}</a>
                ) : (
                  'Не указан'
                ),
                roleLabels[client.role] ?? client.role,
              ],
            }))}
          />
        ) : (
          <Empty>Аккаунты не найдены. Уточните запрос.</Empty>
        )}
      </Panel>
      <OfficePagination
        path={path}
        search={search}
        total={clients[0]?.total ?? 0}
      />
    </>
  );
}

export async function OfficeClient({
  id,
  search,
  admin,
}: {
  id: number;
  search: Search;
  admin: boolean;
}) {
  const data = await clientDetail(id);
  if (!data) notFound();
  const { user, requests, equipment, records } = data;
  const source = value(search, 'back');
  const back =
    source && /^\/admin\/(clients|access)(\?|$)/.test(source)
      ? source
      : '/admin/clients';
  return (
    <>
      <Heading
        title={user.name ?? user.email}
        description={roleLabels[user.role] ?? user.role}
        back={{
          href: back,
          label: back.startsWith('/admin/access') ? 'К ролям' : 'К клиентам',
        }}
      />
      <div className="office-grid office-grid-two">
        <Panel title="Контакты">
          <dl className="office-definition">
            <div>
              <dt>Email</dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>Телефон</dt>
              <dd>
                {user.phone ? (
                  <a href={'tel:' + user.phone}>{user.phone}</a>
                ) : (
                  'Не указан'
                )}
              </dd>
            </div>
          </dl>
          {admin && (
            <Disclosure title="Изменить роль">
              <OfficeForm
                action={officeAction}
                submit="Сохранить роль"
                confirmation="Доступ аккаунта изменится при следующем запросе."
              >
                <Hidden fields={{ operation: 'role', userId: user.id }} />
                <Field
                  name="role"
                  label="Роль"
                  initial={user.role}
                  options={Object.entries(roleLabels).map(([value, label]) => ({
                    value,
                    label,
                  }))}
                  required
                />
              </OfficeForm>
            </Disclosure>
          )}
        </Panel>
        <Panel title="Заявки">
          {requests.length ? (
            <ul className="office-detail-list">
              {requests.map((item) => (
                <li key={item.id}>
                  <Link href={'/admin/requests/' + item.id}>
                    {item.topic} · №{item.id}
                  </Link>
                  <Status>{requestLabels[item.status]}</Status>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>У аккаунта пока нет связанных заявок.</Empty>
          )}
        </Panel>
        <Panel title="Установки">
          {equipment.length ? (
            <ul className="office-detail-list">
              {equipment.map(({ equipment, product }) => (
                <li key={equipment.id}>
                  <div>
                    <Link href={'/admin/equipment/' + equipment.id}>
                      {product} · №{equipment.id}
                    </Link>
                    <small>{equipment.address}</small>
                    <small>
                      Следующее обслуживание:{' '}
                      {equipment.nextServiceOn ?? 'не назначено'}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>У аккаунта пока нет установок.</Empty>
          )}
        </Panel>
        <Panel title="Работы">
          {records.length ? (
            <ul className="office-detail-list">
              {records.map(({ service_records: item }) => (
                <li key={item.id}>
                  <div>
                    <strong>{item.performedOn}</strong>
                    <p>{item.summary}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Работы пока не зафиксированы.</Empty>
          )}
        </Panel>
      </div>
    </>
  );
}

export async function OfficeEquipment({ search }: { search: Search }) {
  const equipment = await equipmentRows(search, true);
  const href = officeHref('/admin/equipment', search);
  return (
    <>
      <Heading
        title="Оборудование"
        description="Карточки установок и сроки следующего обслуживания."
        action={
          <Link className="office-button" href="/admin/equipment/new">
            Добавить установку
          </Link>
        }
      />
      <nav className="office-tabs" aria-label="Списки оборудования">
        <Link
          href="/admin/equipment"
          aria-current={
            value(search, 'view') !== 'overdue' ? 'page' : undefined
          }
        >
          Все установки
        </Link>
        <Link
          href="/admin/equipment?view=overdue"
          aria-current={
            value(search, 'view') === 'overdue' ? 'page' : undefined
          }
        >
          Просрочено обслуживание
        </Link>
      </nav>
      <form className="office-filters" action="/admin/equipment" method="get">
        <Hidden fields={{ view: value(search, 'view') }} />
        <Field
          name="from"
          label="Обслуживание с"
          type="date"
          initial={value(search, 'from')}
        />
        <Field name="to" label="По" type="date" initial={value(search, 'to')} />
        <button className="office-button office-secondary">Показать</button>
      </form>
      <Panel title={'Установки: ' + (equipment[0]?.total ?? 0)}>
        {equipment.length ? (
          <DataTable
            columns={[
              'Установка',
              'Клиент',
              'Объект',
              'Следующее обслуживание',
            ]}
            rows={equipment.map(({ equipment, product, customer }) => ({
              key: equipment.id,
              cells: [
                <Link
                  key="equipment"
                  className="office-record-link"
                  href={officeHref('/admin/equipment/' + equipment.id, {
                    back: href,
                  })}
                >
                  {product} · №{equipment.id}
                </Link>,
                customer,
                equipment.locality + ', ' + equipment.address,
                equipment.nextServiceOn ? (
                  <Status
                    tone={
                      equipment.nextServiceOn < moscowDate()
                        ? 'attention'
                        : 'neutral'
                    }
                  >
                    {equipment.nextServiceOn}
                  </Status>
                ) : (
                  'Не назначено'
                ),
              ],
            }))}
          />
        ) : (
          <Empty>Установок с такими условиями нет.</Empty>
        )}
      </Panel>
      <OfficePagination
        path="/admin/equipment"
        search={search}
        total={equipment[0]?.total ?? 0}
      />
    </>
  );
}

export async function OfficeEquipmentDetail({
  id,
  search,
}: {
  id: number;
  search: Search;
}) {
  const data = await equipmentDetail(id);
  if (!data) notFound();
  const { equipment, product, customer, records, phone, tasks } = data;
  const products = await productOptions();
  const source = value(search, 'back');
  const back = source?.startsWith('/admin/equipment?')
    ? source
    : '/admin/equipment';
  return (
    <>
      <Heading
        title={product + ' · №' + id}
        description={equipment.locality + ', ' + equipment.address}
        back={{ href: back, label: 'К установкам' }}
      />
      <div className="office-grid office-grid-two">
        <Panel title="Установка">
          <dl className="office-definition">
            <div>
              <dt>Клиент</dt>
              <dd>
                {equipment.userId ? (
                  <Link href={'/admin/clients/' + equipment.userId}>
                    {customer}
                  </Link>
                ) : (
                  customer
                )}
              </dd>
            </div>
            {phone && (
              <div>
                <dt>Телефон</dt>
                <dd>
                  <a href={'tel:' + phone}>{phone}</a>
                </dd>
              </div>
            )}
            {equipment.purchaseRequestId && (
              <div>
                <dt>Покупка</dt>
                <dd>
                  <Link href={'/admin/requests/' + equipment.purchaseRequestId}>
                    Заявка №{equipment.purchaseRequestId}
                  </Link>
                </dd>
              </div>
            )}
            <div>
              <dt>Дата монтажа</dt>
              <dd>{equipment.installedOn ?? 'Не указана'}</dd>
            </div>
            <div>
              <dt>Серийный номер</dt>
              <dd>{equipment.serialNumber ?? 'Не указан'}</dd>
            </div>
          </dl>
          <Disclosure title="Исправить данные установки">
            <EquipmentForm equipment={equipment} products={products} />
          </Disclosure>
        </Panel>
        <Panel title="Следующее обслуживание">
          <OfficeForm action={officeAction} submit="Сохранить дату">
            <Hidden
              fields={{
                operation: 'setService',
                equipmentId: id,
                revision: equipment.revision,
              }}
            />
            <Field
              name="nextServiceOn"
              label="Дата обслуживания"
              type="date"
              initial={equipment.nextServiceOn}
              hint="Очистите поле, чтобы снять напоминание."
            />
          </OfficeForm>
        </Panel>
      </div>
      {tasks.length > 0 && (
        <Panel title="Связаться с клиентом">
          {tasks.map((task) => (
            <Disclosure key={task.id} title={task.serviceOn ?? 'Обслуживание'}>
              <p>{task.reason}</p>
              <OfficeForm
                action={officeAction}
                submit="Записать результат"
                protectChanges
              >
                <Hidden
                  fields={{
                    operation: 'resolveServiceContact',
                    equipmentId: id,
                    manualId: task.id,
                    key: randomUUID(),
                  }}
                />
                <Field
                  name="summary"
                  label="Результат контакта"
                  type="textarea"
                  required
                  maxLength={2000}
                />
              </OfficeForm>
            </Disclosure>
          ))}
        </Panel>
      )}
      <Panel title="История работ">
        {records.length ? (
          <ul className="office-detail-list">
            {records.map((item) => (
              <li key={item.id}>
                <div>
                  <Link href={'/admin/requests/' + item.requestId}>
                    Заявка №{item.requestId}
                  </Link>
                  <p>{item.summary}</p>
                  <small>{item.performedOn}</small>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>По этой установке ещё нет записей о работах.</Empty>
        )}
      </Panel>
    </>
  );
}

export async function OfficeNewEquipment() {
  const products = await productOptions();
  return (
    <>
      <Heading
        title="Новая установка"
        back={{ href: '/admin/equipment', label: 'К установкам' }}
      />
      <Panel title="Объект и оборудование">
        <EquipmentForm products={products} />
      </Panel>
    </>
  );
}

function EquipmentForm({
  equipment,
  products,
}: {
  equipment?: NonNullable<
    Awaited<ReturnType<typeof equipmentDetail>>
  >['equipment'];
  products: Awaited<ReturnType<typeof productOptions>>;
}) {
  const linked = Boolean(equipment?.purchaseRequestId);
  return (
    <OfficeForm
      action={officeAction}
      submit="Сохранить установку"
      protectChanges
    >
      <Hidden
        fields={{
          operation: 'editEquipment',
          equipmentId: equipment?.id,
          revision: equipment?.revision,
          key: randomUUID(),
          ...(linked
            ? { customerName: '', contactPhone: '', externalModel: '' }
            : {}),
        }}
      />
      {!linked && (
        <>
          <Field
            name="customerName"
            label="Имя клиента"
            initial={equipment?.customerName}
            required
            maxLength={100}
          />
          <Field
            name="contactPhone"
            label="Телефон клиента"
            type="tel"
            initial={equipment?.contactPhone}
            required
            maxLength={30}
          />
          {!equipment && (
            <Field
              name="userId"
              label="Номер аккаунта клиента"
              type="number"
              min="1"
              hint="Заполните, если у клиента есть кабинет с этим телефоном."
            />
          )}
          <Field
            name="productId"
            label="Модель каталога"
            initial={equipment?.productId}
            options={[
              { value: '', label: 'Модель вне каталога' },
              ...products.map((product) => ({
                value: product.id,
                label: product.name,
              })),
            ]}
          />
          <Field
            name="externalModel"
            label="Название модели вне каталога"
            initial={equipment?.externalModel}
            maxLength={100}
          />
        </>
      )}
      <Field
        name="locality"
        label="Населённый пункт"
        initial={equipment?.locality}
        required
        maxLength={50}
      />
      <Field
        name="address"
        label="Адрес установки"
        initial={equipment?.address}
        required
        maxLength={255}
      />
      <Field
        name="serialNumber"
        label="Серийный номер"
        initial={equipment?.serialNumber}
        maxLength={100}
      />
      <Field
        name="installedOn"
        label="Дата монтажа"
        type="date"
        initial={equipment?.installedOn}
        max={moscowDate()}
      />
    </OfficeForm>
  );
}

export async function OfficeReviews({
  search,
  admin,
}: {
  search: Search;
  admin: boolean;
}) {
  const filter = value(search, 'view');
  const reviews = await reviewRows(search);
  return (
    <>
      <Heading
        title="Отзывы"
        description="Проверьте отзыв, фотографию и согласие автора на публикацию."
      />
      <nav className="office-tabs" aria-label="Списки отзывов">
        <Link
          href="/admin/reviews?view=new"
          aria-current={filter === 'new' ? 'page' : undefined}
        >
          На модерации
        </Link>
        <Link
          href="/admin/reviews"
          aria-current={filter !== 'new' ? 'page' : undefined}
        >
          Все отзывы
        </Link>
      </nav>
      {reviews.length ? (
        <div className="office-stack">
          {reviews.map((review) => {
            const consent = Boolean(review.consentAt && !review.revokedAt);
            return (
              <div key={review.id} id={'review-' + review.id}>
                <Panel
                  title={review.name ?? 'Клиент'}
                  action={
                    <Status
                      tone={
                        review.publishedAt
                          ? 'good'
                          : review.status === 'new'
                            ? 'attention'
                            : 'neutral'
                      }
                    >
                      {review.publishedAt
                        ? 'Опубликован'
                        : moderationLabels[review.status]}
                    </Status>
                  }
                >
                  <div className="office-review">
                    <a
                      href={'/api/admin' + review.avatar}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Image
                        unoptimized
                        src={'/api/admin' + review.avatar}
                        alt={
                          'Фото автора отзыва' +
                          (review.name ? ' — ' + review.name : '')
                        }
                        width={88}
                        height={88}
                      />
                    </a>
                    <div>
                      <p>{review.text}</p>
                      <small>
                        {when.format(review.createdAt)} ·{' '}
                        <Link href={'/admin/requests/' + review.requestId}>
                          Заявка №{review.requestId}
                        </Link>
                        {' · '}
                        {review.model ?? 'Без модели'}
                      </small>
                      <p>
                        <Status tone={consent ? 'good' : 'neutral'}>
                          {consent
                            ? 'Согласие подтверждено'
                            : review.revokedAt
                              ? 'Согласие отозвано'
                              : 'Ожидает согласия автора'}
                        </Status>
                      </p>
                    </div>
                  </div>
                  <div className="office-actions">
                    {(
                      [
                        review.status !== 'accepted' && ['accept', 'Одобрить'],
                        review.status !== 'rejected' &&
                          (admin || !review.publishedAt) && [
                            'reject',
                            'Отклонить',
                          ],
                        admin &&
                          review.status === 'accepted' &&
                          consent &&
                          !review.publishedAt && ['publish', 'Опубликовать'],
                        admin &&
                          review.publishedAt && [
                            'unpublish',
                            'Снять с публикации',
                          ],
                        !review.userId && ['consentLink', 'Ссылка для автора'],
                      ] as const
                    )
                      .filter((item): item is string[] => Array.isArray(item))
                      .map(([action, label]) => (
                        <OfficeForm
                          key={action}
                          action={officeAction}
                          submit={label}
                          secondary={
                            action !== 'accept' && action !== 'publish'
                          }
                          inline
                          confirmation={
                            action === 'publish'
                              ? 'Текст и фото будут доступны посетителям сайта.'
                              : action === 'unpublish'
                                ? 'Текст и фото будут скрыты с сайта.'
                                : undefined
                          }
                        >
                          <Hidden
                            fields={{
                              operation: 'review',
                              reviewId: review.id,
                              action,
                            }}
                          />
                        </OfficeForm>
                      ))}
                  </div>
                </Panel>
              </div>
            );
          })}
        </div>
      ) : (
        <Panel title={filter === 'new' ? 'На модерации' : 'Отзывы'}>
          <Empty>В этом списке пока нет отзывов.</Empty>
        </Panel>
      )}
      <OfficePagination
        path="/admin/reviews"
        search={search}
        total={reviews[0]?.total ?? 0}
      />
    </>
  );
}

export async function OfficeNotifications({ search }: { search: Search }) {
  const failed = value(search, 'view') === 'failed';
  const data = await notificationRows(search);
  const workerLate = data.workerLate;
  return (
    <>
      <Heading
        title="Уведомления"
        description="Отправка напоминаний и задачи связаться с клиентом."
      />
      <Panel
        title="Обработчик"
        action={
          <Status tone={workerLate ? 'attention' : 'good'}>
            {workerLate ? 'Требует проверки' : 'Работает'}
          </Status>
        }
      >
        <dl className="office-definition">
          <div>
            <dt>Последняя успешная обработка</dt>
            <dd>
              {data.worker
                ? when.format(data.worker.lastSuccessAt)
                : 'Ещё не было'}
            </dd>
          </div>
          <div>
            <dt>Просрочено в очереди</dt>
            <dd>{data.pending}</dd>
          </div>
        </dl>
      </Panel>
      <nav className="office-tabs" aria-label="Списки уведомлений">
        <Link
          href="/admin/notifications"
          aria-current={!failed ? 'page' : undefined}
        >
          Все задачи связи
        </Link>
        <Link
          href="/admin/notifications?view=failed"
          aria-current={failed ? 'page' : undefined}
        >
          После ошибки отправки
        </Link>
      </nav>
      <Panel title={'Ручной контакт: ' + (data.manual[0]?.total ?? 0)}>
        {data.manual.length ? (
          <ul className="office-detail-list">
            {data.manual.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.reason}</strong>
                  <small>{when.format(item.createdAt)}</small>
                </div>
                {item.equipmentId ? (
                  <Link href={'/admin/equipment/' + item.equipmentId}>
                    Установка №{item.equipmentId}
                  </Link>
                ) : (
                  <Link href={'/admin/requests/' + item.requestId}>
                    Заявка №{item.requestId}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Сейчас нет задач ручного контакта в этом списке.</Empty>
        )}
      </Panel>
      <Panel title="Последние отправки">
        {data.queue.length ? (
          <DataTable
            columns={[
              'Объект',
              'Событие',
              'Канал',
              'Состояние',
              'Время',
              'Попытки',
            ]}
            rows={data.queue.map((item) => ({
              key: item.id,
              cells: [
                item.requestId ? (
                  <Link href={'/admin/requests/' + item.requestId}>
                    Заявка №{item.requestId}
                  </Link>
                ) : (
                  <Link href={'/admin/equipment/' + item.equipmentId}>
                    Установка №{item.equipmentId}
                  </Link>
                ),
                <>
                  {notificationKind[item.kind]}
                  <small>
                    {when.format(item.eventAt)}
                    {item.visitId ? ' · выезд №' + item.visitId : ''}
                  </small>
                </>,
                item.channel === 'email' ? 'Email' : 'Кабинет',
                <>
                  {notificationState(item)}
                  {(item.failureReason || item.cancelReason) && (
                    <small>{item.failureReason || item.cancelReason}</small>
                  )}
                </>,
                when.format(notificationTime(item)),
                item.attempts,
              ],
            }))}
          />
        ) : (
          <Empty>Отправок пока нет.</Empty>
        )}
      </Panel>
      <OfficePagination
        path="/admin/notifications"
        search={search}
        total={Math.max(data.manual[0]?.total ?? 0, data.queue[0]?.total ?? 0)}
      />
    </>
  );
}

const auditLabels: Record<string, string> = {
  manualRequest: 'Создана заявка',
  assign: 'Назначен ответственный',
  scheduleVisit: 'Назначен или перенесён выезд',
  visitStatus: 'Изменён статус выезда',
  finish: 'Завершена заявка',
  close: 'Заявка закрыта без результата',
  correct: 'Исправлен итог',
  setService: 'Изменена дата обслуживания',
  linkEquipment: 'Привязана установка',
  issueClaim: 'Выдан код привязки',
  confirmClaim: 'Аккаунт привязан',
  unlink: 'Аккаунт отвязан',
  role: 'Изменена роль',
  crew: 'Изменена бригада',
  publishProduct: 'Опубликована модель',
  archiveProduct: 'Изменён статус модели',
  productDraft: 'Изменён черновик модели',
  productGallery: 'Изменена галерея',
  documentDraft: 'Изменён черновик документа',
  editEquipment: 'Изменена установка',
  resolveServiceContact: 'Связались по обслуживанию',
  changeObject: 'Уточнён объект заявки',
  unlinkDuplicate: 'Снята связь заявок',
  reopen: 'Заявка возвращена в работу',
  publishDocument: 'Опубликован документ',
  restoreDocument: 'Восстановлена редакция',
  grantReviewConsent: 'Получено согласие автора',
  revokeReviewConsent: 'Автор отозвал согласие',
  issueReviewInvite: 'Выдано приглашение',
  revokeReviewInvite: 'Приглашение отозвано',
  publish: 'Отзыв опубликован',
  unpublish: 'Отзыв скрыт',
  accept: 'Отзыв одобрен',
  reject: 'Отзыв отклонён',
  duplicate: 'Заявки связаны',
  estimate: 'Обновлена смета',
  consentLink: 'Выдана ссылка автору отзыва',
};

export async function OfficeAudit({ search }: { search: Search }) {
  const rows = await auditRows(search);
  return (
    <>
      <Heading title="Журнал" description="Служебные изменения и их авторы." />
      <form className="office-filters" method="get" action="/admin/audit">
        <Field
          name="q"
          label="Сотрудник или ID объекта"
          initial={value(search, 'q')}
        />
        <Field
          name="operation"
          label="Действие"
          initial={value(search, 'operation')}
          options={[
            { value: '', label: 'Все действия' },
            ...Object.entries(auditLabels).map(([value, label]) => ({
              value,
              label,
            })),
          ]}
        />
        <button className="office-button office-secondary">Найти</button>
      </form>
      <Panel title="Изменения">
        {rows.length ? (
          <DataTable
            columns={[
              'Действие',
              'Сотрудник',
              'Время',
              'Объект',
              'Подробности',
            ]}
            rows={rows.map(({ entry, actor }) => ({
              key: entry.id,
              cells: [
                auditLabels[entry.operation] ?? entry.operation,
                actor ?? 'Клиент или система',
                when.format(entry.createdAt),
                auditTarget(entry),
                <details key="change">
                  <summary>Открыть</summary>
                  <pre className="office-audit-data">
                    {JSON.stringify(entry.change, null, 2)}
                  </pre>
                </details>,
              ],
            }))}
          />
        ) : (
          <Empty>В журнале ещё нет изменений.</Empty>
        )}
      </Panel>
      <OfficePagination
        path="/admin/audit"
        search={search}
        total={rows[0]?.total ?? 0}
      />
    </>
  );
}

function auditTarget(
  entry: Awaited<ReturnType<typeof auditRows>>[number]['entry']
) {
  const { operation, targetId } = entry;
  const change = entry.change as Record<string, unknown>;
  let href: string | undefined;
  if (
    [
      'productDraft',
      'productGallery',
      'publishProduct',
      'archiveProduct',
    ].includes(operation)
  )
    href = '/admin/catalog/' + targetId;
  else if (
    ['setService', 'editEquipment', 'resolveServiceContact'].includes(operation)
  )
    href = '/admin/equipment/' + targetId;
  else if (
    ['documentDraft', 'publishDocument', 'restoreDocument'].includes(
      operation
    ) &&
    (change.kind === 'consent' || change.kind === 'privacy')
  )
    href = '/admin/documents/' + change.kind + '/' + targetId;
  else if (operation === 'role') href = '/admin/clients/' + targetId;
  else if (
    [
      'publish',
      'unpublish',
      'accept',
      'reject',
      'consentLink',
      'grantReviewConsent',
      'revokeReviewConsent',
    ].includes(operation)
  )
    href =
      officeHref('/admin/reviews', { review: targetId }) +
      '#review-' +
      targetId;
  else if (
    ['scheduleVisit', 'visitStatus'].includes(operation) &&
    change.to &&
    typeof change.to === 'object' &&
    'requestId' in change.to
  )
    href = '/admin/requests/' + String(change.to.requestId) + '#visits';
  else if (
    [
      'manualRequest',
      'assign',
      'finish',
      'close',
      'correct',
      'linkEquipment',
      'issueClaim',
      'confirmClaim',
      'unlink',
      'duplicate',
      'estimate',
      'issueReviewInvite',
      'changeObject',
      'unlinkDuplicate',
      'reopen',
    ].includes(operation)
  )
    href = '/admin/requests/' + targetId;
  return href ? <Link href={href}>{targetId}</Link> : targetId;
}
