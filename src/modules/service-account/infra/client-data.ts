import {
  and,
  desc,
  eq,
  gt,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
} from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  equipmentTable,
  productsTable,
  reminderPreferencesTable,
  remindersTable,
  requestsTable,
  requestStatusHistoryTable,
  requestTopicsTable,
  requestEventsTable,
  reviewsTable,
  serviceRecordsTable,
} from '@/shared/infra/db/schema';
import { defaultReminderPreferences } from '../domain/service-account';

export function getClientEquipment(userId: number) {
  return db
    .select({
      id: equipmentTable.id,
      name: sql<string>`coalesce(${productsTable.name}, ${equipmentTable.externalModel}, 'Модель не указана')`,
      locality: equipmentTable.locality,
      address: equipmentTable.address,
      installedOn: equipmentTable.installedOn,
      nextServiceOn: equipmentTable.nextServiceOn,
    })
    .from(equipmentTable)
    .leftJoin(productsTable, eq(productsTable.id, equipmentTable.productId))
    .where(eq(equipmentTable.userId, userId))
    .orderBy(desc(equipmentTable.id));
}

export function getClientRequests(userId: number) {
  return db
    .select({
      id: requestsTable.id,
      status: requestsTable.status,
      scheduledAt: requestsTable.scheduledAt,
      performedOn: requestsTable.performedOn,
      outcome: requestsTable.outcome,
      createdAt: requestsTable.createdAt,
      topic: requestTopicsTable.name,
      code: requestTopicsTable.code,
      reviewId: reviewsTable.id,
    })
    .from(requestsTable)
    .innerJoin(
      requestTopicsTable,
      eq(requestTopicsTable.id, requestsTable.topicId)
    )
    .leftJoin(reviewsTable, eq(reviewsTable.requestId, requestsTable.id))
    .where(eq(requestsTable.userId, userId))
    .orderBy(desc(requestsTable.id));
}

export function getClientRequestHistory(userId: number) {
  return db
    .select({
      id: requestStatusHistoryTable.id,
      requestId: requestStatusHistoryTable.requestId,
      status: requestStatusHistoryTable.status,
      scheduledAt: requestStatusHistoryTable.scheduledAt,
      changedAt: requestStatusHistoryTable.changedAt,
    })
    .from(requestStatusHistoryTable)
    .innerJoin(
      requestsTable,
      eq(requestsTable.id, requestStatusHistoryTable.requestId)
    )
    .where(eq(requestsTable.userId, userId))
    .orderBy(desc(requestStatusHistoryTable.id));
}

export function getClientServiceRecords(userId: number) {
  return db
    .select({
      id: serviceRecordsTable.id,
      equipmentId: serviceRecordsTable.equipmentId,
      performedOn: serviceRecordsTable.performedOn,
      summary: serviceRecordsTable.summary,
    })
    .from(serviceRecordsTable)
    .innerJoin(
      equipmentTable,
      eq(equipmentTable.id, serviceRecordsTable.equipmentId)
    )
    .innerJoin(
      requestsTable,
      eq(requestsTable.id, serviceRecordsTable.requestId)
    )
    .where(
      and(
        eq(equipmentTable.userId, userId),
        or(
          eq(requestsTable.userId, userId),
          and(
            isNull(requestsTable.userId),
            sql`not exists (
        select 1 from ${requestEventsTable}
        where ${requestEventsTable.requestId} = ${requestsTable.id} and ${requestEventsTable.details}->>'access' = 'revoked'
      )`
          )
        )
      )
    )
    .orderBy(
      desc(serviceRecordsTable.performedOn),
      desc(serviceRecordsTable.id)
    );
}

export function getClientReviews(userId: number) {
  return db
    .select({
      id: reviewsTable.id,
      text: reviewsTable.text,
      status: reviewsTable.status,
      createdAt: reviewsTable.createdAt,
    })
    .from(reviewsTable)
    .where(eq(reviewsTable.userId, userId))
    .orderBy(desc(reviewsTable.createdAt));
}

export function getClientReminders(userId: number) {
  return db
    .select({
      id: remindersTable.id,
      kind: remindersTable.kind,
      eventAt: remindersTable.eventAt,
    })
    .from(remindersTable)
    .leftJoin(
      reminderPreferencesTable,
      eq(reminderPreferencesTable.userId, remindersTable.userId)
    )
    .where(
      and(
        eq(remindersTable.userId, userId),
        eq(remindersTable.channel, 'account'),
        isNull(remindersTable.cancelledAt),
        or(
          isNotNull(remindersTable.sentAt),
          and(
            lte(remindersTable.availableAt, sql`now()`),
            or(
              gt(remindersTable.eventAt, sql`now()`),
              eq(remindersTable.kind, 'visit_cancelled')
            ),
            sql`coalesce(${reminderPreferencesTable.account}, true)`
          )
        )
      )
    )
    .orderBy(desc(remindersTable.availableAt), desc(remindersTable.id))
    .limit(25);
}

export async function getClientReminderPreferences(userId: number) {
  const [preferences] = await db
    .select({
      account: reminderPreferencesTable.account,
      email: reminderPreferencesTable.email,
    })
    .from(reminderPreferencesTable)
    .where(eq(reminderPreferencesTable.userId, userId));
  return preferences ?? defaultReminderPreferences;
}

export async function getClientDashboard(userId: number) {
  const [
    equipment,
    requests,
    requestHistory,
    records,
    reviews,
    reminders,
    preferences,
  ] = await Promise.all([
    getClientEquipment(userId),
    getClientRequests(userId),
    getClientRequestHistory(userId),
    getClientServiceRecords(userId),
    getClientReviews(userId),
    getClientReminders(userId),
    getClientReminderPreferences(userId),
  ]);
  return {
    equipment,
    requests,
    requestHistory,
    records,
    reviews,
    reminders,
    preferences,
  };
}
