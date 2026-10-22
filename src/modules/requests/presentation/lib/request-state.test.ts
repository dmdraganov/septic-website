import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyDraft, type AssistantHandoff } from '../model/request';
import { initialRequestState, requestReducer } from './request-state';

const filledDraft = {
  ...emptyDraft,
  name: 'Александр',
  phone: '+7 999 123 45 67',
  town: 'Истра',
  comment: 'Дом для четырёх человек',
};

test('opening a request prefills its topic and model without marking it edited', () => {
  const state = requestReducer(initialRequestState, {
    type: 'opened',
    topic: 'Монтаж',
    model: 'Евролос БИО 5',
  });

  assert.equal(state.isOpen, true);
  assert.equal(state.hasChanges, false);
  assert.deepEqual(state.draft, {
    ...emptyDraft,
    topic: 'Монтаж',
    model: 'Евролос БИО 5',
  });
  assert.deepEqual(initialRequestState.draft, emptyDraft);
});

test('closing and reopening preserve contact details and unsaved changes', () => {
  const edited = requestReducer(initialRequestState, {
    type: 'draftChanged',
    draft: filledDraft,
  });
  const closed = requestReducer(edited, { type: 'closed' });
  const reopened = requestReducer(closed, {
    type: 'opened',
    topic: 'Обслуживание',
    model: '',
  });

  assert.equal(closed.isOpen, false);
  assert.equal(reopened.hasChanges, true);
  assert.deepEqual(reopened.draft, { ...filledDraft, topic: 'Обслуживание' });
});

test('submission keeps the draft until success and ignores repeated starts', () => {
  const edited = requestReducer(initialRequestState, {
    type: 'draftChanged',
    draft: filledDraft,
  });
  const submitting = requestReducer(edited, { type: 'submissionStarted' });

  assert.equal(submitting.status, 'submitting');
  assert.deepEqual(submitting.draft, filledDraft);
  assert.equal(submitting.hasChanges, true);
  assert.strictEqual(
    requestReducer(submitting, { type: 'submissionStarted' }),
    submitting
  );
});

test('opening another request during submission preserves the submitted topic and model', () => {
  const submitting = requestReducer(
    requestReducer(initialRequestState, {
      type: 'draftChanged',
      draft: { ...filledDraft, topic: 'Монтаж', model: 'Евролос БИО 5' },
    }),
    { type: 'submissionStarted' }
  );
  const reopened = requestReducer(submitting, {
    type: 'opened',
    topic: 'Обслуживание',
    model: 'Другая модель',
  });

  assert.equal(reopened.isOpen, true);
  assert.equal(reopened.status, 'submitting');
  assert.deepEqual(reopened.draft, submitting.draft);
});

test('success resets the draft and form state while keeping the dialog open', () => {
  const opened = requestReducer(initialRequestState, {
    type: 'opened',
    topic: 'Монтаж',
    model: '',
  });
  const edited = requestReducer(opened, {
    type: 'draftChanged',
    draft: filledDraft,
  });
  const submitting = requestReducer(edited, { type: 'submissionStarted' });
  const success = requestReducer(submitting, { type: 'submissionSucceeded' });

  assert.deepEqual(success.draft, emptyDraft);
  assert.equal(success.hasChanges, false);
  assert.equal(success.status, 'success');
  assert.equal(success.isOpen, true);
  assert.equal(success.resetVersion, submitting.resetVersion + 1);
  assert.strictEqual(
    requestReducer(success, { type: 'submissionSucceeded' }),
    success
  );
  assert.equal(requestReducer(success, { type: 'closed' }).status, 'idle');
});

test('discarding a pending request prevents a late success from restoring its result', () => {
  const edited = requestReducer(initialRequestState, {
    type: 'draftChanged',
    draft: filledDraft,
  });
  const submitting = requestReducer(edited, { type: 'submissionStarted' });
  const discarded = requestReducer(submitting, { type: 'completed' });

  assert.deepEqual(discarded.draft, emptyDraft);
  assert.equal(discarded.isOpen, false);
  assert.equal(discarded.hasChanges, false);
  assert.equal(discarded.status, 'idle');
  assert.equal(discarded.resetVersion, submitting.resetVersion + 1);
  assert.strictEqual(
    requestReducer(discarded, { type: 'submissionSucceeded' }),
    discarded
  );
});

const handoff: AssistantHandoff = {
  draft: {
    topic: 'Монтаж',
    town: 'под Истрой',
    model: 'Септима 5',
    comment: 'Нужен монтаж для четырёх человек.',
  },
  source: 'summary',
  transcript: 'Клиент: Нужен монтаж для четырёх человек.',
};

test('assistant prefill updates automatic fields without duplicating previous summaries', () => {
  const first = requestReducer(initialRequestState, {
    type: 'assistantApplied',
    handoff,
  });
  const revised = {
    ...handoff,
    draft: {
      ...handoff.draft,
      topic: 'Обслуживание',
      model: '',
      comment: 'Нужно обслуживание.',
    },
  };
  const second = requestReducer(first, {
    type: 'assistantApplied',
    handoff: revised,
  });
  assert.equal(second.isOpen, true);
  assert.equal(second.hasChanges, true);
  assert.deepEqual(second.draft, { ...emptyDraft, ...revised.draft });
  assert.deepEqual(second.editedFields, {});
  assert.equal(second.assistantHandoff?.transcript, revised.transcript);
});

test('assistant preserves manual contact details, topic, location, model and comment', () => {
  const manualDraft = {
    ...filledDraft,
    topic: 'Покупка септика',
    model: 'Септима 3',
  };
  const edited = requestReducer(initialRequestState, {
    type: 'draftChanged',
    draft: manualDraft,
  });
  const result = requestReducer(edited, { type: 'assistantApplied', handoff });
  assert.deepEqual(result.draft, manualDraft);
  assert.equal(result.assistantHandoff?.source, 'summary');
});

test('clearing an automatic field or selecting the default topic counts as a manual edit', () => {
  const first = requestReducer(initialRequestState, {
    type: 'assistantApplied',
    handoff,
  });
  const cleared = requestReducer(first, {
    type: 'draftChanged',
    draft: { ...first.draft, model: '', comment: '' },
  });
  const result = requestReducer(cleared, { type: 'assistantApplied', handoff });
  assert.equal(result.draft.model, '');
  assert.equal(result.draft.comment, '');

  const selected = requestReducer(initialRequestState, {
    type: 'draftChanged',
    draft: emptyDraft,
    field: 'topic',
  });
  assert.equal(
    requestReducer(selected, { type: 'assistantApplied', handoff }).draft.topic,
    emptyDraft.topic
  );
});

test('fallback preserves the manual comment while keeping the transcript separately', () => {
  const edited = requestReducer(initialRequestState, {
    type: 'draftChanged',
    draft: filledDraft,
  });
  const result = requestReducer(edited, {
    type: 'assistantApplied',
    handoff: {
      ...handoff,
      source: 'transcript',
      draft: { ...handoff.draft, comment: handoff.transcript },
    },
  });
  assert.equal(result.draft.comment, filledDraft.comment);
  assert.equal(result.assistantHandoff?.transcript, handoff.transcript);
});

test('assistant prefill cannot change a request during submission and metadata resets on completion', () => {
  const first = requestReducer(initialRequestState, {
    type: 'assistantApplied',
    handoff,
  });
  const submitting = requestReducer(first, { type: 'submissionStarted' });
  const result = requestReducer(submitting, {
    type: 'assistantApplied',
    handoff: { ...handoff, draft: { ...handoff.draft, topic: 'Обслуживание' } },
  });
  assert.deepEqual(result.draft, submitting.draft);
  const success = requestReducer(result, { type: 'submissionSucceeded' });
  assert.equal(success.assistantHandoff, null);
  assert.deepEqual(success.editedFields, {});
  const completed = requestReducer(first, { type: 'completed' });
  assert.equal(completed.assistantHandoff, null);
  assert.deepEqual(completed.editedFields, {});
});
