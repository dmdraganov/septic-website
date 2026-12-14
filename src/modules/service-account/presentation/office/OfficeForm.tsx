'use client';

import { createContext, useContext, type ComponentProps } from 'react';
import { OfficeActionForm } from '@/shared/presentation/components/forms/OfficeActionForm';
import { officeFormSchema } from './office-form-schemas';

export const dialogForm = createContext<Pick<
  ComponentProps<typeof OfficeActionForm>,
  'id' | 'onSuccess'
> | null>(null);

export function OfficeForm(
  props: Omit<ComponentProps<typeof OfficeActionForm>, 'validate'>
) {
  const dialog = useContext(dialogForm);
  return (
    <OfficeActionForm {...dialog} {...props} validate={officeFormSchema} />
  );
}
