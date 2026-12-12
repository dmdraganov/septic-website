'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { russianPhoneSchema } from '@/shared/domain/phone';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { requestLabels } from '../labels';
import { OfficeRequestSource } from './OfficeRequestSource';
import { findManualRequestMatches } from './request-actions';

type MatchResult = Awaited<ReturnType<typeof findManualRequestMatches>>;
export function ManualRequestFields({
  topicOptions,
}: {
  topicOptions: { value: string | number; label: string }[];
}) {
  const [phone, setPhone] = useState('');
  const [retry, setRetry] = useState(0);
  const [checked, setChecked] = useState<{
    phone: string;
    retry: number;
    result: MatchResult;
  }>();
  const ready = russianPhoneSchema.safeParse(phone).success;
  const current =
    checked?.phone === phone && checked.retry === retry
      ? checked.result
      : undefined;
  const pending = ready && !current;
  const matches = ready ? (current?.matches ?? []) : [];
  const error = ready ? current?.error : undefined;

  useEffect(() => {
    if (!pending) return;
    let cancelled = false;
    const timeout = setTimeout(() => {
      void findManualRequestMatches(phone)
        .catch(() => ({
          matches: [],
          error: 'Не удалось проверить открытые заявки.',
        }))
        .then((result) => {
          if (!cancelled) setChecked({ phone, retry, result });
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [phone, pending, retry]);

  return (
    <>
      <div className="office-grid office-grid-two">
        <Field name="name" label="Имя клиента" required maxLength={100} />
        <Field
          name="phone"
          label="Телефон"
          type="tel"
          onChange={(event) => setPhone(event.currentTarget.value)}
          required
          maxLength={30}
        />
        <OfficeRequestSource />
        <Field name="topicId" label="Тема" options={topicOptions} required />
        <Field
          name="locality"
          label="Населённый пункт"
          required
          maxLength={50}
        />
        <Field name="address" label="Адрес объекта" maxLength={255} />
      </div>
      <div>
        <p className="office-muted" role="status">
          {pending
            ? 'Проверяем открытые заявки…'
            : error
              ? error
              : matches.length
                ? 'По этому телефону есть открытые заявки. Можно открыть существующую или создать новую.'
                : ready
                  ? 'Открытых заявок по этому телефону нет.'
                  : 'Введите телефон, чтобы проверить открытые заявки.'}
        </p>
        {error && (
          <button
            type="button"
            className="action-button action-secondary"
            onClick={() => setRetry((current) => current + 1)}
          >
            Повторить поиск заявок
          </button>
        )}
        {matches.length > 0 && (
          <ul className="office-detail-list">
            {matches.map((match) => {
              const query = new URLSearchParams({
                back: '/admin/requests/new',
                focus: 'contact',
              });
              return (
                <li key={match.id}>
                  <div>
                    <strong>
                      {match.topic} №{match.id}
                    </strong>
                    <small className="office-meta">
                      {[
                        match.locality,
                        match.address,
                        requestLabels[match.status],
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </div>
                  <Link
                    href={`/admin/requests/${match.id}?${query}#request-contact`}
                  >
                    Записать контакт в заявке №{match.id}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
