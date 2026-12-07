'use client';

import { useCallback, useContext } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import {
  REQUEST_TOPICS,
  type RequestTopicCode,
} from '../../../domain/request-topic';
import { requestActions, type RequestState } from '../lib/request-state';
import type { createRequestStore, RequestDispatch } from '../lib/request-store';
import { RequestTopicsContext } from '../model/request-topics-context';

export const useRequestDispatch = useDispatch.withTypes<RequestDispatch>();
export const useRequestSelector = useSelector.withTypes<RequestState>();
export const useRequestStore =
  useStore.withTypes<ReturnType<typeof createRequestStore>>();

export function useRequestTopics() {
  const topics = useContext(RequestTopicsContext);
  if (!topics) throw new Error('RequestProvider is required');
  return topics;
}

export function useOpenRequest() {
  const dispatch = useRequestDispatch();
  const topics = useRequestTopics();

  return useCallback(
    (
      topicCode: RequestTopicCode = REQUEST_TOPICS.selection,
      productId: number | null = null
    ) => {
      const topicId =
        topics.find(({ code }) => code === topicCode)?.id ??
        topics.find(({ code }) => code === REQUEST_TOPICS.selection)?.id ??
        topics[0]?.id ??
        0;
      dispatch(
        requestActions.opened({
          topicId,
          productId,
          pendingTopic: topics.length ? undefined : topicCode,
        })
      );
    },
    [dispatch, topics]
  );
}
