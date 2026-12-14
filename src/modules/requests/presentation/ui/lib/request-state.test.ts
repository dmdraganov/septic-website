import assert from 'node:assert/strict';
import { test } from 'node:test';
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
  assert.equal(loaded.draft.topicId, 19);
  assert.equal(loaded.draft.name, 'Анна');
  assert.equal(loaded.draft.productId, 31);
  assert.equal(loaded.defaultTopicId, 17);
});

test('resetting a request restores the database ID of the default topic', () => {
  const initial = createInitialRequestState(17);
  assert.equal(initial.draft.topicId, 17);
  const opened = requestReducer(
    initial,
    requestActions.opened({ topicId: 19, productId: 31 })
  );
  const completed = requestReducer(opened, requestActions.completed());
  assert.deepEqual(completed.draft, { ...emptyDraft, topicId: 17 });
  const submitted = requestReducer(opened, requestActions.submissionStarted());
  const success = requestReducer(
    submitted,
    requestActions.submissionSucceeded(receipt)
  );
  assert.deepEqual(success.draft, completed.draft);
});

test('opening a request prefills its topicId and productId without marking it edited', () => {
  const state = requestReducer(
    initialRequestState,
    requestActions.opened({ topicId: 19, productId: 31 })
  );

  assert.equal(state.isOpen, true);
  assert.equal(state.hasChanges, false);
  assert.deepEqual(state.draft, {
    ...emptyDraft,
    topicId: 19,
    productId: 31,
  });
  assert.deepEqual(initialRequestState.draft, emptyDraft);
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

  assert.equal(closed.isOpen, false);
  assert.equal(reopened.hasChanges, true);
  assert.deepEqual(reopened.draft, {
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

  assert.equal(submitting.status, 'submitting');
  assert.deepEqual(submitting.draft, filledDraft);
  assert.equal(submitting.hasChanges, true);
  assert.strictEqual(
    requestReducer(submitting, requestActions.submissionStarted()),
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
  assert.deepEqual(failed.draft, filledDraft);
  assert.equal(failed.hasChanges, true);
  assert.equal(failed.status, 'idle');
  assert.equal(failed.submissionError, 'Сервер недоступен');
  assert.equal(failed.resetVersion, edited.resetVersion);
  const retry = requestReducer(failed, requestActions.submissionStarted());
  assert.equal(retry.status, 'submitting');
  assert.equal(retry.submissionError, null);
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

  assert.equal(reopened.isOpen, true);
  assert.equal(reopened.status, 'submitting');
  assert.deepEqual(reopened.draft, submitting.draft);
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

  assert.deepEqual(success.draft, emptyDraft);
  assert.equal(success.hasChanges, false);
  assert.equal(success.status, 'success');
  assert.deepEqual(success.receipt, receipt);
  assert.equal(success.isOpen, true);
  assert.equal(success.resetVersion, submitting.resetVersion + 1);
  assert.strictEqual(
    requestReducer(success, requestActions.submissionSucceeded(receipt)),
    success
  );
  const closed = requestReducer(success, requestActions.closed());
  assert.equal(closed.status, 'idle');
  assert.equal(closed.receipt, null);
});

test('discarding a pending request prevents a late success from restoring its result', () => {
  const edited = requestReducer(
    initialRequestState,
    requestActions.draftChanged(filledDraft)
  );
  const submitting = requestReducer(edited, requestActions.submissionStarted());
  const discarded = requestReducer(submitting, requestActions.completed());

  assert.deepEqual(discarded.draft, emptyDraft);
  assert.equal(discarded.isOpen, false);
  assert.equal(discarded.hasChanges, false);
  assert.equal(discarded.status, 'idle');
  assert.equal(discarded.resetVersion, submitting.resetVersion + 1);
  assert.strictEqual(
    requestReducer(discarded, requestActions.submissionSucceeded(receipt)),
    discarded
  );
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
  assert.equal(second.isOpen, true);
  assert.equal(second.hasChanges, true);
  assert.deepEqual(second.draft, { ...emptyDraft, ...revised.draft });
  assert.deepEqual(second.editedFields, {});
  assert.equal(second.assistantHandoff?.transcript, revised.transcript);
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
  assert.deepEqual(result.draft, manualDraft);
  assert.equal(result.assistantHandoff?.source, 'summary');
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
  assert.equal(result.draft.productId, null);
  assert.equal(result.draft.text, '');

  const selected = requestReducer(
    initialRequestState,
    requestActions.draftChanged({ topicId: emptyDraft.topicId })
  );
  assert.equal(
    requestReducer(selected, requestActions.assistantApplied(handoff)).draft
      .topicId,
    emptyDraft.topicId
  );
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
  assert.equal(result.draft.text, filledDraft.text);
  assert.equal(result.assistantHandoff?.transcript, handoff.transcript);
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
  assert.deepEqual(result.draft, submitting.draft);
  const success = requestReducer(
    result,
    requestActions.submissionSucceeded(receipt)
  );
  assert.equal(success.assistantHandoff, null);
  assert.deepEqual(success.editedFields, {});
  const completed = requestReducer(first, requestActions.completed());
  assert.equal(completed.assistantHandoff, null);
  assert.deepEqual(completed.editedFields, {});
});
