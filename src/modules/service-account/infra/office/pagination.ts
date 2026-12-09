import { sql } from 'drizzle-orm';
import {
  defaultOfficePageSize,
  officePageSizes,
  type Search,
  integer,
} from '@/modules/service-account/domain/office-search';

export interface OfficePage {
  page: number;
  pageSize: number;
  total: number;
}

export const maxOfficePage = 10_000;

export async function paginateOffice<Result>(
  search: Search,
  load: (limit: number, offset: number) => PromiseLike<Result>,
  countRows: (result: Result) => number
): Promise<OfficePage & { rows: Result }> {
  const pageSize = Number(
    officePageSizes.find((size) => size === search.pageSize) ??
      defaultOfficePageSize
  );
  const requestedPage = Math.max(
    1,
    Math.min(integer(search.page) ?? 1, maxOfficePage)
  );
  const rows = await load(pageSize, (requestedPage - 1) * pageSize);
  const count = countRows(rows);
  if (count || requestedPage === 1) {
    return { rows, page: requestedPage, pageSize, total: count };
  }

  const first = await load(pageSize, 0);
  const total = countRows(first);
  const page = Math.max(
    1,
    Math.min(requestedPage, Math.ceil(total / pageSize))
  );
  return {
    rows: page === 1 ? first : await load(pageSize, (page - 1) * pageSize),
    page,
    pageSize,
    total,
  };
}

export const rowTotal = (rows: readonly { total: number }[]) =>
  rows[0]?.total ?? 0;

export const totalRows = sql<number>`count(*) over ()::int`;
