import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ChangeEvent } from 'react';
import { Provider } from 'react-redux';
import { requestActions } from '../lib/request-state';
import { createRequestStore } from '../lib/request-store';
import { ConsentVersionConflict } from '../lib/submit-request';
import { emptyDraft, type DraftField } from '../model/request';
import type { RequestSubmissionInput } from '../../contracts/request-submission';
import { RequestContactContext } from '../model/request-contact-context';
import { formatPhoneInput } from '@/shared/presentation/lib/phone-input';
import { useRequestForm } from './useRequestForm';

function formElement(controls: Record<string, object>) {
  return {
    elements: { namedItem: (name: string) => controls[name] ?? null },
  } as unknown as HTMLFormElement;
}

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
    return [
      form.getInputProps('name').value,
      form.getInputProps('phone').value,
    ];
  }
  assert.deepEqual(fields(), ['Анна', '+7 (999) 123-45-67']);
  assert.equal(store.getState().hasChanges, false);
  store.dispatch(requestActions.draftChanged({ name: 'Михаил', phone: '' }));
  assert.deepEqual(fields(), ['Михаил', '']);
  store.dispatch(requestActions.completed());
  assert.deepEqual(fields(), ['Анна', '+7 (999) 123-45-67']);
});

test('submission reads the latest draft values and resets consent after a version conflict', async () => {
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
    throw new Error('Повторите отправку.');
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

  function change(field: DraftField, value: string) {
    form.getInputProps(field).onChange({
      currentTarget: { value },
    } as ChangeEvent<HTMLInputElement>);
  }

  change('name', 'Михаил');
  assert.equal(store.getState().draft.name, 'Михаил');

  change('topicId', '19');
  assert.equal(store.getState().draft.topicId, 19);

  change('productId', '31');
  assert.equal(store.getState().draft.productId, 31);
  assert.equal(store.getState().draft.topicId, 19);
  assert.equal(store.getState().draft.name, 'Михаил');

  const checkbox = { checked: true };
  let phoneFocused = false;
  const element = formElement({
    consent: checkbox,
    phone: {
      value: draft.phone,
      focus: () => {
        phoneFocused = true;
      },
    },
  });
  change('phone', '+7 (999) 123-45-6');
  await form.submit(element);
  assert.equal(submissions.length, 0);
  assert.equal(phoneFocused, true);

  change('phone', draft.phone);
  await form.submit(element);
  assert.equal(submissions.length, 1);
  assert.equal(submissions[0].name, 'Михаил');
  assert.equal(submissions[0].topicId, 19);
  assert.equal(submissions[0].productId, 31);
  change('productId', '');
  assert.equal(store.getState().draft.productId, null);
  await form.submit(element);
  assert.equal(submissions.length, 2);
  assert.equal(submissions[1].productId, null);
  assert.equal(submissions[1].consentVersionId, 23);
  server.conflict = 24;
  await form.submit(element);
  assert.equal(currentConsentId, 24);
  assert.equal(checkbox.checked, false);
  await form.submit(element);
  assert.equal(submissions.length, 3);
  assert.equal(submissions[2].name, 'Михаил');
});

test('silent autofill updates the draft while a newer store edit takes precedence over the DOM', async () => {
  let form!: ReturnType<typeof useRequestForm>;
  const submissions: RequestSubmissionInput[] = [];
  const store = createRequestStore(17, async (input) => {
    submissions.push(input);
    throw new Error('Повторите отправку.');
  });
  function Probe() {
    form = useRequestForm(23, () => {});
    return null;
  }
  renderToStaticMarkup(
    <Provider store={store}>
      <Probe />
    </Provider>
  );

  store.dispatch(requestActions.draftChanged({ name: 'Михаил' }));
  await form.submit(
    formElement({
      consent: { checked: true },
      name: { value: 'Анна' },
      phone: { value: '8 999 123 45 67' },
      locality: { value: 'Истра' },
    })
  );

  assert.equal(submissions.length, 1);
  assert.equal(submissions[0].name, 'Михаил');
  assert.equal(submissions[0].phone, '+7 (999) 123-45-67');
  assert.equal(store.getState().draft.locality, 'Истра');
});
