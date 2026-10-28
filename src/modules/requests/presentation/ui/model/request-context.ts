'use client';

import { createContext } from 'react';
import type { RequestTopicCode } from '../../../domain/request-topic';
import type { RequestTopic } from '../../../infra/models/request-topic';
import type {
  AssistantHandoff,
  RequestDraft,
  DraftField,
  RequestFormInput,
  RequestStatus,
} from './request';

export interface RequestContextValue {
  draft: RequestDraft;
  setDraft: (draft: RequestDraft, field?: DraftField) => void;
  openRequest: (
    topicCode?: RequestTopicCode,
    productId?: number | null
  ) => void;
  topics: RequestTopic[];
  submissionError: string | null;
  openAssistantRequest: (handoff: AssistantHandoff) => void;
  assistantHandoff: AssistantHandoff | null;
  closeRequest: () => void;
  resetRequest: () => void;
  setExtraDirty: (dirty: boolean) => void;
  resetVersion: number;
  status: RequestStatus;
  submitRequest: (input: RequestFormInput) => Promise<void>;
}

export const RequestContext = createContext<RequestContextValue | null>(null);
