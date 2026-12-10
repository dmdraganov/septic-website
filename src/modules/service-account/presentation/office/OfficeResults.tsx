import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { officePageSizes, type Search } from '@/shared/domain/office-search';
import {
  maxOfficePage,
  type OfficePage,
} from '@/shared/infra/db/office-pagination';
import { OfficePageSizeSelect } from './OfficePageSizeSelect';
import { officeHref } from './office-ui';
import styles from './office-results.module.css';

export const officeResultsId = 'office-results';

export function officeResultsKey(search: Search) {
  return JSON.stringify({ ...search, page: undefined, pageSize: undefined });
}

const number = new Intl.NumberFormat('ru-RU');
const plurals = new Intl.PluralRules('ru-RU');

export function OfficeResults({
  path,
  search,
  pagination: { page, pageSize, total },
  label = 'Страницы списка',
  children,
}: {
  path: string;
  search: Search;
  pagination: OfficePage;
  label?: string;
  children: ReactNode;
}) {
  const last = Math.min(Math.ceil(total / pageSize), maxOfficePage);
  const hasPages = last > 1;
  const plural = plurals.select(total);
  const range = hasPages
    ? `${number.format((page - 1) * pageSize + 1)}–${number.format(Math.min(page * pageSize, total))} из ${number.format(total)} ${plural === 'one' ? 'записи' : 'записей'}`
    : `${number.format(total)} ${plural === 'one' ? 'запись' : plural === 'few' ? 'записи' : 'записей'}`;
  const href = (target: number) =>
    officeHref(path, { ...search, page: String(target) });
  const sizeOptions = officePageSizes.map((value) => ({
    value,
    href: officeHref(path, { ...search, page: undefined, pageSize: value }),
  }));

  return (
    <>
      <div className={styles.header}>
        <p className={styles.range} role="status">
          {range}
        </p>
        <OfficePageSizeSelect size={String(pageSize)} options={sizeOptions} />
        {hasPages && (
          <Pagination
            page={page}
            last={last}
            href={href}
            label={label + ' — начало списка'}
          />
        )}
      </div>
      {children}
      {hasPages && (
        <div className={styles.footer}>
          <Pagination
            page={page}
            last={last}
            href={href}
            label={label + ' — конец списка'}
          />
        </div>
      )}
    </>
  );
}

function Pagination({
  page,
  last,
  href,
  label,
}: {
  page: number;
  last: number;
  href: (page: number) => string;
  label: string;
}) {
  return (
    <nav className={styles.pager} aria-label={label}>
      {page > 1 ? (
        <Link
          className={styles.control}
          href={href(page - 1)}
          aria-label="Предыдущая страница"
          prefetch={false}
          scroll={false}
        >
          <ChevronLeft size={18} aria-hidden />
        </Link>
      ) : (
        <span className={styles.unavailable} aria-hidden>
          <ChevronLeft size={18} />
        </span>
      )}
      <div className={styles.pages}>
        {pageNumbers(page, last).map((item) =>
          typeof item === 'string' ? (
            <span className={styles.gap} key={item} aria-hidden>
              …
            </span>
          ) : (
            <Link
              className={item === page ? styles.current : styles.control}
              key={item}
              href={href(item)}
              aria-current={item === page ? 'page' : undefined}
              aria-label={
                item === page
                  ? `Страница ${number.format(item)} из ${number.format(last)}`
                  : `Страница ${number.format(item)}`
              }
              tabIndex={item === page ? -1 : undefined}
              prefetch={false}
              scroll={false}
            >
              {number.format(item)}
            </Link>
          )
        )}
      </div>
      <span className={styles.position} aria-current="page">
        <span className="sr-only">Страница </span>
        {number.format(page)} из {number.format(last)}
      </span>
      {page < last ? (
        <Link
          className={styles.control}
          href={href(page + 1)}
          aria-label="Следующая страница"
          prefetch={false}
          scroll={false}
        >
          <ChevronRight size={18} aria-hidden />
        </Link>
      ) : (
        <span className={styles.unavailable} aria-hidden>
          <ChevronRight size={18} />
        </span>
      )}
    </nav>
  );
}

function pageNumbers(page: number, last: number) {
  if (last <= 5) return Array.from({ length: last }, (_, index) => index + 1);
  if (page <= 2) return [1, 2, 3, 'after', last];
  if (page >= last - 1) return [1, 'before', last - 2, last - 1, last];
  return [
    1,
    ...(page > 3 ? ['before'] : []),
    page - 1,
    page,
    page + 1,
    ...(page < last - 2 ? ['after'] : []),
    last,
  ];
}
