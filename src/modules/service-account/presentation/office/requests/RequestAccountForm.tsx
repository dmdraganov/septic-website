'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { HiddenFields } from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { officeAction } from '../office-actions';
import type { Accounts, RequestSnapshot } from './office-request-detail-types';
import { OfficeAccountChoice } from '../clients/OfficeAccountChoice';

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
  accounts,
}: {
  snapshot: RequestSnapshot;
  commandKey: string;
  requestContact: { name: string; phone: string };
  accounts: Pick<Accounts[number], 'id' | 'name' | 'email' | 'phone'>[];
}) {
  const [selectedId, setSelectedId] = useState('');
  const selected = accounts.find(({ id }) => String(id) === selectedId);

  return (
    <OfficeForm
      action={officeAction}
      submit="Привязать аккаунт"
      submitDisabled={!selected}
      confirmation={
        selected
          ? `Заявка №${snapshot.requestId} станет доступна в кабинете ${selected.email} (аккаунт №${selected.id}).`
          : undefined
      }
    >
      <HiddenFields
        fields={{ ...snapshot, operation: 'linkAccount', key: commandKey }}
      />
      <OfficeAccountChoice
        accounts={accounts}
        selected={selected}
        onSelect={setSelectedId}
        contact={requestContact}
        required
      />
      {selected && (
        <p className="office-muted">
          Сверьте аккаунт с клиентом по контакту из заявки.
        </p>
      )}
    </OfficeForm>
  );
}
