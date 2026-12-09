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
  replacement,
}: {
  snapshot: RequestSnapshot;
  commandKey: string;
  requestContact: { name: string; phone: string };
  initialQuery: string;
  replacement?: {
    currentId: number;
    equipmentId?: number;
    relatedIds: number[];
  };
}) {
  const [selected, setSelected] = useState<OfficeAccount>();
  const matchingPhone =
    normalizePhone(selected?.phone ?? '') ===
    normalizePhone(requestContact.phone);
  const affected = replacement
    ? [
        'У прежнего кабинета закроется доступ к заявке. Ожидающие напоминания и действующие приглашения по затронутым записям будут отменены.',
        replacement.equipmentId &&
          `Установка №${replacement.equipmentId} перейдёт в выбранный кабинет.`,
        replacement.relatedIds.length > 0 &&
          `Заявки ${replacement.relatedIds.map((id) => '№' + id).join(', ')} потребуется привязать отдельно.`,
      ]
        .filter(Boolean)
        .join(' ')
    : '';

  return (
    <OfficeForm
      action={replacement ? relinkRequestAccount : linkRequestAccount}
      submit={replacement ? 'Перенести доступ' : 'Открыть доступ к заявке'}
      submitDisabled={!selected || selected.id === replacement?.currentId}
      confirmation={
        selected
          ? [
              `Заявка №${snapshot.requestId} станет доступна в кабинете ${selected.email} (аккаунт №${selected.id}).`,
              matchingPhone
                ? ''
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
          expectedEquipmentId: replacement?.equipmentId,
          expectedRelatedIds: replacement?.relatedIds.join(','),
        }}
      />
      <OfficeAccountChoice
        lookup={{ kind: 'request', initial: initialQuery }}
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
