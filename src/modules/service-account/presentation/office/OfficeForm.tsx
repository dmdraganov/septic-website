'use client';

import type { ComponentProps } from 'react';
import { ActionForm } from '@/shared/presentation/components/forms/ActionForm';
import {
  officeDocumentFormSchema,
  officeFormSchema,
} from './office-form-schemas';

const snapshotFields = [
  'revision',
  'version',
  'dataSignature',
  'visitId',
  'key',
  'consentVersionId',
];

export function OfficeForm({
  protectChanges = true,
  document = false,
  snapshotFields: fields = snapshotFields,
  ...props
}: Omit<ComponentProps<typeof ActionForm>, 'validate'> & {
  document?: boolean;
}) {
  return (
    <ActionForm
      {...props}
      validate={document ? () => officeDocumentFormSchema : officeFormSchema}
      protectChanges={protectChanges}
      snapshotFields={fields}
    />
  );
}
