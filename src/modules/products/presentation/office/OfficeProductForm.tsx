'use client';

import type { ComponentProps } from 'react';
import { OfficeActionForm } from '@/shared/presentation/components/forms/OfficeActionForm';
import { officeProductFormSchema } from '../../domain/office-product-form';

export function OfficeProductForm(
  props: Omit<ComponentProps<typeof OfficeActionForm>, 'validate'>
) {
  return (
    <OfficeActionForm {...props} validate={() => officeProductFormSchema} />
  );
}
