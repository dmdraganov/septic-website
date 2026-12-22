// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, assert, expect, test, vi } from 'vitest';
import { Provider } from 'react-redux';
import { requestActions } from '../lib/request-state';
import { createRequestStore } from '../lib/request-store';
import { ConsentVersionConflict } from '../lib/submit-request';
import { emptyDraft } from '../model/request';
import { RequestContactContext } from '../model/request-contact-context';
import { useRequestForm } from './useRequestForm';

afterEach(cleanup);

function TestForm({
  onConsentChanged = () => {},
}: {
  onConsentChanged?: (id: number) => void;
}) {
  const form = useRequestForm(23, onConsentChanged);
  return (
    <form
      aria-label="Заявка"
      onSubmit={(event) => {
        event.preventDefault();
        void form.submit(event.currentTarget);
      }}
    >
      <label>
        Имя <input {...form.getInputProps('name')} />
      </label>
      <label>
        Телефон <input type="tel" {...form.getInputProps('phone')} />
      </label>
      <label>
        Населённый пункт <input {...form.getInputProps('locality')} />
      </label>
      <label>
        Тема
        <select {...form.getInputProps('topicId')}>
          <option value="17">Покупка</option>
          <option value="19">Обслуживание</option>
        </select>
      </label>
      <label>
        Модель
        <select {...form.getInputProps('productId')}>
          <option value="">Не выбрана</option>
          <option value="31">ТАНОС 5</option>
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          name="consent"
          checked={form.consentProps.checked}
          onChange={form.consentProps.onChange}
        />
        Согласие
      </label>
    </form>
  );
}

function input(name: string) {
  const element = screen.getByRole('textbox', { name });
  assert.ok(element instanceof HTMLInputElement);
  return element;
}

function change(element: HTMLElement, value: string) {
  fireEvent.change(element, { target: { value } });
}

function submit() {
  fireEvent.submit(screen.getByRole('form', { name: 'Заявка' }));
}

test('profile contacts prefill the request until the user edits a field', () => {
  const store = createRequestStore(17);
  const contact = { name: 'Анна', phone: '+7 (999) 123-45-67' };
  render(
    <Provider store={store}>
      <RequestContactContext.Provider value={contact}>
        <TestForm />
      </RequestContactContext.Provider>
    </Provider>
  );
  const name = input('Имя');
  const phone = input('Телефон');

  expect([name.value, phone.value]).toStrictEqual([
    contact.name,
    contact.phone,
  ]);
  expect(store.getState().hasChanges).toBe(false);
  change(name, 'Михаил');
  change(phone, '');
  expect([name.value, phone.value]).toStrictEqual(['Михаил', '']);
  act(() => {
    store.dispatch(requestActions.completed());
  });
  expect([name.value, phone.value]).toStrictEqual([
    contact.name,
    contact.phone,
  ]);
});

test('submission reads the latest draft values and requires renewed consent after a version conflict', async () => {
  const send = vi
    .fn<NonNullable<Parameters<typeof createRequestStore>[1]>>()
    .mockRejectedValue(new Error('Повторите отправку.'));
  const onConsentChanged = vi.fn();
  const draft = {
    ...emptyDraft,
    name: 'Александр',
    phone: '+7 (999) 123-45-67',
    locality: 'Истра',
    topicId: 17,
  };
  const store = createRequestStore(draft.topicId, send);
  store.dispatch(requestActions.draftChanged(draft));

  render(
    <Provider store={store}>
      <TestForm onConsentChanged={onConsentChanged} />
    </Provider>
  );
  const phone = input('Телефон');
  const product = screen.getByRole('combobox', { name: 'Модель' });
  const consent = screen.getByRole('checkbox', { name: 'Согласие' });

  change(input('Имя'), 'Михаил');
  change(screen.getByRole('combobox', { name: 'Тема' }), '19');
  change(product, '31');
  fireEvent.click(consent);

  change(phone, '+7 (999) 123-45-6');
  await act(async () => submit());
  expect(send).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(phone);

  change(phone, draft.phone);
  await act(async () => submit());
  expect(send).toHaveBeenNthCalledWith(
    1,
    expect.objectContaining({ name: 'Михаил', topicId: 19, productId: 31 }),
    expect.any(AbortSignal)
  );

  change(product, '');
  await act(async () => submit());
  expect(send).toHaveBeenNthCalledWith(
    2,
    expect.objectContaining({ productId: null, consentVersionId: 23 }),
    expect.any(AbortSignal)
  );

  send.mockRejectedValueOnce(
    new ConsentVersionConflict('Согласие обновилось', 24)
  );
  await act(async () => submit());
  expect(onConsentChanged).toHaveBeenCalledExactlyOnceWith(24);
  expect(consent).toHaveProperty('checked', false);
  await act(async () => submit());
  expect(send).toHaveBeenCalledTimes(3);
});

test('silent autofill updates the draft while a newer store edit takes precedence over the DOM', async () => {
  const send = vi
    .fn<NonNullable<Parameters<typeof createRequestStore>[1]>>()
    .mockRejectedValue(new Error('Повторите отправку.'));
  const store = createRequestStore(17, send);
  render(
    <Provider store={store}>
      <TestForm />
    </Provider>
  );
  const name = input('Имя');
  const phone = input('Телефон');
  const locality = input('Населённый пункт');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Согласие' }));

  await act(async () => {
    // Autofill changes the DOM without notifying React.
    name.value = 'Анна';
    phone.value = '8 999 123 45 67';
    locality.value = 'Истра';
    store.dispatch(requestActions.draftChanged({ name: 'Михаил' }));
    submit();
  });

  expect(send).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      name: 'Михаил',
      phone: '+7 (999) 123-45-67',
      locality: 'Истра',
    }),
    expect.any(AbortSignal)
  );
  expect(locality.value).toBe('Истра');
});
