import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { Provider } from 'react-redux';
import { requestActions } from '../lib/request-state';
import { createRequestStore } from '../lib/request-store';
import { ConsentVersionConflict } from '../lib/submit-request';
import { emptyDraft } from '../model/request';
import type { RequestSubmissionInput } from '../../contracts/request-submission';
import { RequestContactContext } from '../model/request-contact-context';
import { formatPhoneInput } from '@/shared/presentation/lib/phone-input';
import { useRequestForm } from './useRequestForm';

test('profile contacts prefill the request until the user edits a field', () => {
  const store = createRequestStore(17);
  const contact = { name: 'Анна', phone: formatPhoneInput('8 999 123 45 67') };
  let form!: ReturnType<typeof useRequestForm>;
  function Probe() {
    form = useRequestForm(23, () => {});
    return null;
  }
  function fields() {
    renderToStaticMarkup(
      <Provider store={store}>
        <RequestContactContext.Provider value={contact}>
          <Probe />
        </RequestContactContext.Provider>
      </Provider>
    );
    const name = { type: 'text', name: 'name', value: '' };
    const phone = { type: 'tel', name: 'phone', value: '' };
    form.getInputProps('name').ref(name);
    form.getInputProps('phone').ref(phone);
    return [name.value, phone.value];
  }
  assert.deepEqual(fields(), ['Анна', '+7 (999) 123-45-67']);
  assert.equal(store.getState().hasChanges, false);
  store.dispatch(requestActions.draftChanged({ name: 'Михаил', phone: '' }));
  assert.deepEqual(fields(), ['Михаил', '']);
  store.dispatch(requestActions.completed());
  assert.deepEqual(fields(), ['Анна', '+7 (999) 123-45-67']);
});

test('field changes sync text and numeric IDs to the draft and submission, with null for an empty product', async () => {
  let form!: ReturnType<typeof useRequestForm>;
  const server: { conflict?: number } = {};
  let currentConsentId = 23;
  const submissions: RequestSubmissionInput[] = [];
  const draft = {
    ...emptyDraft,
    name: 'Александр',
    phone: '+7 (999) 123-45-67',
    locality: 'Истра',
    topicId: 17,
  };
  const store = createRequestStore(draft.topicId, async (input) => {
    submissions.push(input);
    if (server.conflict) {
      throw new ConsentVersionConflict('Согласие обновилось', server.conflict);
    }
  });
  store.dispatch(requestActions.draftChanged(draft));
  function Probe() {
    form = useRequestForm(23, (id) => {
      currentConsentId = id;
    });
    return null;
  }
  renderToStaticMarkup(
    <Provider store={store}>
      <Probe />
    </Provider>
  );

  const name = form.getInputProps('name');
  const nameInput = { type: 'text', name: 'name', value: draft.name };
  name.ref(nameInput);
  nameInput.value = 'Михаил';
  await name.onChange({ type: 'change', target: nameInput });
  assert.equal(store.getState().draft.name, 'Михаил');

  const topic = form.getInputProps('topicId');
  const topicSelect = { type: 'select-one', name: 'topicId', value: '17' };
  topic.ref(topicSelect);
  topicSelect.value = '19';
  await topic.onChange({ type: 'change', target: topicSelect });
  assert.equal(store.getState().draft.topicId, 19);

  const product = form.getInputProps('productId');
  const productSelect = { type: 'select-one', name: 'productId', value: '' };
  product.ref(productSelect);
  productSelect.value = '31';
  await product.onChange({ type: 'change', target: productSelect });
  assert.equal(store.getState().draft.productId, 31);
  assert.equal(store.getState().draft.topicId, 19);
  assert.equal(store.getState().draft.name, 'Михаил');

  const consent = form.register('consent');
  const checkbox = {
    type: 'checkbox',
    name: 'consent',
    checked: true,
    value: 'on',
  };
  consent.ref(checkbox);
  await consent.onChange({ type: 'change', target: checkbox });

  const phone = form.getInputProps('phone');
  const phoneInput = { type: 'tel', name: 'phone', value: '+7 (999) 123-45-6' };
  phone.ref(phoneInput);
  phoneInput.value = '+7 (999) 123-45-6';
  await phone.onChange({ type: 'input', target: phoneInput });
  await form.submit();
  assert.equal(submissions.length, 0);

  phoneInput.value = draft.phone;
  await phone.onChange({ type: 'input', target: phoneInput });
  await form.submit();
  assert.equal(submissions.length, 1);
  assert.equal(submissions[0].name, 'Михаил');
  assert.equal(submissions[0].topicId, 19);
  assert.equal(submissions[0].productId, 31);
  store.dispatch(requestActions.closed());

  productSelect.value = '';
  await product.onChange({ type: 'change', target: productSelect });
  assert.equal(store.getState().draft.productId, null);
  await form.submit();
  assert.equal(submissions.length, 2);
  assert.equal(submissions[1].productId, null);
  assert.equal(submissions[1].consentVersionId, 23);
  store.dispatch(requestActions.closed());

  server.conflict = 24;
  await form.submit();
  assert.equal(currentConsentId, 24);
  assert.equal(checkbox.checked, false);
  await form.submit();
  assert.equal(submissions.length, 3);
  assert.equal(submissions[2].name, 'Михаил');
});
