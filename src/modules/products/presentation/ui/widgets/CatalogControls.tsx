'use client';

import { ListFilter, LoaderCircle } from 'lucide-react';
import { useId, useState } from 'react';
import { Modal } from '@/shared/presentation/components/Modal';
import {
  FilterForm,
  useFilterPending,
} from '@/shared/presentation/components/forms/FilterForm';
import { FormField } from '@/shared/presentation/components/forms/FormField';
import { useActionFieldError } from '@/shared/presentation/components/forms/use-action-validation';
import {
  catalogFilterSchema,
  catalogHref,
  catalogPath,
  catalogSearchSchema,
  parseCatalogQuery,
  type CatalogQuery,
} from '../../../domain/public-catalog';
import styles from '../styles/catalog-page.module.css';

const sortOptions = [
  { value: '', label: 'По производительности: от меньшей к большей' },
  { value: 'price-asc', label: 'Сначала дешевле' },
  { value: 'price-desc', label: 'Сначала дороже' },
  { value: 'name-asc', label: 'По названию А–Я' },
];

function filterHref(data: FormData) {
  const { query } = parseCatalogQuery(
    Object.fromEntries([...data].map(([key, value]) => [key, String(value)]))
  );
  return catalogHref(query);
}

export function CatalogControls({
  query,
  filterCount,
}: {
  query: CatalogQuery;
  filterCount: number;
}) {
  const sortId = useId();
  const [sort, setSort] = useUrlValue(query.sort ?? '');
  const { q, users, discharge, minPrice, maxPrice, pageSize } = query;
  const filters = { users, discharge, minPrice, maxPrice, pageSize };

  return (
    <div className={styles.controls}>
      <FilterForm
        action={catalogPath}
        className={styles.search}
        aria-label="Поиск по названию"
        formHref={filterHref}
        preserveScroll
        validate={() => catalogSearchSchema}
      >
        <QueryFields query={{ ...filters, sort: query.sort }} />
        <CatalogSearchInput initial={q ?? ''} />
        <CatalogSubmit idle="Найти" busy="Ищем…" />
      </FilterForm>
      <CatalogFilterDialog query={query} count={filterCount} />
      <FilterForm
        action={catalogPath}
        className={styles.sort}
        formHref={filterHref}
        preserveScroll
      >
        <QueryFields query={{ ...filters, q }} />
        <FormField id={sortId} label="Сортировка">
          <select
            id={sortId}
            name="sort"
            value={sort}
            onChange={(event) => {
              setSort(event.currentTarget.value);
              event.currentTarget.form?.requestSubmit();
            }}
          >
            {sortOptions.map(({ value, label }) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
        </FormField>
      </FilterForm>
    </div>
  );
}

function useUrlValue(initial: string) {
  const [applied, setApplied] = useState(initial);
  const [value, setValue] = useState(initial);
  if (applied !== initial) {
    setApplied(initial);
    setValue(initial);
  }
  return [value, setValue] as const;
}

function CatalogSearchInput({ initial }: { initial: string }) {
  const id = useId();
  const [value, setValue] = useUrlValue(initial);
  const error = useActionFieldError('q');
  return (
    <FormField
      id={id}
      label="Поиск по названию"
      error={error}
      errorRole="alert"
    >
      <input
        id={id}
        type="search"
        name="q"
        placeholder="ТАНОС 5"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
    </FormField>
  );
}

function CatalogFilterDialog({
  query,
  count,
}: {
  query: CatalogQuery;
  count: number;
}) {
  const id = useId();
  const dischargeId = useId();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        className={`button secondary ${styles.filterTrigger}`}
        aria-haspopup="dialog"
        aria-controls={id}
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          setOpen(true);
        }}
      >
        <ListFilter size={20} aria-hidden="true" />
        {count ? `Фильтры (${count})` : 'Фильтры'}
      </button>
      <Modal id={id} open={open} onClose={close} title="Фильтры" showHeading>
        <FilterForm
          action={catalogPath}
          className={styles.filterForm}
          formHref={filterHref}
          validate={() => catalogFilterSchema}
          onApplied={close}
          preserveScroll
        >
          <QueryFields
            query={{ q: query.q, sort: query.sort, pageSize: query.pageSize }}
          />
          <CatalogNumberField
            name="users"
            label="Число пользователей"
            value={query.users}
          />
          <FormField id={dischargeId} label="Тип отвода">
            <select
              id={dischargeId}
              name="discharge"
              defaultValue={query.discharge ?? ''}
              aria-describedby={`${dischargeId}-help`}
            >
              <option value="">Любой</option>
              <option value="gravity">Самотёчный</option>
              <option value="forced">Принудительный</option>
            </select>
            <p className="caption" id={`${dischargeId}-help`}>
              Самотёчный — за счёт уклона трубы, принудительный — с насосом.
            </p>
          </FormField>
          <fieldset className={styles.priceFields}>
            <legend>Цена оборудования, ₽</legend>
            <CatalogNumberField
              name="minPrice"
              label="От"
              value={query.minPrice}
            />
            <CatalogNumberField
              name="maxPrice"
              label="До"
              value={query.maxPrice}
            />
          </fieldset>
          <div className={styles.filterActions}>
            <button type="button" className="button secondary" onClick={close}>
              Отмена
            </button>
            <CatalogSubmit idle="Применить" busy="Применяем…" />
          </div>
        </FilterForm>
      </Modal>
    </>
  );
}

function CatalogNumberField({
  name,
  label,
  value,
}: {
  name: 'users' | 'minPrice' | 'maxPrice';
  label: string;
  value?: string;
}) {
  const id = useId();
  const error = useActionFieldError(name);
  return (
    <FormField id={id} label={label} error={error} errorRole="alert">
      <input
        id={id}
        name={name}
        inputMode="numeric"
        defaultValue={value}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
    </FormField>
  );
}

function QueryFields({ query }: { query: CatalogQuery }) {
  return Object.entries(query).map(([name, value]) =>
    value ? <input key={name} type="hidden" name={name} value={value} /> : null
  );
}

function CatalogSubmit({ idle, busy }: { idle: string; busy: string }) {
  const pending = useFilterPending();
  return (
    <button
      className="button"
      type="submit"
      disabled={pending}
      aria-busy={pending}
    >
      <span className={styles.submitLabel}>
        <span aria-hidden={pending}>{idle}</span>
        <span aria-hidden={!pending}>
          <LoaderCircle className="loading-spinner" aria-hidden />
          {busy}
        </span>
      </span>
    </button>
  );
}
