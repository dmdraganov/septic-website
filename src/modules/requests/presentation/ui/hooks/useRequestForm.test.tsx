import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  emptyDraft,
  type RequestDraft,
  type RequestFormInput,
} from '../model/request';
import {
  RequestContext,
  type RequestContextValue,
} from '../model/request-context';
import { useRequestForm } from './useRequestForm';

test('field changes sync text and numeric IDs to the draft and submission, with null for an empty product', async () => {
  let form!: ReturnType<typeof useRequestForm>;
  const edits: RequestDraft[] = [];
  const submissions: RequestFormInput[] = [];
  const draft = {
    ...emptyDraft,
    name: 'Александр',
    phone: '+7 999 123 45 67',
    locality: 'Истра',
    topicId: 17,
  };
  const context: RequestContextValue = {
    draft,
    setDraft: (next) => {
      edits.push(next);
    },
    topics: [],
    openRequest: () => {},
    openAssistantRequest: () => {},
    assistantHandoff: null,
    closeRequest: () => {},
    resetRequest: () => {},
    setExtraDirty: () => {},
    resetVersion: 0,
    status: 'idle',
    submissionError: null,
    submitRequest: async (input) => {
      submissions.push(input);
    },
  };
  function Probe() {
    form = useRequestForm();
    return null;
  }
  renderToStaticMarkup(
    <RequestContext.Provider value={context}>
      <Probe />
    </RequestContext.Provider>
  );

  const name = form.getInputProps('name');
  const nameInput = { type: 'text', name: 'name', value: draft.name };
  name.ref(nameInput);
  nameInput.value = 'Михаил';
  await name.onChange({ type: 'change', target: nameInput });
  assert.equal(edits.at(-1)?.name, 'Михаил');

  const topic = form.getInputProps('topicId');
  const topicSelect = { type: 'select-one', name: 'topicId', value: '17' };
  topic.ref(topicSelect);
  topicSelect.value = '19';
  await topic.onChange({ type: 'change', target: topicSelect });
  assert.equal(edits.at(-1)?.topicId, 19);

  const product = form.getInputProps('productId');
  const productSelect = { type: 'select-one', name: 'productId', value: '' };
  product.ref(productSelect);
  productSelect.value = '31';
  await product.onChange({ type: 'change', target: productSelect });
  assert.equal(edits.at(-1)?.productId, 31);

  const consent = form.register('consent');
  const checkbox = {
    type: 'checkbox',
    name: 'consent',
    checked: true,
    value: 'on',
  };
  consent.ref(checkbox);
  await consent.onChange({ type: 'change', target: checkbox });
  await form.submit();
  assert.equal(submissions.length, 1);
  assert.equal(submissions[0].name, 'Михаил');
  assert.equal(submissions[0].topicId, 19);
  assert.equal(submissions[0].productId, 31);

  productSelect.value = '';
  await product.onChange({ type: 'change', target: productSelect });
  assert.equal(edits.at(-1)?.productId, null);
  await form.submit();
  assert.equal(submissions.length, 2);
  assert.equal(submissions[1].productId, null);
});
