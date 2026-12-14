'use client';

import type { ComponentProps } from 'react';
import { ActionForm } from './ActionForm';

const officeSnapshotFields = [
  'revision',
  'version',
  'dataSignature',
  'visitId',
  'key',
  'consentVersionId',
];

export function OfficeActionForm({
  protectChanges = true,
  snapshotFields = officeSnapshotFields,
  ...props
}: ComponentProps<typeof ActionForm>) {
  return (
    <ActionForm
      {...props}
      protectChanges={protectChanges}
      snapshotFields={snapshotFields}
    />
  );
}
