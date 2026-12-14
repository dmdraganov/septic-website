import { REQUEST_TOPICS as topic } from '@/modules/requests/domain/request-topic';
import { addDays } from '@/modules/service-account/domain/office-date';
import { moscowDate } from '@/modules/service-account/domain/service-account';
import type { DbClient } from '@/shared/infra/db/db';
import { officeAudit } from '@/shared/infra/db/office-operation';
import { requestEventsTable } from '@/shared/infra/db/schema';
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
  const address = 'Сиреневая улица, 10';
  const address2 = 'Луговая улица, 12';
  const guest = { name: 'Вера', phone: client.phone };
  const request = createSeedRequestWriter(tx, demo);

  await request(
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
  await request(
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
  await request(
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
      productId,
      address,
    }
  );
  await request(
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
      productId: tanos5Id,
      address: address2,
    }
  );
  await request(
    topic.maintenance,
    client,
    'После установки обещали осмотреть станцию через несколько недель. Удобно в первой половине дня.',
    at(-6),
    {
      status: 'in_progress',
      assigneeId: managerId,
      updatedAt: at(-3),
      nextContactAt: at(1, '10:00'),
      productId,
      address,
    }
  );
  await request(
    topic.maintenance,
    client2,
    'Слышен непривычный шум в отсеке компрессора. Можно приехать после обеда?',
    at(-5),
    {
      status: 'in_progress',
      assigneeId: managerId,
      updatedAt: at(-2),
      nextContactAt: at(1, '13:00'),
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
      outcome: 'Повторное обращение. Продолжаем работу по первой заявке.',
      address,
    }
  );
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

  await tx.insert(requestEventsTable).values({
    requestId: estimate.id,
    actorId: managerId,
    kind: 'contact',
    text: 'Клиент попросил перезвонить после согласования сметы.',
    details: { contactAt: at(-3).toISOString() },
    createdAt: at(-3),
  });
  await officeAudit(tx, managerId, 'close', duplicate.id, {
    from: 'new',
    to: 'cancelled',
    reason: 'duplicate',
  });

  return guestReview.id;
}
