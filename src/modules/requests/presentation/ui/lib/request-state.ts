import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import {
  REQUEST_TOPICS,
  type RequestTopicCode,
} from '../../../domain/request-topic';
import type { RequestTopic } from '../../../infra/models/request-topic';
import {
  emptyDraft,
  type AssistantHandoff,
  type RequestDraft,
  type DraftField,
  type RequestStatus,
} from '../model/request';
import type { RequestReceipt } from './submit-request';

export interface RequestState {
  draft: RequestDraft;
  isOpen: boolean;
  hasChanges: boolean;
  extraDirty: boolean;
  resetVersion: number;
  status: RequestStatus;
  editedFields: Partial<Record<DraftField, true>>;
  assistantHandoff: AssistantHandoff | null;
  submissionError: string | null;
  receipt: RequestReceipt | null;
  defaultTopicId: number;
  pendingTopic?: RequestTopicCode;
}

const initialRequestState: RequestState = {
  draft: emptyDraft,
  isOpen: false,
  hasChanges: false,
  extraDirty: false,
  resetVersion: 0,
  status: 'idle',
  editedFields: {},
  assistantHandoff: null,
  submissionError: null,
  receipt: null,
  defaultTopicId: 0,
};

export function createInitialRequestState(
  defaultTopicId: number
): RequestState {
  return {
    ...initialRequestState,
    defaultTopicId,
    draft: { ...emptyDraft, topicId: defaultTopicId },
  };
}

function resetDraft(state: RequestState): RequestState {
  return {
    ...createInitialRequestState(state.defaultTopicId),
    extraDirty: state.extraDirty,
    resetVersion: state.resetVersion + 1,
  };
}

const requestSlice = createSlice({
  name: 'request',
  initialState: initialRequestState,
  reducers: {
    draftChanged(state, { payload }: PayloadAction<Partial<RequestDraft>>) {
      for (const field of Object.keys(payload) as DraftField[]) {
        state.editedFields[field] = true;
      }
      Object.assign(state.draft, payload);
      state.hasChanges = true;
    },
    assistantApplied(state, { payload }: PayloadAction<AssistantHandoff>) {
      state.isOpen = true;
      if (state.status === 'submitting') return;
      for (const field of Object.keys(payload.draft) as Array<
        keyof AssistantHandoff['draft']
      >) {
        if (!state.editedFields[field]) {
          Object.assign(state.draft, { [field]: payload.draft[field] });
        }
      }
      state.assistantHandoff = payload;
      state.hasChanges = true;
      state.status = 'idle';
      state.submissionError = null;
      state.receipt = null;
    },
    opened(
      state,
      {
        payload,
      }: PayloadAction<
        Pick<RequestDraft, 'topicId' | 'productId'> & {
          pendingTopic?: RequestTopicCode;
        }
      >
    ) {
      state.isOpen = true;
      if (state.status === 'submitting') return;
      const { pendingTopic, ...fields } = payload;
      Object.assign(state.draft, fields);
      state.pendingTopic = pendingTopic;
      state.status = 'idle';
      state.submissionError = null;
      state.receipt = null;
    },
    topicsLoaded(state, { payload }: PayloadAction<RequestTopic[]>) {
      const fallback =
        payload.find(({ code }) => code === REQUEST_TOPICS.selection) ??
        payload[0];
      if (!fallback) return;
      state.defaultTopicId = fallback.id;
      if (!state.draft.topicId) {
        state.draft.topicId =
          payload.find(({ code }) => code === state.pendingTopic)?.id ??
          fallback.id;
      }
      state.pendingTopic = undefined;
    },
    closed(state) {
      state.isOpen = false;
      if (state.status === 'success') {
        state.status = 'idle';
        state.receipt = null;
      }
    },
    completed: resetDraft,
    extraDirtyChanged(state, { payload }: PayloadAction<boolean>) {
      state.extraDirty = payload;
    },
    submissionStarted(state) {
      if (state.status !== 'idle') return;
      state.status = 'submitting';
      state.submissionError = null;
    },
    submissionSucceeded(state, { payload }: PayloadAction<RequestReceipt>) {
      if (state.status !== 'submitting') return;
      return {
        ...resetDraft(state),
        isOpen: state.isOpen,
        status: 'success',
        receipt: payload,
      };
    },
    submissionFailed(state, { payload }: PayloadAction<string>) {
      if (state.status !== 'submitting') return;
      state.status = 'idle';
      state.submissionError = payload;
    },
  },
});

export const requestActions = requestSlice.actions;
export const requestReducer = requestSlice.reducer;
