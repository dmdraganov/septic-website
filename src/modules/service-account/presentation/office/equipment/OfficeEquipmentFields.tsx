'use client';

import { useState } from 'react';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import {
  OfficeAccountChoice,
  type OfficeAccount,
} from '../clients/OfficeAccountChoice';
import { OfficeForm } from '../OfficeForm';
import { linkEquipmentAccount } from './equipment-actions';

export function EquipmentAccountField() {
  return <OfficeAccountChoice lookup={{ kind: 'equipment' }} optional />;
}

export function EquipmentAccountForm({
  equipment,
  candidates,
  linked,
}: {
  equipment: {
    id: number;
    revision: number;
    customerName: string | null;
    contactPhone: string | null;
  };
  candidates: OfficeAccount[];
  linked: boolean;
}) {
  const [selected, setSelected] = useState<OfficeAccount>();
  return (
    <OfficeForm
      action={linkEquipmentAccount}
      submit={linked ? 'Сменить кабинет' : 'Привязать кабинет'}
      submitDisabled={!selected}
      confirmation={
        selected &&
        (linked
          ? `Прежний кабинет потеряет доступ к установке. Установка и напоминания будут доступны в кабинете ${selected.email} (аккаунт №${selected.id}).`
          : `Установка и напоминания будут доступны в кабинете ${selected.email} (аккаунт №${selected.id}).`)
      }
    >
      <Hidden
        fields={{
          operation: 'linkEquipmentAccount',
          equipmentId: equipment.id,
          revision: equipment.revision,
        }}
      />
      <OfficeAccountChoice
        lookup={{ kind: 'candidates', accounts: candidates }}
        contact={{
          name: equipment.customerName,
          phone: equipment.contactPhone,
        }}
        onSelect={setSelected}
      />
    </OfficeForm>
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
