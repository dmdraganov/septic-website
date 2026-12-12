'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActionField,
  HiddenFields,
} from '@/shared/presentation/components/forms/ActionForm';
import { normalizePhone } from '@/shared/domain/phone';
import { OfficeForm } from '../OfficeForm';
import { linkRequestAccount, relinkRequestAccount } from './request-actions';
import type { RequestSnapshot } from './office-request-detail-types';
import {
  OfficeAccountChoice,
  type OfficeAccount,
} from '../clients/OfficeAccountChoice';

export function RequestAccountRegion({
  linked,
  children,
}: {
  linked: boolean;
  children: ReactNode;
}) {
  const region = useRef<HTMLDivElement>(null);
  const wasLinked = useRef(linked);

  useEffect(() => {
    if (linked && !wasLinked.current) {
      region.current?.scrollIntoView({ block: 'nearest' });
      region.current
        ?.querySelector<HTMLAnchorElement>('[data-linked-account]')
        ?.focus({ preventScroll: true });
    }
    wasLinked.current = linked;
  }, [linked]);

  return (
    <div id="request-account" ref={region}>
      {children}
    </div>
  );
}

export function RequestAccountForm({
  snapshot,
  commandKey,
  requestContact,
  initialQuery,
  suggestedAccount,
  replacement,
}: {
  snapshot: RequestSnapshot;
  commandKey: string;
  requestContact: { name: string; phone: string };
  initialQuery: string;
  suggestedAccount?: OfficeAccount;
  replacement?: {
    currentId: number;
  };
}) {
  const [selected, setSelected] = useState(suggestedAccount);
  const phone = normalizePhone(requestContact.phone);
  const matchingPhone = Boolean(
    phone && normalizePhone(selected?.phone ?? '') === phone
  );
  const affected = replacement
    ? 'У прежнего кабинета закроется доступ к заявке. Действующие приглашения на отзыв будут отозваны.'
    : '';

  return (
    <OfficeForm
      action={replacement ? relinkRequestAccount : linkRequestAccount}
      submit={replacement ? 'Перенести доступ' : 'Привязать аккаунт'}
      submitDisabled={!selected || selected.id === replacement?.currentId}
      confirmation={
        selected
          ? [
              `Заявка №${snapshot.requestId} станет доступна в кабинете ${selected.email} (аккаунт №${selected.id}).`,
              matchingPhone
                ? 'Подтвердите, что сверили аккаунт с клиентом.'
                : 'Телефон кабинета отличается от телефона заявки. Убедитесь, что это тот же клиент.',
              affected,
            ]
              .filter(Boolean)
              .join(' ')
          : undefined
      }
    >
      <HiddenFields
        fields={{
          ...snapshot,
          operation: replacement ? 'relinkAccount' : 'linkAccount',
          key: commandKey,
        }}
      />
      <OfficeAccountChoice
        initialQuery={initialQuery}
        initialSelection={suggestedAccount}
        onSelect={setSelected}
        contact={requestContact}
      />
      {selected && selected.id !== replacement?.currentId && (
        <p className="office-muted">
          {matchingPhone
            ? 'Телефон совпадает с контактом заявки.'
            : 'Телефон отличается от контакта заявки. Сверьте данные клиента.'}
        </p>
      )}
      {selected && selected.id === replacement?.currentId && (
        <p className="office-muted">Выберите новый кабинет для переноса.</p>
      )}
      {replacement && (
        <>
          <p className="office-muted">{affected}</p>
          <ActionField
            name="reason"
            label="Причина исправления"
            required
            maxLength={500}
          />
        </>
      )}
    </OfficeForm>
  );
}
