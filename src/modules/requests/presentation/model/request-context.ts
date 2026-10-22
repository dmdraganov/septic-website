'use client';

import { createContext } from 'react';
import {
  type AssistantHandoff,
  type Draft,
  type DraftField,
  type RequestStatus,
} from './request';

export interface RequestContextValue {
  draft: Draft;
  setDraft: (draft: Draft, field?: DraftField) => void;
  openRequest: (topic?: string, model?: string) => void;
  openAssistantRequest: (handoff: AssistantHandoff) => void;
  assistantHandoff: AssistantHandoff | null;
  closeRequest: () => void;
  complete: () => void;
  setExtraDirty: (dirty: boolean) => void;
  resetVersion: number;
  status: RequestStatus;
  submitRequest: () => void;
}

export const RequestContext = createContext<RequestContextValue | null>(null);
