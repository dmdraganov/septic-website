'use client';

import { useCallback, useEffect, useReducer, useRef } from 'react';
import { DEFAULT_REQUEST_TOPIC } from '../data/topics';
import { initialRequestState, requestReducer } from '../lib/request-state';
import type { AssistantHandoff, Draft, DraftField } from '../model/request';

export function useRequestState() {
  const [state, dispatch] = useReducer(requestReducer, initialRequestState);
  const pendingSubmission = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelSubmission = useCallback(() => {
    if (pendingSubmission.current === null) return;
    clearTimeout(pendingSubmission.current);
    pendingSubmission.current = null;
  }, []);

  useEffect(() => cancelSubmission, [cancelSubmission]);

  const setDraft = useCallback((draft: Draft, field?: DraftField) => {
    dispatch({ type: 'draftChanged', draft, field });
  }, []);

  const openAssistantRequest = useCallback((handoff: AssistantHandoff) => {
    dispatch({ type: 'assistantApplied', handoff });
  }, []);

  const openRequest = useCallback(
    (topic = DEFAULT_REQUEST_TOPIC, model = '') => {
      dispatch({ type: 'opened', topic, model });
    },
    []
  );

  const closeRequest = useCallback(() => {
    dispatch({ type: 'closed' });
  }, []);

  const complete = useCallback(() => {
    cancelSubmission();
    dispatch({ type: 'completed' });
  }, [cancelSubmission]);

  const submitRequest = useCallback(() => {
    if (state.status !== 'idle' || pendingSubmission.current !== null) return;
    dispatch({ type: 'submissionStarted' });

    // UI prototype only. Replace the delay with the backend request;
    // clear the draft only after the server confirms persistence.
    pendingSubmission.current = setTimeout(() => {
      pendingSubmission.current = null;
      dispatch({ type: 'submissionSucceeded' });
    }, 800);
  }, [state.status]);

  return {
    ...state,
    setDraft,
    openRequest,
    openAssistantRequest,
    closeRequest,
    complete,
    submitRequest,
  };
}
