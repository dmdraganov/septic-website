import { sql, type SQL } from 'drizzle-orm';
import { requestsTable } from '@/shared/infra/db/schema';

export const escapeSearch = (text: string) => text.replace(/[\\%_]/g, '\\$&');

export const allPhoneDigits = (phone: typeof requestsTable.phone | SQL) =>
  sql<string>`regexp_replace(${phone}, '[^0-9]', '', 'g')`;

export const phoneDigits = (phone: typeof requestsTable.phone | SQL) =>
  sql<string>`right(${allPhoneDigits(phone)}, 10)`;
