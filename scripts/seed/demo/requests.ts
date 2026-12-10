import { eq } from 'drizzle-orm';
import { REQUEST_TOPICS as topic } from '@/modules/requests/domain/request-topic';
import { addDays } from '@/modules/service-account/domain/office-date';
import { moscowDate } from '@/modules/service-account/domain/service-account';
import type { DbClient } from '@/shared/infra/db/db';
import { officeAudit } from '@/shared/infra/db/office-operation';
import {
  equipmentTable,
  manualContactsTable,
  reminderPreferencesTable,
  remindersTable,
  requestEventsTable,
  requestLinksTable,
  requestsTable,
  serviceRecordsTable,
  visitsTable,
} from '@/shared/infra/db/schema';
import { createSeedRequestWriter, type SeedContact } from '../seed-request';

export const demoSubmissionId = '7936c994-8300-49c3-85cc-f3bd8cff77a5';

type DemoRequests = {
  now: Date;
  topics: ReadonlyMap<string, number>;
  consentId: number;
  tanos3Id: number;
  tanos5Id: number;
  managerId: number;
  client: SeedContact & { id: number };
  client2: SeedContact & { id: number };
};

type Request = typeof requestsTable.$inferSelect;

export async function seedDemoRequests(tx: DbClient, demo: DemoRequests) {
  const {
    now,
    tanos3Id: productId,
    tanos5Id,
    managerId,
    client,
    client2,
  } = demo;
  const today = moscowDate(now);
  const day = (offset: number) => addDays(today, offset);
  const at = (offset: number, time = '12:00') =>
    new Date(`${day(offset)}T${time}:00+03:00`);
  const locality = 'Истра';
  const address = 'Сиреневая улица, 10';
  const address2 = 'Луговая улица, 12';
  const guest = { name: 'Вера', phone: client.phone };
  const request = createSeedRequestWriter(tx, demo);

  const incoming = await request(
    topic.selection,
    guest,
    'Подскажите, какую станцию выбрать для дачи на троих. Приезжаем с весны до осени.',
    now,
    { address, publicSubmissionId: demoSubmissionId }
  );
  const estimate = await request(
    topic.purchase,
    client,
    'Пришлите, пожалуйста, смету на ТАНОС 3 с доставкой и установкой. Подъезд к участку узкий.',
    at(-4),
    {
      status: 'in_progress',
      assigneeId: managerId,
      updatedAt: at(-3),
      nextContactAt: at(-1),
      productId,
      address,
      estimateEquipment: '89000',
      estimateInstallation: '24000',
      estimateExtras: '5500',
    }
  );
  const purchase = await request(
    topic.purchase,
    client,
    'Подтверждаю заказ ТАНОС 3. Доставку удобно принять в пятницу утром.',
    at(-26),
    {
      status: 'completed',
      assigneeId: managerId,
      closedAt: at(-22),
      performedOn: day(-22),
      outcome: 'Клиент приобрёл ТАНОС 3.',
      productId,
      address,
      estimateEquipment: '89000',
    }
  );
  const [equipment, equipment2] = await tx
    .insert(equipmentTable)
    .values([
      {
        userId: client.id,
        productId,
        purchaseRequestId: purchase.id,
        locality,
        address,
        serialNumber: 'TN-3-24081',
        installedOn: day(-16),
        nextServiceOn: day(5),
        createdAt: purchase.closedAt ?? now,
      },
      {
        userId: client2.id,
        productId: tanos5Id,
        locality,
        address: address2,
        serialNumber: 'TN-5-24126',
        installedOn: day(-180),
        nextServiceOn: day(-2),
        createdAt: at(-180),
      },
    ])
    .returning();
  await tx
    .update(requestsTable)
    .set({ equipmentId: equipment.id })
    .where(eq(requestsTable.id, purchase.id));

  const installation = await request(
    topic.installation,
    client,
    'Нужно установить станцию, подключить её к дому и проверить работу под нагрузкой.',
    at(-20),
    {
      status: 'completed',
      assigneeId: managerId,
      closedAt: at(-16, '14:00'),
      performedOn: day(-16),
      outcome: 'Установка смонтирована и проверена под нагрузкой.',
      equipmentId: equipment.id,
      productId,
      address,
    }
  );
  const maintenance = await request(
    topic.maintenance,
    client2,
    'Станция работает уже несколько месяцев. Запишите на плановую очистку камер и проверку аэрации.',
    at(-14),
    {
      status: 'completed',
      assigneeId: managerId,
      closedAt: at(-12),
      performedOn: day(-12),
      outcome: 'Выполнена очистка и проверка оборудования.',
      equipmentId: equipment2.id,
      productId: tanos5Id,
      address: address2,
    }
  );
  await tx.insert(serviceRecordsTable).values([
    {
      equipmentId: equipment.id,
      requestId: installation.id,
      performedOn: day(-16),
      summary: 'Монтаж, пусконаладка и инструктаж.',
    },
    {
      equipmentId: equipment2.id,
      requestId: maintenance.id,
      performedOn: day(-12),
      summary: 'Очистка камер и проверка аэрации.',
    },
  ]);

  const upcoming = await request(
    topic.maintenance,
    client,
    'После установки обещали осмотреть станцию через несколько недель. Удобно в первой половине дня.',
    at(-6),
    {
      status: 'in_progress',
      assigneeId: managerId,
      updatedAt: at(-3),
      scheduledAt: at(1, '10:00'),
      equipmentId: equipment.id,
      productId,
      address,
    }
  );
  const confirmed = await request(
    topic.maintenance,
    client2,
    'Слышен непривычный шум в отсеке компрессора. Можно приехать после обеда?',
    at(-5),
    {
      status: 'in_progress',
      assigneeId: managerId,
      updatedAt: at(-2),
      scheduledAt: at(1, '13:00'),
      equipmentId: equipment2.id,
      productId: tanos5Id,
      address: address2,
    }
  );
  const duplicate = await request(
    topic.selection,
    guest,
    'Оставляла заявку на подбор станции для дачи. Уточните, когда сможете перезвонить.',
    at(-1),
    {
      source: 'phone',
      status: 'cancelled',
      assigneeId: managerId,
      closedAt: now,
      closeReason: 'duplicate',
      outcome: 'Обращение объединено с основной заявкой.',
      address,
    }
  );
  await tx.insert(requestLinksTable).values({
    requestId: incoming.id,
    relatedId: duplicate.id,
  });
  await request(
    topic.other,
    client,
    'Подскажите, как оставить станцию на зиму, если уезжаем с дачи на два месяца.',
    at(-9),
    {
      status: 'completed',
      assigneeId: managerId,
      closedAt: at(-8),
      performedOn: day(-8),
      outcome: 'Даны рекомендации по эксплуатации септика.',
    }
  );
  const guestReview = await request(
    topic.selection,
    guest,
    'Сравниваем ТАНОС 3 и ТАНОС 5. На даче обычно двое, иногда приезжают гости на выходные.',
    at(-10),
    {
      source: 'messenger',
      status: 'completed',
      assigneeId: managerId,
      closedAt: at(-7),
      performedOn: day(-7),
      outcome: 'Подобрана модель ТАНОС 3.',
      productId,
    }
  );

  function visit(
    row: Request,
    startsAt: Date,
    endsAt: Date,
    status: 'scheduled' | 'confirmed' | 'completed'
  ) {
    return {
      requestId: row.id,
      startsAt,
      endsAt,
      status,
      address: row.address,
      contact: `${row.name}, ${row.phone}`,
      createdAt: row.updatedAt ?? row.createdAt,
    };
  }
  const [firstVisit, secondVisit] = await tx
    .insert(visitsTable)
    .values([
      visit(upcoming, at(1, '10:00'), at(1, '12:00'), 'scheduled'),
      visit(confirmed, at(1, '13:00'), at(1, '15:00'), 'confirmed'),
      visit(installation, at(-16, '10:00'), at(-16, '12:00'), 'completed'),
    ])
    .returning();

  await tx.insert(reminderPreferencesTable).values(
    [client, client2].map(({ id }) => ({
      userId: id,
      account: true,
      email: false,
    }))
  );
  const visitReminder = {
    userId: client.id,
    requestId: upcoming.id,
    visitId: firstVisit.id,
    visitVersion: firstVisit.version,
    eventAt: firstVisit.startsAt,
    channel: 'account' as const,
  };
  await tx.insert(remindersTable).values([
    {
      ...visitReminder,
      kind: 'visit_scheduled',
      availableAt: at(-3),
      sentAt: at(-3),
    },
    { ...visitReminder, kind: 'visit_due', availableAt: now },
    {
      userId: client2.id,
      requestId: confirmed.id,
      visitId: secondVisit.id,
      visitVersion: secondVisit.version,
      kind: 'visit_scheduled',
      channel: 'account',
      eventAt: secondVisit.startsAt,
      availableAt: at(-2),
      sentAt: at(-2),
    },
    {
      userId: client2.id,
      requestId: confirmed.id,
      visitId: secondVisit.id,
      visitVersion: secondVisit.version,
      kind: 'visit_changed',
      channel: 'email',
      eventAt: secondVisit.startsAt,
      availableAt: at(-2),
      failedAt: at(-2),
      failureReason: 'Почтовый сервер не ответил после трёх попыток отправки',
      attempts: 3,
    },
  ]);
  await tx.insert(manualContactsTable).values({
    requestId: confirmed.id,
    visitId: secondVisit.id,
    visitVersion: secondVisit.version,
    reason:
      'Письмо не доставлено — позвонить клиенту и подтвердить время визита',
  });

  await tx.insert(requestEventsTable).values([
    {
      requestId: estimate.id,
      actorId: managerId,
      kind: 'contact',
      text: 'Клиент попросил перезвонить после согласования сметы.',
      details: { contactAt: at(-3).toISOString() },
      createdAt: at(-3),
    },
    {
      requestId: upcoming.id,
      actorId: managerId,
      kind: 'visit',
      text: 'Назначен выезд.',
      details: { to: firstVisit },
      createdAt: at(-3),
    },
  ]);
  await officeAudit(tx, managerId, 'scheduleVisit', firstVisit.id, {
    from: null,
    to: firstVisit,
  });
  await officeAudit(tx, managerId, 'close', duplicate.id, {
    from: 'new',
    to: 'cancelled',
    reason: 'duplicate',
  });

  return guestReview.id;
}
