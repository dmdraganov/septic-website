'use client';

import { ActionField } from '@/shared/presentation/components/forms/ActionForm';

export type OfficeAccount = {
  id: number;
  name: string | null;
  email: string;
  phone: string | null;
};

export function OfficeAccountChoice({
  accounts,
  selected,
  onSelect,
  required = false,
  contact,
}: {
  accounts: OfficeAccount[];
  selected?: OfficeAccount;
  onSelect: (id: string) => void;
  required?: boolean;
  contact?: { name: string; phone: string };
}) {
  return (
    <>
      <ActionField
        name="userId"
        label="Аккаунт клиента"
        initial={selected?.id}
        options={[
          { value: '', label: required ? 'Выберите аккаунт' : 'Без привязки' },
          ...accounts.map(({ id, name, email }) => ({
            value: id,
            label: `${name ? name + ' (' + email + ')' : email}, №${id}`,
          })),
        ]}
        onChange={(event) => onSelect(event.currentTarget.value)}
        required={required}
      />
      {(selected || contact) && (
        <dl className="office-account-comparison">
          {contact && (
            <div>
              <dt>Контакт в заявке</dt>
              <dd>{contact.name}</dd>
              <dd>{contact.phone}</dd>
            </div>
          )}
          {selected && (
            <div>
              <dt>Выбранный аккаунт</dt>
              {selected.name && <dd>{selected.name}</dd>}
              <dd>{selected.email}</dd>
              <dd>{selected.phone || 'Телефон не указан'}</dd>
            </div>
          )}
        </dl>
      )}
    </>
  );
}
