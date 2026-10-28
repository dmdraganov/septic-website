'use client';

import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
  createInitialRequestState,
  requestReducer,
} from '../lib/request-state';
import type { RequestTopic } from '../../../infra/models/request-topic';
import type {
  AssistantHandoff,
  RequestDraft,
  DraftField,
  RequestFormInput,
} from '../model/request';
import {
  REQUEST_TOPICS,
  type RequestTopicCode,
} from '../../../domain/request-topic';
import { submitRequest as saveRequest } from '../lib/submit-request';

const DEFAULT_REQUEST_TOPIC = REQUEST_TOPICS.selection;

export function useRequestState(topics: RequestTopic[]) {
  const defaultTopicId =
    topics.find(({ code }) => code === DEFAULT_REQUEST_TOPIC)?.id ?? 0;
  const [state, dispatch] = useReducer(
    requestReducer,
    defaultTopicId,
    createInitialRequestState
  );
  const pendingSubmission = useRef<AbortController | null>(null);

  const cancelSubmission = useCallback(() => {
    pendingSubmission.current?.abort();
    pendingSubmission.current = null;
  }, []);

  useEffect(() => cancelSubmission, [cancelSubmission]);

  const setDraft = useCallback((draft: RequestDraft, field?: DraftField) => {
    dispatch({ type: 'draftChanged', draft, field });
  }, []);

  const openAssistantRequest = useCallback((handoff: AssistantHandoff) => {
    dispatch({ type: 'assistantApplied', handoff });
  }, []);

  const openRequest = useCallback(
    (
      topicCode: RequestTopicCode = DEFAULT_REQUEST_TOPIC,
      productId: number | null = null
    ) => {
      const topicId =
        topics.find(({ code }) => code === topicCode)?.id ?? defaultTopicId;
      dispatch({ type: 'opened', topicId, productId });
    },
    [topics, defaultTopicId]
  );

  const closeRequest = useCallback(() => {
    dispatch({ type: 'closed' });
  }, []);

  const resetRequest = useCallback(() => {
    cancelSubmission();
    dispatch({ type: 'completed' });
  }, [cancelSubmission]);

  const submitRequest = useCallback(
    async (input: RequestFormInput) => {
      if (state.status !== 'idle' || pendingSubmission.current !== null) return;
      const submission = new AbortController();
      pendingSubmission.current = submission;
      dispatch({ type: 'submissionStarted' });

      try {
        await saveRequest(input, submission.signal);
        if (pendingSubmission.current !== submission) return;
        dispatch({ type: 'submissionSucceeded' });
      } catch (error) {
        if (pendingSubmission.current !== submission) return;
        dispatch({
          type: 'submissionFailed',
          error:
            error instanceof Error
              ? error.message
              : 'Не удалось отправить заявку. Попробуйте ещё раз.',
        });
      } finally {
        if (pendingSubmission.current === submission)
          pendingSubmission.current = null;
      }
    },
    [state.status]
  );

  return {
    ...state,
    setDraft,
    openRequest,
    openAssistantRequest,
    closeRequest,
    resetRequest,
    submitRequest,
  };
}
