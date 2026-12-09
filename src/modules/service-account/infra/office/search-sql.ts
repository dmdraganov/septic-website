import { sql, type SQL } from 'drizzle-orm';
import { requestsTable } from '@/shared/infra/db/schema';

export const escapeSearch = (text: string) => text.replace(/[\\%_]/g, '\\$&');

export const phoneDigits = (phone: typeof requestsTable.phone | SQL) =>
  sql<string>`right(regexp_replace(${phone}, '[^0-9]', '', 'g'), 10)`;

export const objectPart = (
  value: string | typeof requestsTable.address | typeof requestsTable.locality
) =>
  sql<string>`regexp_replace(translate(lower(coalesce(${value}, '')), 'ё', 'е'), '[^[:alnum:]]+', '', 'g')`;
