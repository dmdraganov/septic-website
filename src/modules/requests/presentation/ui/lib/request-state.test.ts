import { expect, test } from 'vitest';
import { emptyDraft, type AssistantHandoff } from '../model/request';
import { REQUEST_TOPICS } from '../../../domain/request-topic';
import {
  createInitialRequestState,
  requestActions,
  requestReducer,
} from './request-state';

const initialRequestState = createInitialRequestState(0);
const receipt = { id: 42, inAccount: true };

const filledDraft = {
  ...emptyDraft,
  name: 'Александр',
  phone: '+7 999 123 45 67',
  locality: 'Истра',
  text: 'Дом для четырёх человек',
};

test('loading request options applies the requested topic and preserves typed fields', () => {
  const opened = requestReducer(
    initialRequestState,
    requestActions.opened({
      topicId: 0,
      productId: 31,
      pendingTopic: REQUEST_TOPICS.installation,
    })
  );
  const edited = requestReducer(
    opened,
    requestActions.draftChanged({ name: 'Анна' })
  );
  const loaded = requestReducer(
    edited,
    requestActions.topicsLoaded([
      { id: 17, code: REQUEST_TOPICS.selection, name: 'Подбор' },
      { id: 19, code: REQUEST_TOPICS.installation, name: 'Монтаж' },
    ])
  );
  expect(loaded.draft.topicId).toBe(19);
  expect(loaded.draft.name).toBe('Анна');
  expect(loaded.draft.productId).toBe(31);
  expect(loaded.defaultTopicId).toBe(17);
});

test('resetting a request restores the database ID of the default topic', () => {
  const initial = createInitialRequestState(17);
  expect(initial.draft.topicId).toBe(17);
  const opened = requestReducer(
    initial,
    requestActions.opened({ topicId: 19, productId: 31 })
  );
  const completed = requestReducer(opened, requestActions.completed());
  expect(completed.draft).toStrictEqual({ ...emptyDraft, topicId: 17 });
  const submitted = requestReducer(opened, requestActions.submissionStarted());
  const success = requestReducer(
    submitted,
    requestActions.submissionSucceeded(receipt)
  );
  expect(success.draft).toStrictEqual(completed.draft);
});

test('opening a request prefills its topicId and productId without marking it edited', () => {
  const state = requestReducer(
    initialRequestState,
    requestActions.opened({ topicId: 19, productId: 31 })
  );

  expect(state.isOpen).toBe(true);
  expect(state.hasChanges).toBe(false);
  expect(state.draft).toStrictEqual({
    ...emptyDraft,
    topicId: 19,
    productId: 31,
  });
  expect(initialRequestState.draft).toStrictEqual(emptyDraft);
});

test('closing and reopening preserve contact details and unsaved changes', () => {
  const edited = requestReducer(
    initialRequestState,
    requestActions.draftChanged(filledDraft)
  );
  const closed = requestReducer(edited, requestActions.closed());
  const reopened = requestReducer(
    closed,
    requestActions.opened({ topicId: 20, productId: null })
  );

  expect(closed.isOpen).toBe(false);
  expect(reopened.hasChanges).toBe(true);
  expect(reopened.draft).toStrictEqual({
    ...filledDraft,
    topicId: 20,
  });
});

test('submission keeps the draft until success and ignores repeated starts', () => {
  const edited = requestReducer(
    initialRequestState,
    requestActions.draftChanged(filledDraft)
  );
  const submitting = requestReducer(edited, requestActions.submissionStarted());

  expect(submitting.status).toBe('submitting');
  expect(submitting.draft).toStrictEqual(filledDraft);
  expect(submitting.hasChanges).toBe(true);
  expect(requestReducer(submitting, requestActions.submissionStarted())).toBe(
    submitting
  );
});

test('a failed submission preserves the draft and allows a retry', () => {
  const edited = requestReducer(
    initialRequestState,
    requestActions.draftChanged(filledDraft)
  );
  const submitting = requestReducer(edited, requestActions.submissionStarted());
  const failed = requestReducer(
    submitting,
    requestActions.submissionFailed('Сервер недоступен')
  );
  expect(failed.draft).toStrictEqual(filledDraft);
  expect(failed.hasChanges).toBe(true);
  expect(failed.status).toBe('idle');
  expect(failed.submissionError).toBe('Сервер недоступен');
  expect(failed.resetVersion).toBe(edited.resetVersion);
  const retry = requestReducer(failed, requestActions.submissionStarted());
  expect(retry.status).toBe('submitting');
  expect(retry.submissionError).toBe(null);
});

test('opening another request during submission preserves the submitted topicId and productId', () => {
  const submitting = requestReducer(
    requestReducer(
      initialRequestState,
      requestActions.draftChanged({
        ...filledDraft,
        topicId: 19,
        productId: 31,
      })
    ),
    requestActions.submissionStarted()
  );
  const reopened = requestReducer(
    submitting,
    requestActions.opened({ topicId: 20, productId: 32 })
  );

  expect(reopened.isOpen).toBe(true);
  expect(reopened.status).toBe('submitting');
  expect(reopened.draft).toStrictEqual(submitting.draft);
});

test('success resets the draft and form state while keeping the dialog open', () => {
  const opened = requestReducer(
    initialRequestState,
    requestActions.opened({ topicId: 19, productId: null })
  );
  const edited = requestReducer(
    opened,
    requestActions.draftChanged(filledDraft)
  );
  const submitting = requestReducer(edited, requestActions.submissionStarted());
  const success = requestReducer(
    submitting,
    requestActions.submissionSucceeded(receipt)
  );

  expect(success.draft).toStrictEqual(emptyDraft);
  expect(success.hasChanges).toBe(false);
  expect(success.status).toBe('success');
  expect(success.receipt).toStrictEqual(receipt);
  expect(success.isOpen).toBe(true);
  expect(success.resetVersion).toBe(submitting.resetVersion + 1);
  expect(
    requestReducer(success, requestActions.submissionSucceeded(receipt))
  ).toBe(success);
  const closed = requestReducer(success, requestActions.closed());
  expect(closed.status).toBe('idle');
  expect(closed.receipt).toBe(null);
});

test('discarding a pending request prevents a late success from restoring its result', () => {
  const edited = requestReducer(
    initialRequestState,
    requestActions.draftChanged(filledDraft)
  );
  const submitting = requestReducer(edited, requestActions.submissionStarted());
  const discarded = requestReducer(submitting, requestActions.completed());

  expect(discarded.draft).toStrictEqual(emptyDraft);
  expect(discarded.isOpen).toBe(false);
  expect(discarded.hasChanges).toBe(false);
  expect(discarded.status).toBe('idle');
  expect(discarded.resetVersion).toBe(submitting.resetVersion + 1);
  expect(
    requestReducer(discarded, requestActions.submissionSucceeded(receipt))
  ).toBe(discarded);
});

const handoff: AssistantHandoff = {
  draft: {
    topicId: 19,
    locality: 'под Истрой',
    productId: 31,
    text: 'Нужен монтаж для четырёх человек.',
  },
  source: 'summary',
  transcript: 'Клиент: Нужен монтаж для четырёх человек.',
};

test('assistant prefill updates automatic fields without duplicating previous summaries', () => {
  const first = requestReducer(
    initialRequestState,
    requestActions.assistantApplied(handoff)
  );
  const revised = {
    ...handoff,
    draft: {
      ...handoff.draft,
      topicId: 20,
      productId: null,
      text: 'Нужно обслуживание.',
    },
  };
  const second = requestReducer(
    first,
    requestActions.assistantApplied(revised)
  );
  expect(second.isOpen).toBe(true);
  expect(second.hasChanges).toBe(true);
  expect(second.draft).toStrictEqual({ ...emptyDraft, ...revised.draft });
  expect(second.editedFields).toStrictEqual({});
  expect(second.assistantHandoff?.transcript).toBe(revised.transcript);
});

test('assistant preserves manual contact details, topicId, location, productId and text', () => {
  const manualDraft = {
    ...filledDraft,
    topicId: 18,
    productId: 33,
  };
  const edited = requestReducer(
    initialRequestState,
    requestActions.draftChanged(manualDraft)
  );
  const result = requestReducer(
    edited,
    requestActions.assistantApplied(handoff)
  );
  expect(result.draft).toStrictEqual(manualDraft);
  expect(result.assistantHandoff?.source).toBe('summary');
});

test('clearing an automatic field or selecting the default topicId counts as a manual edit', () => {
  const first = requestReducer(
    initialRequestState,
    requestActions.assistantApplied(handoff)
  );
  const cleared = requestReducer(
    first,
    requestActions.draftChanged({ productId: null, text: '' })
  );
  const result = requestReducer(
    cleared,
    requestActions.assistantApplied(handoff)
  );
  expect(result.draft.productId).toBe(null);
  expect(result.draft.text).toBe('');

  const selected = requestReducer(
    initialRequestState,
    requestActions.draftChanged({ topicId: emptyDraft.topicId })
  );
  expect(
    requestReducer(selected, requestActions.assistantApplied(handoff)).draft
      .topicId
  ).toBe(emptyDraft.topicId);
});

test('fallback preserves the manual text while keeping the transcript separately', () => {
  const edited = requestReducer(
    initialRequestState,
    requestActions.draftChanged(filledDraft)
  );
  const result = requestReducer(
    edited,
    requestActions.assistantApplied({
      ...handoff,
      source: 'transcript',
      draft: { ...handoff.draft, text: handoff.transcript },
    })
  );
  expect(result.draft.text).toBe(filledDraft.text);
  expect(result.assistantHandoff?.transcript).toBe(handoff.transcript);
});

test('assistant prefill cannot change a request during submission and metadata resets on completion', () => {
  const first = requestReducer(
    initialRequestState,
    requestActions.assistantApplied(handoff)
  );
  const submitting = requestReducer(first, requestActions.submissionStarted());
  const result = requestReducer(
    submitting,
    requestActions.assistantApplied({
      ...handoff,
      draft: { ...handoff.draft, topicId: 20 },
    })
  );
  expect(result.draft).toStrictEqual(submitting.draft);
  const success = requestReducer(
    result,
    requestActions.submissionSucceeded(receipt)
  );
  expect(success.assistantHandoff).toBe(null);
  expect(success.editedFields).toStrictEqual({});
  const completed = requestReducer(first, requestActions.completed());
  expect(completed.assistantHandoff).toBe(null);
  expect(completed.editedFields).toStrictEqual({});
});
