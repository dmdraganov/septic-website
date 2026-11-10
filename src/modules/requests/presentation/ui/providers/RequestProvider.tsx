'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import { REQUEST_TOPICS } from '../../../domain/request-topic';
import type { RequestTopic } from '../../../infra/models/request-topic';
import {
  RequestContactContext,
  type RequestContact,
} from '../model/request-contact-context';
import { RequestTopicsContext } from '../model/request-topics-context';
import { RequestDialog } from '../widgets/RequestDialog';
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog';
import { useRequestDispatch, useRequestSelector } from '../hooks/useRequest';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { requestActions } from '../lib/request-state';
import {
  cancelRequestSubmission,
  createRequestStore,
  resetRequest,
} from '../lib/request-store';

export function RequestProvider({
  children,
  topics,
  contact,
}: {
  children: ReactNode;
  topics: RequestTopic[];
  contact: RequestContact | null;
}) {
  const [store] = useState(() => {
    const defaultTopicId =
      topics.find(({ code }) => code === REQUEST_TOPICS.selection)?.id ?? 0;
    return createRequestStore(defaultTopicId);
  });

  return (
    <Provider store={store}>
      <RequestTopicsContext.Provider value={topics}>
        <RequestContactContext.Provider value={contact}>
          {children}
          <RequestOverlays />
        </RequestContactContext.Provider>
      </RequestTopicsContext.Provider>
    </Provider>
  );
}

function RequestOverlays() {
  const dispatch = useRequestDispatch();
  const hasUnsavedChanges = useRequestSelector(
    (state) => state.hasChanges || state.extraDirty
  );

  useEffect(
    () => () => {
      dispatch(cancelRequestSubmission());
    },
    [dispatch]
  );

  const navigation = useUnsavedChangesGuard(hasUnsavedChanges, () => {
    dispatch(resetRequest());
    dispatch(requestActions.extraDirtyChanged(false));
  });

  return (
    <>
      <RequestDialog />
      <UnsavedChangesDialog
        open={navigation.isConfirming}
        onStay={navigation.cancelNavigation}
        onLeave={navigation.confirmNavigation}
      />
    </>
  );
}
