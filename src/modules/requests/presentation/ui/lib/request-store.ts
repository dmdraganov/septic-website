import {
  configureStore,
  type ThunkAction,
  type UnknownAction,
} from '@reduxjs/toolkit';
import type { RequestSubmissionInput } from '../../contracts/request-submission';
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
  retry?: { id: string; payload: string };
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
    submission.retry = undefined;
  };
}

export function resetRequest(): RequestThunk {
  return (dispatch) => {
    dispatch(cancelRequestSubmission());
    dispatch(requestActions.completed());
  };
}

export function submitRequest(
  input: Omit<RequestSubmissionInput, 'submissionId'>
): RequestThunk<Promise<number | void>> {
  return async (dispatch, getState, submission) => {
    if (getState().status !== 'idle' || submission.current) return;
    const payload = JSON.stringify(input);
    if (submission.retry?.payload !== payload) {
      submission.retry = { id: crypto.randomUUID(), payload };
    }
    const controller = new AbortController();
    submission.current = controller;
    dispatch(requestActions.submissionStarted());

    try {
      const receipt = await submission.save(
        { ...input, submissionId: submission.retry.id },
        controller.signal
      );
      if (submission.current !== controller) return;
      submission.retry = undefined;
      dispatch(requestActions.submissionSucceeded(receipt));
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
