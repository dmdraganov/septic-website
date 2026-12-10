'use client';

import type { ComponentProps } from 'react';
import { OfficeActionForm } from '@/shared/presentation/components/forms/OfficeActionForm';
import { officeFormSchema } from './office-form-schemas';

export function OfficeForm(
  props: Omit<ComponentProps<typeof OfficeActionForm>, 'validate'>
) {
  return <OfficeActionForm {...props} validate={officeFormSchema} />;
}
