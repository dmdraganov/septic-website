import type { ComponentProps } from 'react';
import { ActionField } from '@/shared/presentation/components/forms/ActionForm';

export function OfficeSearchField(
  props: Omit<ComponentProps<typeof ActionField>, 'type' | 'maxLength'>
) {
  return (
    <ActionField {...props} type="search" maxLength={100} spellCheck={false} />
  );
}
