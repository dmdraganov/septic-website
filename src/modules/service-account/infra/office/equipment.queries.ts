import { startResource } from '@/shared/infra/start-resource';
import { normalizePhone } from '@/shared/domain/phone';
import { and, asc, desc, eq, gte, ilike, lt, or, sql } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  equipmentTable,
  manualContactsTable,
  productsTable,
  requestsTable,
  rolesTable,
  serviceAuditTable,
  serviceRecordsTable,
  usersTable,
} from '@/shared/infra/db/schema';
import { moscowDate } from '../../domain/service-account';
import { isoDay } from '../../domain/office-date';
import { type Search, integer } from '@/shared/domain/office-search';
import {
  totalRows,
  paginateOffice,
  rowTotal,
} from '@/shared/infra/db/office-pagination';
import { escapeSearch, phoneDigits } from './search-sql';

export const pastService = (day: string) =>
  lt(equipmentTable.nextServiceOn, day);

export const equipmentModel = sql<string>`coalesce(${productsTable.name}, ${equipmentTable.externalModel}, 'Модель не указана')`;

const equipmentCustomer = sql<string>`coalesce(${requestsTable.name}, ${equipmentTable.customerName}, ${usersTable.name}, 'Клиент')`;

export const equipmentPhone = sql<
  string | null
>`coalesce(${requestsTable.phone}, ${equipmentTable.contactPhone}, ${usersTable.phone})`;

function equipmentOrder(sort: Search['sort']) {
  switch (sort) {
    case 'newest':
      return [desc(equipmentTable.id)];
    case 'oldest':
      return [asc(equipmentTable.id)];
    case 'name':
      return [asc(equipmentModel), desc(equipmentTable.id)];
    case 'name-desc':
      return [desc(equipmentModel), desc(equipmentTable.id)];
    case 'service-desc':
      return [
        sql`${desc(equipmentTable.nextServiceOn)} nulls last`,
        desc(equipmentTable.id),
      ];
    default:
      return [asc(equipmentTable.nextServiceOn), desc(equipmentTable.id)];
  }
}

export function equipmentRows(search: Search) {
  const from = isoDay(search.from);
  const to = isoDay(search.to);
  const customerId = integer(search.customer);
  const filter = search.view;
  const query = search.q?.trim().slice(0, 100);
  const needle = query ? `%${escapeSearch(query)}%` : undefined;
  const id = integer(query?.replace(/^[№#]\s*/, ''));
  const digits = query?.replace(/\D/g, '') ?? '';
  const phone =
    query && /^[+\d\s().-]+$/.test(query) && digits.length >= 3
      ? ilike(phoneDigits(equipmentPhone), `%${digits.slice(-10)}%`)
      : undefined;
  return db
    .select({
      equipment: equipmentTable,
      product: equipmentModel,
      customer: equipmentCustomer,
      phone: equipmentPhone,
      total: totalRows,
    })
    .from(equipmentTable)
    .leftJoin(productsTable, eq(productsTable.id, equipmentTable.productId))
    .leftJoin(
      requestsTable,
      eq(requestsTable.id, equipmentTable.purchaseRequestId)
    )
    .leftJoin(usersTable, eq(usersTable.id, equipmentTable.userId))
    .where(
      and(
        filter === 'overdue' ? pastService(moscowDate()) : undefined,
        customerId ? eq(equipmentTable.userId, customerId) : undefined,
        from ? gte(equipmentTable.nextServiceOn, from) : undefined,
        to ? sql`${equipmentTable.nextServiceOn} <= ${to}` : undefined,
        needle
          ? or(
              id ? eq(equipmentTable.id, id) : undefined,
              ilike(equipmentTable.serialNumber, needle),
              ilike(
                sql`${equipmentTable.locality} || ', ' || ${equipmentTable.address}`,
                needle
              ),
              ilike(equipmentCustomer, needle),
              phone
            )
          : undefined
      )
    )
    .orderBy(...equipmentOrder(search.sort));
}

export function equipmentList(search: Search) {
  return paginateOffice(
    search,
    (limit, offset) => equipmentRows(search).limit(limit).offset(offset),
    rowTotal
  );
}

export async function equipmentOverview(id: number) {
  const [row] = await db
    .select({
      equipment: equipmentTable,
      product: equipmentModel,
      customer: equipmentCustomer,
      phone: equipmentPhone,
      account: { name: usersTable.name, email: usersTable.email },
    })
    .from(equipmentTable)
    .leftJoin(productsTable, eq(productsTable.id, equipmentTable.productId))
    .leftJoin(
      requestsTable,
      eq(requestsTable.id, equipmentTable.purchaseRequestId)
    )
    .leftJoin(usersTable, eq(usersTable.id, equipmentTable.userId))
    .where(eq(equipmentTable.id, id));
  return row ?? null;
}

export async function equipmentDetailResources(id: number) {
  const row = await equipmentOverview(id);
  if (!row) return null;
  const contact = row.equipment.contactPhone;
  const phone =
    !row.equipment.purchaseRequestId && contact
      ? normalizePhone(contact)
      : null;
  return {
    ...row,
    records: startResource(
      db
        .select()
        .from(serviceRecordsTable)
        .where(eq(serviceRecordsTable.equipmentId, id))
        .orderBy(desc(serviceRecordsTable.performedOn))
    ),
    tasks: startResource(
      db
        .select()
        .from(manualContactsTable)
        .where(eq(manualContactsTable.equipmentId, id))
        .orderBy(desc(manualContactsTable.id))
    ),
    history: startResource(
      db
        .select({
          id: serviceAuditTable.id,
          createdAt: serviceAuditTable.createdAt,
          actor: sql<
            string | null
          >`coalesce(${usersTable.name}, ${usersTable.email})`,
          summary: sql<string | null>`${serviceAuditTable.change}->>'to'`,
          manualAction: sql<
            string | null
          >`${serviceAuditTable.change}->>'manualAction'`,
        })
        .from(serviceAuditTable)
        .leftJoin(usersTable, eq(usersTable.id, serviceAuditTable.actorId))
        .where(
          and(
            eq(serviceAuditTable.targetId, String(id)),
            eq(serviceAuditTable.operation, 'resolveServiceContact')
          )
        )
        .orderBy(desc(serviceAuditTable.createdAt), desc(serviceAuditTable.id))
    ),
    candidates: startResource(
      phone
        ? db
            .select({
              id: usersTable.id,
              name: usersTable.name,
              email: usersTable.email,
              phone: usersTable.phone,
            })
            .from(usersTable)
            .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
            .where(
              and(
                eq(rolesTable.name, 'user'),
                eq(phoneDigits(sql`${usersTable.phone}`), phone.slice(-10)),
                row.equipment.userId
                  ? sql`${usersTable.id} <> ${row.equipment.userId}`
                  : undefined
              )
            )
            .orderBy(asc(usersTable.id))
        : []
    ),
  };
}
export async function equipmentDetail(id: number) {
  const r = await equipmentDetailResources(id);
  if (!r) return null;
  const [records, tasks, history, candidates] = await Promise.all([
    r.records,
    r.tasks,
    r.history,
    r.candidates,
  ]);
  return { ...r, records, tasks, history, candidates };
}
