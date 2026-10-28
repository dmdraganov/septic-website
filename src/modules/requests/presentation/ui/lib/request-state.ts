import {
  emptyDraft,
  type AssistantHandoff,
  type RequestDraft,
  type DraftField,
  type RequestStatus,
} from '../model/request';

interface RequestState {
  draft: RequestDraft;
  isOpen: boolean;
  hasChanges: boolean;
  resetVersion: number;
  status: RequestStatus;
  editedFields: Partial<Record<DraftField, true>>;
  assistantHandoff: AssistantHandoff | null;
  submissionError: string | null;
  defaultTopicId: number;
}

type RequestAction =
  | { type: 'draftChanged'; draft: RequestDraft; field?: DraftField }
  | { type: 'assistantApplied'; handoff: AssistantHandoff }
  | { type: 'opened'; topicId: number; productId: number | null }
  | { type: 'closed' }
  | { type: 'completed' }
  | { type: 'submissionStarted' }
  | { type: 'submissionSucceeded' }
  | { type: 'submissionFailed'; error: string };

export const initialRequestState: RequestState = {
  draft: emptyDraft,
  isOpen: false,
  hasChanges: false,
  resetVersion: 0,
  status: 'idle',
  editedFields: {},
  assistantHandoff: null,
  submissionError: null,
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
    isOpen: state.isOpen,
    resetVersion: state.resetVersion + 1,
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
      let draft = { ...state.draft };
      for (const field of Object.keys(action.handoff.draft) as Array<
        keyof AssistantHandoff['draft']
      >) {
        if (!state.editedFields[field]) {
          draft = { ...draft, [field]: action.handoff.draft[field] };
        }
      }
      return {
        ...state,
        draft,
        assistantHandoff: action.handoff,
        hasChanges: true,
        isOpen: true,
        status: 'idle',
        submissionError: null,
      };
    }
    case 'opened':
      if (state.status === 'submitting') return { ...state, isOpen: true };
      return {
        ...state,
        draft: {
          ...state.draft,
          topicId: action.topicId,
          productId: action.productId,
        },
        isOpen: true,
        status: 'idle',
        submissionError: null,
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
        ? { ...state, status: 'submitting', submissionError: null }
        : state;
    case 'submissionSucceeded':
      return state.status === 'submitting'
        ? { ...resetDraft(state), status: 'success' }
        : state;
    case 'submissionFailed':
      return state.status === 'submitting'
        ? { ...state, status: 'idle', submissionError: action.error }
        : state;
  }
}
