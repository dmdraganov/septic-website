'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { russianPhoneSchema } from '@/shared/domain/phone';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { requestLabels } from '../labels';
import { OfficeRequestSource } from './OfficeRequestSource';
import { findManualRequestMatches } from './request-actions';

type MatchResult = Awaited<ReturnType<typeof findManualRequestMatches>>;
type Identity = {
  phone: string;
  topicId: string;
  locality: string;
  address: string;
};

function keyOf({ phone, topicId, locality, address }: Identity) {
  return JSON.stringify([phone, topicId, locality, address]);
}

export function ManualRequestFields({
  initial,
  initialResult,
  topicOptions,
  equipmentId,
}: {
  initial: Identity & { name: string };
  initialResult: MatchResult;
  topicOptions: { value: string | number; label: string }[];
  equipmentId?: number;
}) {
  const [identity, setIdentity] = useState(initial);
  const [retry, setRetry] = useState(0);
  const [checked, setChecked] = useState({
    key: keyOf(initial),
    retry: 0,
    result: initialResult,
  });
  const { phone, topicId, locality, address } = identity;
  const key = keyOf(identity);
  const ready =
    russianPhoneSchema.safeParse(phone).success &&
    Boolean(topicId) &&
    Boolean(locality.trim());
  const pending = ready && (checked.key !== key || checked.retry !== retry);
  const matches = ready && !pending ? checked.result.matches : [];
  const error = ready && !pending ? checked.result.error : undefined;

  useEffect(() => {
    if (!pending) return;
    let cancelled = false;
    const timeout = setTimeout(() => {
      void findManualRequestMatches({
        phone,
        topicId,
        locality,
        address,
        equipmentId,
      })
        .catch(() => ({
          matches: [],
          error: 'Не удалось проверить открытые заявки.',
        }))
        .then((result) => {
          if (!cancelled) setChecked({ key, retry, result });
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [phone, topicId, locality, address, equipmentId, key, pending, retry]);

  function update(field: keyof Identity, value: string) {
    setIdentity((current) => ({ ...current, [field]: value }));
  }

  return (
    <>
      <div className="office-grid office-grid-two">
        <Field
          name="name"
          label="Имя клиента"
          initial={initial.name}
          required
          maxLength={100}
        />
        <Field
          name="phone"
          label="Телефон"
          type="tel"
          initial={initial.phone}
          onChange={(event) => update('phone', event.currentTarget.value)}
          required
          maxLength={30}
        />
        <OfficeRequestSource />
        <Field
          name="topicId"
          label="Тема"
          initial={initial.topicId}
          options={topicOptions}
          onChange={(event) => update('topicId', event.currentTarget.value)}
          required
        />
        <Field
          name="locality"
          label="Населённый пункт"
          initial={initial.locality}
          onChange={(event) => update('locality', event.currentTarget.value)}
          required
          maxLength={50}
        />
        <Field
          name="address"
          label="Адрес объекта"
          initial={initial.address}
          onChange={(event) => update('address', event.currentTarget.value)}
          maxLength={255}
        />
      </div>
      <div>
        <p className="office-muted" role="status">
          {pending
            ? 'Проверяем открытые заявки…'
            : error
              ? error
              : matches.length
                ? 'Есть открытые заявки с похожими данными. Сверьте тему и объект.'
                : ready
                  ? 'Открытых заявок по этим данным нет.'
                  : 'Введите телефон, тему и населённый пункт, чтобы проверить открытые заявки.'}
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
              const back = equipmentId
                ? `/admin/requests/new?installation=${equipmentId}`
                : '/admin/requests/new';
              const query = new URLSearchParams({ back, focus: 'contact' });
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
