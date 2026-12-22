'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { russianPhoneSchema } from '@/shared/domain/phone';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { officeHref } from '@/shared/domain/office-search';
import { formatPhoneInput } from '@/shared/presentation/lib/phone-input';
import { matchDeadline, matchSummary } from './manual-request';
import styles from './manual-request.module.css';
import { OfficeRequestSource } from './OfficeRequestSource';
import { findManualRequestMatches } from './request-actions';

type MatchResult = Awaited<ReturnType<typeof findManualRequestMatches>>;
export function ManualRequestFields({
  topicOptions,
  client,
}: {
  topicOptions: { value: string | number; label: string }[];
  client: { name: string | null; phone: string | null } | null;
}) {
  const initialPhone = formatPhoneInput(client?.phone ?? null);
  const [phone, setPhone] = useState(initialPhone);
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
  const pending = ready && current === undefined;
  const matches = current?.matches ?? [];
  const error = current === null;

  useEffect(() => {
    if (!pending) return;
    let cancelled = false;
    const timeout = setTimeout(() => {
      void findManualRequestMatches(phone)
        .catch(() => null)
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
        <Field
          name="name"
          label="Имя клиента"
          initial={client?.name}
          required
          maxLength={100}
        />
        <Field
          name="phone"
          label="Телефон"
          type="tel"
          initial={initialPhone}
          onChange={(event) => {
            setChecked(undefined);
            setPhone(event.currentTarget.value);
          }}
          required
          maxLength={30}
        />
        <div className={styles.check}>
          <p className="office-muted" role="status">
            {pending
              ? 'Проверяем открытые заявки…'
              : error
                ? 'Не удалось проверить открытые заявки.'
                : current
                  ? matchSummary(current.total, matches.length)
                  : 'Введите полный российский номер для проверки открытых заявок.'}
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
          {current && matches.length > 0 && (
            <>
              <p>
                Если это другое обращение, продолжите создание новой заявки.
                Ссылки откроются в новой вкладке.
              </p>
              <ul className={styles.matches}>
                {matches.map((match) => (
                  <li key={match.id}>
                    <div className="inline-meta">
                      <strong>
                        {match.topic} №{match.id}
                      </strong>
                      {(match.locality || match.address) && (
                        <span>
                          {[match.locality, match.address]
                            .filter(Boolean)
                            .join(', ')}
                        </span>
                      )}
                      <span>
                        {matchDeadline(match.nextContactAt, current.now)}
                      </span>
                    </div>
                    <div className={styles.links}>
                      <Link
                        className="office-text-link"
                        href={`/admin/requests/${match.id}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Открыть заявку №{match.id} (новая вкладка)
                      </Link>
                      <Link
                        className="office-text-link"
                        href={`/admin/requests/${match.id}?focus=contact#request-contact`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Записать контакт
                        <span className="sr-only">
                          {' '}
                          в заявке №{match.id} (новая вкладка)
                        </span>
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
              <Link
                className="office-text-link"
                target="_blank"
                rel="noreferrer"
                href={officeHref('/admin/requests', {
                  exactPhone: current.phone,
                  status: 'open',
                })}
              >
                Все совпадения (новая вкладка)
              </Link>
            </>
          )}
        </div>
        <OfficeRequestSource />
      </div>
      <h2 className={styles.section}>Объект и обращение</h2>
      <div className="office-grid office-grid-two">
        <Field name="topicId" label="Тема" options={topicOptions} required />
        <Field
          name="locality"
          label="Населённый пункт"
          required
          maxLength={50}
        />
      </div>
      <Field name="address" label="Адрес объекта" maxLength={255} />
    </>
  );
}
