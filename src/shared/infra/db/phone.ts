import { sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

export const allPhoneDigits = (phone: AnyPgColumn) =>
  sql<string>`regexp_replace(${phone}, '[^0-9]', '', 'g')`;

export const phoneDigits = (phone: AnyPgColumn) =>
  sql<string>`right(${allPhoneDigits(phone)}, 10)`;
