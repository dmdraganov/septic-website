'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { HiddenFields } from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { linkRequestAccount } from './request-actions';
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
}: {
  snapshot: RequestSnapshot;
  commandKey: string;
  requestContact: { name: string; phone: string };
  initialQuery: string;
}) {
  const [selected, setSelected] = useState<OfficeAccount>();

  return (
    <OfficeForm
      action={linkRequestAccount}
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
        lookup={{ kind: 'request', initial: initialQuery }}
        onSelect={setSelected}
        contact={requestContact}
      />
      {selected && (
        <p className="office-muted">
          Сверьте аккаунт с клиентом по контакту из заявки.
        </p>
      )}
    </OfficeForm>
  );
}
