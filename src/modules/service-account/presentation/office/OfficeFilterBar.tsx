import type { ReactNode } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { HiddenFields } from '@/shared/presentation/components/forms/ActionForm';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import type { Search } from '@/shared/domain/office-search';
import { dayStart, parseOfficeDate } from '../../domain/office-date';
import {
  OfficeFilterForm,
  OfficeFilterSort,
  OfficeFilterSubmit,
} from './OfficeFilterForm';
import { calendarDate, officeHref } from './office-ui';
import { OfficeFilterDrawer } from './OfficeFilterDrawer';

export const recentFirstSort = [
  { value: '', label: 'Сначала новые' },
  { value: 'oldest', label: 'Сначала старые' },
];

export type OfficeAppliedFilter = {
  name: string;
  label: string;
  value?: ReactNode;
  related?: string[];
};

export function OfficeFilterGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="office-filter-group">
      <legend>{title}</legend>
      <div>{children}</div>
    </fieldset>
  );
}

export function officeFilterPeriod(from?: string, to?: string) {
  const format = (raw: string) => {
    const date = parseOfficeDate(raw);
    return date ? calendarDate.format(dayStart(date)) : raw;
  };
  if (from && to && from === to) return format(from);
  return [from && 'с ' + format(from), to && 'по ' + format(to)]
    .filter(Boolean)
    .join(' ');
}

export function OfficeFilterOption({
  id,
  options,
}: {
  id: string;
  options: Promise<
    readonly { id: number; name?: string | null; email?: string }[] | null
  >;
}) {
  const fallback = `№${id}`;
  return (
    <AsyncRegion
      value={options}
      resetKey={id}
      fallback={fallback}
      errorFallback={fallback}
      label={null}
    >
      {(items) => {
        const option = items?.find((item) => item.id === Number(id));
        return option?.name ?? option?.email ?? fallback;
      }}
    </AsyncRegion>
  );
}

export function OfficeFilterBar({
  action,
  label,
  search,
  filters,
  reset,
  sort,
  sortInTable = false,
  searchField,
  advanced,
  openAdvanced,
  context,
}: {
  action: string;
  label: string;
  search: Search;
  filters: OfficeAppliedFilter[];
  reset?: Search;
  sort?: { value: string; label: string }[];
  sortInTable?: boolean;
  searchField?: ReactNode;
  advanced?: ReactNode;
  openAdvanced?: boolean;
  context?: Search;
}) {
  const applied = filters.filter(({ name, related }) =>
    Boolean(search[name] || related?.some((key) => search[key]))
  );
  const filterCount = applied.filter(({ name }) => name !== 'q').length;
  const formKey = officeHref(action, search);
  const formContext: Search = { ...context, pageSize: search.pageSize };
  const appliedFields: Search = { ...formContext };
  for (const { name, related } of applied) {
    if (name === 'q') continue;
    for (const field of [name, ...(related ?? [])])
      appliedFields[field] ??= search[field];
  }
  const searchOrder = sort ? search.sort : undefined;
  return (
    <div
      className="office-filter-bar"
      data-sort-in-table={sortInTable || undefined}
    >
      {searchField && (
        <OfficeFilterForm
          key={formKey}
          className="office-filter-search"
          action={action}
          aria-label={label}
          preserveScroll
        >
          <HiddenFields fields={{ ...appliedFields, sort: searchOrder }} />
          {searchField}
          <OfficeFilterSubmit iconOnly search pendingLabel="Ищем…">
            Найти
          </OfficeFilterSubmit>
        </OfficeFilterForm>
      )}
      {advanced && (
        <OfficeFilterDrawer
          key={openAdvanced ? formKey : undefined}
          action={action}
          count={filterCount}
          initialOpen={openAdvanced}
          formKey={formKey}
          hidden={
            <HiddenFields
              fields={{ ...formContext, q: search.q, sort: searchOrder }}
            />
          }
        >
          {advanced}
        </OfficeFilterDrawer>
      )}
      {sort && (
        <OfficeFilterForm
          key={'sort:' + formKey}
          className="office-filter-sort-form"
          action={action}
          preserveScroll
        >
          <HiddenFields fields={{ ...appliedFields, q: search.q }} />
          <OfficeFilterSort initial={search.sort} options={sort} />
        </OfficeFilterForm>
      )}
      {applied.length > 0 && (
        <ul className="office-applied-filters" aria-label="Применённые условия">
          {applied.map(({ name, label, value, related = [] }) => {
            const remaining: Search = { ...search, page: undefined };
            delete remaining[name];
            for (const key of related) delete remaining[key];
            return (
              <li key={name}>
                <Link href={officeHref(action, remaining)} scroll={false}>
                  <span className="sr-only">Снять условие </span>
                  <span>
                    <strong>{label}</strong>
                    {': '}
                    {value ?? search[name]}
                  </span>
                  <X size={16} aria-hidden />
                </Link>
              </li>
            );
          })}
          {filterCount > 0 && (
            <li>
              <Link
                className="office-filter-reset"
                href={officeHref(action, {
                  ...reset,
                  q: search.q,
                  sort: sort ? search.sort : undefined,
                  pageSize: search.pageSize,
                })}
                scroll={false}
              >
                Сбросить фильтры
              </Link>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
