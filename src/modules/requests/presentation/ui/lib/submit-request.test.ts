import { expect, test } from 'vitest';
import { emptyDraft } from '../model/request';
import { ConsentVersionConflict, submitRequest } from './submit-request';

const input = {
  ...emptyDraft,
  name: 'Александр',
  phone: '+7 999 123 45 67',
  locality: 'Истра',
  topicId: 17,
  consent: true as const,
  consentVersionId: 23,
  submissionId: '746b39df-2405-4bd7-97a1-87f768f06d65',
};

test('submission posts validated form data and waits for a saved request ID', async () => {
  const controller = new AbortController();
  const receipt = await submitRequest(
    input,
    controller.signal,
    async (url, init) => {
      expect(url).toBe('/api/requests');
      expect(init?.method).toBe('POST');
      expect(init?.signal?.aborted).toBe(false);
      controller.abort();
      expect(init?.signal?.aborted).toBe(true);
      expect(JSON.parse(String(init?.body))).toStrictEqual(input);
      return Response.json({ id: 42 }, { status: 201 });
    }
  );
  expect(receipt).toStrictEqual({ id: 42, inAccount: false });
});

test.each([
  {
    name: 'validation failure',
    fetcher: async () =>
      Response.json({ error: 'Выбранная модель недоступна' }, { status: 400 }),
    message: 'Выбранная модель недоступна',
  },
  {
    name: 'missing request ID',
    fetcher: async () => Response.json({}),
    message: 'Не удалось подтвердить сохранение заявки.',
  },
  {
    name: 'invalid request ID',
    fetcher: async () => Response.json({ id: 0 }),
    message: 'Не удалось подтвердить сохранение заявки.',
  },
  {
    name: 'malformed confirmation',
    fetcher: async () => new Response('Invalid JSON'),
    message: 'Проверьте соединение',
  },
  {
    name: 'network failure',
    fetcher: async () => {
      throw new TypeError('Failed to fetch');
    },
    message: 'Проверьте соединение',
  },
  {
    name: 'server unavailable',
    fetcher: async () =>
      Response.json({ error: 'Сервер недоступен' }, { status: 503 }),
    message: 'Сервер недоступен',
  },
])(
  'submission reports $name without confirming a save',
  async ({ fetcher, message }) => {
    await expect(
      submitRequest(input, new AbortController().signal, fetcher)
    ).rejects.toThrow(message);
  }
);

test('a version conflict exposes the current ID to the form', async () => {
  await expect(
    submitRequest(input, new AbortController().signal, async () =>
      Response.json(
        { error: 'Согласие обновилось.', currentConsentVersionId: 24 },
        { status: 409 }
      )
    )
  ).rejects.toSatisfy(
    (error) =>
      error instanceof ConsentVersionConflict &&
      error.currentConsentVersionId === 24
  );
});
