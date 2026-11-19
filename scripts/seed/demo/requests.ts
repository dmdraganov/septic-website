import { eq } from 'drizzle-orm';
import { publicSubmissionFor } from '@/modules/requests/application/create-request';
import {
  REQUEST_TOPICS as topic,
  type RequestTopicCode,
} from '@/modules/requests/domain/request-topic';
import { addDays } from '@/modules/service-account/domain/office-date';
import { moscowDate } from '@/modules/service-account/domain/service-account';
import type { DbClient } from '@/shared/infra/db/db';
import { officeAudit } from '@/shared/infra/db/office-operation';
import {
  crewsTable,
  equipmentTable,
  manualContactsTable,
  reminderPreferencesTable,
  remindersTable,
  requestEventsTable,
  requestLinksTable,
  requestsTable,
  requestStatusHistoryTable,
  serviceRecordsTable,
  visitsTable,
} from '@/shared/infra/db/schema';

export const demoSubmissionId = '7936c994-8300-49c3-85cc-f3bd8cff77a5';

type Contact = { id?: number; name: string; phone: string };
type DemoRequests = {
  now: Date;
  topics: ReadonlyMap<string, number>;
  consentId: number;
  productId: number;
  managerId: number;
  client: Contact & { id: number };
  client2: Contact & { id: number };
};

type RequestValues = typeof requestsTable.$inferInsert;
type Request = typeof requestsTable.$inferSelect;
type Crew = typeof crewsTable.$inferSelect;

export function createDemoRequestWriter(
  tx: DbClient,
  {
    topics,
    consentId,
    managerId,
  }: Pick<DemoRequests, 'topics' | 'consentId' | 'managerId'>
) {
  return async function request(
    code: RequestTopicCode,
    contact: Contact,
    text: string,
    createdAt: Date,
    values: Partial<RequestValues> = {}
  ) {
    const topicId = topics.get(code);
    if (!topicId) throw new Error(`Не найдена тема заявки ${code}.`);
    const input = {
      topicId,
      userId: contact.id,
      name: contact.name,
      phone: contact.phone,
      consentDocumentId: consentId,
      locality: values.locality ?? 'Истра',
      address: values.address,
      text: `Демо · ${text}`,
    };
    const submission = values.publicSubmissionId
      ? publicSubmissionFor(values.publicSubmissionId, input)
      : undefined;
    const [row] = await tx
      .insert(requestsTable)
      .values({
        ...input,
        createdAt,
        ...values,
        publicSubmissionHash: submission?.hash,
      })
      .returning();
    await tx.insert(requestStatusHistoryTable).values({
      requestId: row.id,
      status: 'new',
      changedAt: createdAt,
    });
    if (row.status !== 'new') {
      await tx.insert(requestStatusHistoryTable).values({
        requestId: row.id,
        status: row.status,
        scheduledAt: row.scheduledAt,
        changedAt: row.closedAt ?? row.updatedAt ?? createdAt,
        changedBy: managerId,
      });
    }
    return row;
  };
}

export async function seedDemoRequests(tx: DbClient, demo: DemoRequests) {
  const { now, productId, managerId, client, client2 } = demo;
  const today = moscowDate(now);
  const day = (offset: number) => addDays(today, offset);
  const at = (offset: number, time = '12:00') =>
    new Date(`${day(offset)}T${time}:00+03:00`);
  const locality = 'Истра';
  const address = 'Демонстрационная улица, 10';
  const address2 = 'Демонстрационная улица, 12';
  const guest = { name: 'Вера', phone: client.phone };
  const request = createDemoRequestWriter(tx, demo);

  const crewNames = ['Демо · Север', 'Демо · Юг'];
  const crews = await tx
    .insert(crewsTable)
    .values(crewNames.map((name) => ({ name })))
    .onConflictDoNothing({ target: crewsTable.name })
    .returning();
  if (crews.length !== crewNames.length) {
    throw new Error('Одно из названий демобригад уже используется.');
  }
  const [north, south] = crews;

  const incoming = await request(
    topic.selection,
    guest,
    'Подбор для загородного дома',
    now,
    { address, publicSubmissionId: demoSubmissionId }
  );
  const estimate = await request(
    topic.purchase,
    client,
    'Согласование сметы на покупку и монтаж',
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
    'Подтверждённая покупка',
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
        serialNumber: 'DEMO-001',
        installedOn: day(-16),
        nextServiceOn: day(5),
        createdAt: purchase.closedAt ?? now,
      },
      {
        userId: client2.id,
        externalModel: 'ТАНОС 5 · демо',
        locality,
        address: address2,
        serialNumber: 'DEMO-002',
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
    'Монтаж и пусконаладка',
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
    'Плановое обслуживание выполнено',
    at(-14),
    {
      status: 'completed',
      assigneeId: managerId,
      closedAt: at(-12),
      performedOn: day(-12),
      outcome: 'Выполнена очистка и проверка оборудования.',
      equipmentId: equipment2.id,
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
    'Назначен выезд для обслуживания',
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
    'Подтверждён выезд для диагностики',
    at(-5),
    {
      status: 'in_progress',
      assigneeId: managerId,
      updatedAt: at(-2),
      scheduledAt: at(1, '11:00'),
      equipmentId: equipment2.id,
      address: address2,
    }
  );
  const duplicate = await request(
    topic.selection,
    guest,
    'Повторное обращение по тому же объекту',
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
  await request(topic.other, client, 'Консультация по эксплуатации', at(-9), {
    status: 'completed',
    assigneeId: managerId,
    closedAt: at(-8),
    performedOn: day(-8),
    outcome: 'Даны рекомендации по эксплуатации септика.',
  });
  const guestReview = await request(
    topic.selection,
    guest,
    'Подбор модели завершён, можно оставить отзыв',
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
    crew: Crew,
    startsAt: Date,
    endsAt: Date,
    status: 'scheduled' | 'confirmed' | 'completed'
  ) {
    return {
      requestId: row.id,
      crewId: crew.id,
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
      visit(upcoming, north, at(1, '10:00'), at(1, '12:00'), 'scheduled'),
      visit(confirmed, south, at(1, '11:00'), at(1, '13:00'), 'confirmed'),
      visit(
        installation,
        north,
        at(-16, '10:00'),
        at(-16, '12:00'),
        'completed'
      ),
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
      failureReason: 'Демо · почта недоступна',
      attempts: 3,
    },
  ]);
  await tx.insert(manualContactsTable).values({
    requestId: confirmed.id,
    visitId: secondVisit.id,
    visitVersion: secondVisit.version,
    reason: 'Демо · сообщить клиенту время визита вручную',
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
      text: 'Назначен выезд бригады.',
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

  return { purchase, installation, maintenance, guestReview };
}
