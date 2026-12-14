'use client';

import type { ComponentProps } from 'react';
import { ArrowDownUp, ChevronDown, LoaderCircle } from 'lucide-react';
import { OfficeSearchSubmit } from './OfficeSearchSubmit';
import {
  FilterForm,
  useFilterPending,
} from '@/shared/presentation/components/forms/FilterForm';
import { officeFilterSchema } from './search-params';

type FilterFormProps = Omit<
  ComponentProps<typeof FilterForm>,
  'validate' | 'formHref'
>;

export function OfficeFilterSubmit({
  children,
  pendingLabel = 'Применяем…',
  search = false,
  iconOnly = false,
}: {
  children: string;
  pendingLabel?: string;
  search?: boolean;
  iconOnly?: boolean;
}) {
  const pending = useFilterPending();
  return (
    <OfficeSearchSubmit
      pending={pending}
      label={children}
      pendingLabel={pendingLabel}
      search={search}
      iconOnly={iconOnly}
    />
  );
}

export function OfficeFilterSort({
  initial,
  options,
}: {
  initial?: string;
  options: { value: string; label: string }[];
}) {
  const pending = useFilterPending();

  return (
    <label className="office-filter-sort">
      <span className="sr-only">Сортировка</span>
      {pending ? (
        <LoaderCircle
          size={17}
          className="motion-safe:animate-spin"
          aria-hidden
        />
      ) : (
        <ArrowDownUp size={17} aria-hidden />
      )}
      <select
        name="sort"
        defaultValue={initial ?? ''}
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
      >
        {options.map(({ value, label }) => (
          <option value={value} key={value}>
            {label}
          </option>
        ))}
      </select>
      <ChevronDown size={16} aria-hidden />
    </label>
  );
}

export function OfficeFilterForm({
  pendingLabel = 'Применяем фильтры…',
  ...props
}: FilterFormProps) {
  return (
    <FilterForm
      {...props}
      data-confirm-navigation
      validate={() => officeFilterSchema(props.action)}
      pendingLabel={pendingLabel}
    />
  );
}
