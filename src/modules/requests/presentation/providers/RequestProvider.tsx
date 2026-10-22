'use client';

import { RequestContext } from '../model/request-context';
import { RequestDialog } from '../widgets/RequestDialog';
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog';
import { useRequestState } from '../hooks/useRequestState';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { useState, type ReactNode } from 'react';

export function RequestProvider({ children }: { children: ReactNode }) {
  const { isOpen, hasChanges, ...request } = useRequestState();
  const [extraDirty, setExtraDirty] = useState(false);

  function discardChanges() {
    request.complete();
    setExtraDirty(false);
  }

  const navigation = useUnsavedChangesGuard(
    hasChanges || extraDirty,
    discardChanges
  );

  return (
    <RequestContext.Provider value={{ ...request, setExtraDirty }}>
      {children}
      <RequestDialog open={isOpen} />
      <UnsavedChangesDialog
        open={navigation.isConfirming}
        onStay={navigation.cancelNavigation}
        onLeave={navigation.confirmNavigation}
      />
    </RequestContext.Provider>
  );
}
