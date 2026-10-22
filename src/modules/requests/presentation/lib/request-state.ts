import {
  emptyDraft,
  type AssistantHandoff,
  type Draft,
  type DraftField,
  type RequestStatus,
} from '../model/request';

interface RequestState {
  draft: Draft;
  isOpen: boolean;
  hasChanges: boolean;
  resetVersion: number;
  status: RequestStatus;
  editedFields: Partial<Record<DraftField, true>>;
  assistantHandoff: AssistantHandoff | null;
}

type RequestAction =
  | { type: 'draftChanged'; draft: Draft; field?: DraftField }
  | { type: 'assistantApplied'; handoff: AssistantHandoff }
  | { type: 'opened'; topic: string; model: string }
  | { type: 'closed' }
  | { type: 'completed' }
  | { type: 'submissionStarted' }
  | { type: 'submissionSucceeded' };

export const initialRequestState: RequestState = {
  draft: emptyDraft,
  isOpen: false,
  hasChanges: false,
  resetVersion: 0,
  status: 'idle',
  editedFields: {},
  assistantHandoff: null,
};

function resetDraft(state: RequestState): RequestState {
  return {
    ...state,
    draft: { ...emptyDraft },
    hasChanges: false,
    resetVersion: state.resetVersion + 1,
    status: 'idle',
    editedFields: {},
    assistantHandoff: null,
  };
}

export function requestReducer(
  state: RequestState,
  action: RequestAction
): RequestState {
  switch (action.type) {
    case 'draftChanged': {
      const editedFields = { ...state.editedFields };
      for (const field of Object.keys(action.draft) as DraftField[]) {
        if (
          field === action.field ||
          action.draft[field] !== state.draft[field]
        ) {
          editedFields[field] = true;
        }
      }
      return { ...state, draft: action.draft, editedFields, hasChanges: true };
    }
    case 'assistantApplied': {
      if (state.status === 'submitting') return { ...state, isOpen: true };
      const draft = { ...state.draft };
      for (const field of Object.keys(action.handoff.draft) as Array<
        keyof AssistantHandoff['draft']
      >) {
        if (!state.editedFields[field])
          draft[field] = action.handoff.draft[field];
      }
      return {
        ...state,
        draft,
        assistantHandoff: action.handoff,
        hasChanges: true,
        isOpen: true,
        status: 'idle',
      };
    }
    case 'opened':
      if (state.status === 'submitting') return { ...state, isOpen: true };
      return {
        ...state,
        draft: { ...state.draft, topic: action.topic, model: action.model },
        isOpen: true,
        status: 'idle',
      };
    case 'closed':
      return {
        ...state,
        isOpen: false,
        status: state.status === 'success' ? 'idle' : state.status,
      };
    case 'completed':
      return { ...resetDraft(state), isOpen: false };
    case 'submissionStarted':
      return state.status === 'idle'
        ? { ...state, status: 'submitting' }
        : state;
    case 'submissionSucceeded':
      return state.status === 'submitting'
        ? { ...resetDraft(state), status: 'success' }
        : state;
  }
}
