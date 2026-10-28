'use client';

import { RequestContext } from '../model/request-context';
import { RequestDialog } from '../widgets/RequestDialog';
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog';
import { useRequestState } from '../hooks/useRequestState';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { useState, type ReactNode } from 'react';
import type { RequestTopic } from '../../../infra/models/request-topic';

export function RequestProvider({
  children,
  topics,
}: {
  children: ReactNode;
  topics: RequestTopic[];
}) {
  const { isOpen, hasChanges, ...request } = useRequestState(topics);
  const [extraDirty, setExtraDirty] = useState(false);

  function discardChanges() {
    request.resetRequest();
    setExtraDirty(false);
  }

  const navigation = useUnsavedChangesGuard(
    hasChanges || extraDirty,
    discardChanges
  );

  return (
    <RequestContext.Provider value={{ ...request, topics, setExtraDirty }}>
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
