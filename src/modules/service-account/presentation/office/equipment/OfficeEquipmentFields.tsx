'use client';

import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { OfficeAccountChoice } from '../clients/OfficeAccountChoice';
import { findOfficeAccounts } from '../office-actions';
import { officeAccountSearchSchema } from '../office-form-schemas';

export function EquipmentAccountField() {
  const id = useId();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting: pending },
  } = useForm({
    resolver: zodResolver(officeAccountSearchSchema),
    mode: 'onTouched',
  });
  const [result, setResult] =
    useState<Awaited<ReturnType<typeof findOfficeAccounts>>>();
  const error = errors.query?.message;
  const [selectedId, setSelectedId] = useState('');
  const [resultVersion, setResultVersion] = useState(0);
  const selected = result?.accounts.find(
    (account) => String(account.id) === selectedId
  );

  function search() {
    if (pending) return;
    void handleSubmit(async ({ query }) => {
      try {
        setResult(await findOfficeAccounts(query));
        setSelectedId('');
        setResultVersion((value) => value + 1);
      } catch {
        setError('query', {
          type: 'server',
          message: 'Не удалось найти аккаунты. Повторите поиск.',
        });
      }
    })();
  }

  return (
    <details className="office-disclosure">
      <summary>Привязать аккаунт клиента</summary>
      <div>
        <div className="action-field">
          <label htmlFor={id}>Имя, телефон или почта</label>
          <input
            {...register('query')}
            data-action-ignore
            id={id}
            type="search"
            autoComplete="off"
            spellCheck={false}
            maxLength={100}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? id + '-error' : undefined}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                search();
              }
            }}
          />
          {error && (
            <p id={id + '-error'} role="alert" className="action-alert">
              {error}
            </p>
          )}
        </div>
        <div className="action-row">
          <button
            className="action-button action-secondary"
            type="button"
            onClick={search}
            disabled={pending}
            data-pending={pending || undefined}
          >
            {pending ? 'Ищем аккаунты…' : 'Найти аккаунт'}
          </button>
        </div>
        {result && (
          <p role="status" className="office-muted">
            {result.total
              ? `Показано ${result.accounts.length} из ${result.total}. Сверьте телефон аккаунта с телефоном установки.`
              : 'Аккаунты не найдены. Уточните запрос.'}
          </p>
        )}
        {!!result?.accounts.length && (
          <OfficeAccountChoice
            key={resultVersion}
            accounts={result.accounts}
            selected={selected}
            onSelect={setSelectedId}
          />
        )}
      </div>
    </details>
  );
}

export function EquipmentModelFields({
  products,
  initial,
  externalModel,
}: {
  products: { id: number; name: string }[];
  initial?: number | null;
  externalModel?: string | null;
}) {
  const [productId, setProductId] = useState(initial ? String(initial) : '');
  const [externalDraft, setExternalDraft] = useState(externalModel ?? '');
  return (
    <>
      <Field
        name="productId"
        label="Модель каталога"
        initial={initial}
        options={[
          { value: '', label: 'Модель вне каталога' },
          ...products.map(({ id, name }) => ({ value: id, label: name })),
        ]}
        onChange={(event) => setProductId(event.currentTarget.value)}
      />
      {!productId && (
        <Field
          name="externalModel"
          label="Название модели вне каталога"
          initial={externalDraft}
          maxLength={100}
          hint="До 100 символов."
          onChange={(event) => setExternalDraft(event.currentTarget.value)}
          required
        />
      )}
    </>
  );
}
