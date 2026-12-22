'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActionField,
  HiddenFields,
} from '@/shared/presentation/components/forms/ActionForm';
import {
  accessConfirmation,
  compareContact,
  needsVerification,
  recipient,
  revokeInvites,
} from './request-account';
import styles from './request-account.module.css';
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

  return <div ref={region}>{children}</div>;
}

export function AccountComparison({
  contact,
  account,
}: {
  contact: { name: string; phone: string };
  account?: OfficeAccount;
}) {
  return (
    <div className={styles.comparison}>
      <div>
        <small>В заявке</small>
        <strong>{contact.name}</strong>
        <span>{contact.phone}</span>
      </div>
      {account && (
        <div>
          <small>В кабинете №{account.id}</small>
          <strong>{account.name?.trim() || 'Имя в кабинете не указано'}</strong>
          <span>{account.phone || 'Телефон не указан'}</span>
          <span>{account.email}</span>
        </div>
      )}
    </div>
  );
}

export function RequestAccountForm({
  snapshot,
  commandKey,
  requestContact,
  initialQuery,
  matches = [],
  replacement,
}: {
  snapshot: RequestSnapshot;
  commandKey: string;
  requestContact: { name: string; phone: string };
  initialQuery: string;
  matches?: OfficeAccount[];
  replacement?: OfficeAccount;
}) {
  const suggestedAccount = matches.length === 1 ? matches[0] : undefined;
  const [selected, setSelected] = useState(suggestedAccount);
  const [verified, setVerified] = useState(false);
  const verify = selected && needsVerification(requestContact, selected);

  return (
    <OfficeForm
      action={replacement ? relinkRequestAccount : linkRequestAccount}
      submit={replacement ? 'Перенести доступ' : 'Открыть доступ к заявке'}
      submitDisabled={
        !selected || selected.id === replacement?.id || (verify && !verified)
      }
      secondary
      protectChanges={Boolean(replacement)}
      confirmation={
        selected
          ? accessConfirmation(
              snapshot.requestId,
              requestContact,
              selected,
              replacement
            )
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
      {replacement && (
        <p className="office-pre-wrap">
          Прежний получатель: {recipient(replacement)}. Его доступ будет закрыт.{' '}
          {revokeInvites}
        </p>
      )}
      <div role="status" className={styles.selection}>
        {suggestedAccount && selected?.id === suggestedAccount.id && (
          <strong>Предложен по телефону</strong>
        )}
        <AccountComparison account={selected} contact={requestContact} />
        {selected && (
          <p className={verify ? styles.warning : undefined}>
            {compareContact(requestContact, selected)}
          </p>
        )}
      </div>
      {verify && (
        <label key={selected.id} className={styles.verify}>
          <input
            type="checkbox"
            required
            checked={verified}
            onChange={(event) => setVerified(event.currentTarget.checked)}
          />
          Я сверил данные с клиентом и подтвердил получателя
        </label>
      )}
      <OfficeAccountChoice
        initialQuery={initialQuery}
        selected={selected}
        matches={matches}
        excludedId={replacement?.id}
        onSelect={(account) => {
          setVerified(false);
          setSelected(account);
        }}
        contact={requestContact}
      />
      {replacement && (
        <ActionField
          name="reason"
          label="Причина исправления"
          hint="Только для сотрудников"
          required
          maxLength={500}
        />
      )}
    </OfficeForm>
  );
}
