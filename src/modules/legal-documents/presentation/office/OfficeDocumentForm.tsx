'use client';

import type { ComponentProps } from 'react';
import { OfficeActionForm } from '@/shared/presentation/components/forms/OfficeActionForm';
import { documentFormSchema } from './document-form-schema';

export function OfficeDocumentForm(
  props: Omit<ComponentProps<typeof OfficeActionForm>, 'validate'>
) {
  return <OfficeActionForm {...props} validate={() => documentFormSchema} />;
}
