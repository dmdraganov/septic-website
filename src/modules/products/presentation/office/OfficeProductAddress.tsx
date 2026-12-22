'use client';

import { useState } from 'react';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { productSlug } from './product-slug';

export function OfficeProductAddress({
  name,
  slug,
}: {
  name?: string;
  slug?: string;
}) {
  const [address, setAddress] = useState(slug ?? '');
  const [manual, setManual] = useState(slug !== undefined);
  return (
    <>
      <Field
        name="name"
        label="Название модели"
        initial={name}
        maxLength={65}
        hint="До 65 символов."
        required
        onChange={(event) => {
          if (!manual) setAddress(productSlug(event.currentTarget.value));
        }}
      />
      <Field
        name="slug"
        label="Адрес в каталоге"
        initial={address}
        maxLength={50}
        placeholder="tanos-5"
        hint={
          <span className="inline-meta">
            <span>/products/{address.trim().toLowerCase()}</span>
            <span>
              {slug
                ? 'Адрес задан при создании модели.'
                : 'После создания изменить адрес здесь нельзя.'}
            </span>
          </span>
        }
        spellCheck={false}
        required
        readOnly={Boolean(slug)}
        onChange={(event) => {
          setManual(true);
          setAddress(event.currentTarget.value);
        }}
      />
    </>
  );
}
