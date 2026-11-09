import {
  configureStore,
  type ThunkAction,
  type UnknownAction,
} from '@reduxjs/toolkit';
import type { RequestSubmissionInput } from '../model/request';
import {
  createInitialRequestState,
  requestActions,
  requestReducer,
  type RequestState,
} from './request-state';
import {
  ConsentVersionConflict,
  submitRequest as saveRequest,
} from './submit-request';

interface Submission {
  current: AbortController | null;
  save: typeof saveRequest;
}

type RequestThunk<Result = void> = ThunkAction<
  Result,
  RequestState,
  Submission,
  UnknownAction
>;

export function createRequestStore(defaultTopicId: number, save = saveRequest) {
  const submission: Submission = { current: null, save };
  return configureStore({
    reducer: requestReducer,
    preloadedState: createInitialRequestState(defaultTopicId),
    // The draft and the chat transcript can contain personal data.
    devTools: false,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ thunk: { extraArgument: submission } }),
  });
}

export type RequestDispatch = ReturnType<typeof createRequestStore>['dispatch'];

export function cancelRequestSubmission(): RequestThunk {
  return (_dispatch, _getState, submission) => {
    submission.current?.abort();
    submission.current = null;
  };
}

export function resetRequest(): RequestThunk {
  return (dispatch) => {
    dispatch(cancelRequestSubmission());
    dispatch(requestActions.completed());
  };
}

export function submitRequest(
  input: RequestSubmissionInput
): RequestThunk<Promise<number | void>> {
  return async (dispatch, getState, submission) => {
    if (getState().status !== 'idle' || submission.current) return;
    const controller = new AbortController();
    submission.current = controller;
    dispatch(requestActions.submissionStarted());

    try {
      await submission.save(input, controller.signal);
      if (submission.current !== controller) return;
      dispatch(requestActions.submissionSucceeded());
    } catch (error) {
      if (submission.current !== controller) return;
      dispatch(
        requestActions.submissionFailed(
          error instanceof Error
            ? error.message
            : 'Не удалось отправить заявку. Попробуйте ещё раз.'
        )
      );
      if (error instanceof ConsentVersionConflict) {
        return error.currentConsentVersionId;
      }
    } finally {
      if (submission.current === controller) submission.current = null;
    }
  };
}
