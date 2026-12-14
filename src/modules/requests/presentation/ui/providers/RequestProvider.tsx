'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import type { RequestTopic } from '../../../infra/models/request-topic';
import {
  RequestContactContext,
  type RequestContact,
} from '../model/request-contact-context';
import { RequestTopicsContext } from '../model/request-topics-context';
import { CatalogProvider } from '@/modules/products/presentation/ui/providers/CatalogProvider';
import { useRequestOptions } from '../hooks/useRequestOptions';
import { RequestOptionsContext } from '../model/request-options-context';
import { RequestDialog } from '../widgets/RequestDialog';
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog';
import { useRequestDispatch, useRequestSelector } from '../hooks/useRequest';
import { useUnsavedChangesGuard } from '../../../../../shared/presentation/hooks/useUnsavedChangesGuard';
import { requestActions } from '../lib/request-state';
import {
  cancelRequestSubmission,
  createRequestStore,
  resetRequest,
} from '../lib/request-store';

const emptyTopics: RequestTopic[] = [];
export function RequestProvider({
  children,
  contact,
}: {
  children: ReactNode;
  contact: RequestContact | null;
}) {
  const requestOptions = useRequestOptions();
  const topics = requestOptions.options?.topics ?? emptyTopics;
  const [store] = useState(() => createRequestStore(0));
  useEffect(() => {
    if (topics.length) store.dispatch(requestActions.topicsLoaded(topics));
  }, [store, topics]);

  return (
    <Provider store={store}>
      <RequestOptionsContext.Provider value={requestOptions}>
        <RequestTopicsContext.Provider value={topics}>
          <RequestContactContext.Provider value={contact}>
            <CatalogProvider products={requestOptions.options?.products ?? []}>
              {children}
              <RequestOverlays />
            </CatalogProvider>
          </RequestContactContext.Provider>
        </RequestTopicsContext.Provider>
      </RequestOptionsContext.Provider>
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
