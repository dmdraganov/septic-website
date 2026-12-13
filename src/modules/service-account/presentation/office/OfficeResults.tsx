import type { ReactNode } from 'react';
import Link from 'next/link';
import { OfficeListReturn } from './OfficeListReturn';
import { Pagination } from '@/shared/presentation/components/navigation/Pagination';
import { PageSizeSelect } from '@/shared/presentation/components/navigation/PageSizeSelect';
import { officePageSizes, type Search } from '@/shared/domain/office-search';
import {
  maxOfficePage,
  type OfficePage,
} from '@/shared/infra/db/office-pagination';
import { officeHref } from './office-ui';
import styles from './office-results.module.css';

export const officeResultsId = 'office-results';

export function officeResultsKey(search: Search) {
  return JSON.stringify({
    ...search,
    sort: undefined,
    page: undefined,
    pageSize: undefined,
  });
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
        {hasPages && (
          <nav
            className={styles.headerPager}
            aria-label={label + ' — начало списка'}
          >
            {page > 1 && <Link href={href(page - 1)}>Назад</Link>}
            {page < last && <Link href={href(page + 1)}>Далее</Link>}
          </nav>
        )}
        <OfficeListReturn path={path} page={page} requested={search.page} />
      </div>
      {children}
      {total > Number(officePageSizes[0]) && (
        <div className={styles.footer}>
          <PageSizeSelect size={String(pageSize)} options={sizeOptions} />
          {hasPages && (
            <Pagination
              page={page}
              last={last}
              href={href}
              label={label + ' — конец списка'}
            />
          )}
        </div>
      )}
    </>
  );
}
