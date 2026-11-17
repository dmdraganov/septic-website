import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  isNull,
  lt,
  or,
  sql,
} from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  equipmentTable,
  manualContactsTable,
  productsTable,
  requestsTable,
  serviceRecordsTable,
} from '@/shared/infra/db/schema';
import { moscowDate } from '../../domain/service-account';
import { isoDay } from '../../domain/office-date';
import {
  type Search,
  integer,
} from '@/modules/service-account/domain/office-search';
import { totalRows, paginateOffice, rowTotal } from './pagination';
import { escapeSearch, phoneDigits } from './search-sql';

export const pastService = (day: string) =>
  lt(equipmentTable.nextServiceOn, day);

export const equipmentModel = sql<string>`coalesce(${productsTable.name}, ${equipmentTable.externalModel}, 'Модель не указана')`;

const equipmentCustomer = sql<string>`coalesce(${requestsTable.name}, ${equipmentTable.customerName}, 'Клиент')`;

export const equipmentPhone = sql<
  string | null
>`coalesce(${requestsTable.phone}, ${equipmentTable.contactPhone})`;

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
    .orderBy(asc(equipmentTable.nextServiceOn), desc(equipmentTable.id));
}

export function equipmentList(search: Search) {
  return paginateOffice(
    search,
    (limit, offset) => equipmentRows(search).limit(limit).offset(offset),
    rowTotal
  );
}

export async function equipmentDetail(id: number) {
  const [row] = await db
    .select({
      equipment: equipmentTable,
      product: equipmentModel,
      customer: equipmentCustomer,
      phone: equipmentPhone,
    })
    .from(equipmentTable)
    .leftJoin(productsTable, eq(productsTable.id, equipmentTable.productId))
    .leftJoin(
      requestsTable,
      eq(requestsTable.id, equipmentTable.purchaseRequestId)
    )
    .where(eq(equipmentTable.id, id));
  if (!row) return null;
  const records = await db
    .select()
    .from(serviceRecordsTable)
    .where(eq(serviceRecordsTable.equipmentId, id))
    .orderBy(desc(serviceRecordsTable.performedOn));
  const tasks = await db
    .select()
    .from(manualContactsTable)
    .where(
      and(
        eq(manualContactsTable.equipmentId, id),
        isNull(manualContactsTable.resolvedAt)
      )
    )
    .orderBy(desc(manualContactsTable.id));
  return { ...row, records, tasks };
}
