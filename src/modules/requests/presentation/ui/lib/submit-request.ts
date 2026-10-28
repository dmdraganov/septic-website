import type { RequestFormInput } from '../model/request';

export async function submitRequest(
  input: RequestFormInput,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch
) {
  let response: Response;
  let result: { id?: number; error?: string } | null;
  try {
    response = await fetcher('/api/requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal,
    });
    result = await response.json();
  } catch {
    throw new Error(
      'Не удалось отправить заявку. Проверьте соединение и попробуйте ещё раз.'
    );
  }
  if (!response.ok) {
    throw new Error(
      typeof result?.error === 'string'
        ? result.error
        : 'Не удалось отправить заявку. Попробуйте ещё раз.'
    );
  }
  if (
    typeof result?.id !== 'number' ||
    !Number.isInteger(result.id) ||
    result.id <= 0
  ) {
    throw new Error('Не удалось подтвердить сохранение заявки.');
  }
}
