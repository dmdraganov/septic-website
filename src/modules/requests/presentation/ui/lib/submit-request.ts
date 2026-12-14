import type { RequestSubmissionInput } from '../../contracts/request-submission';

export class ConsentVersionConflict extends Error {
  constructor(
    message: string,
    readonly currentConsentVersionId: number
  ) {
    super(message);
  }
}

export type RequestReceipt = { id: number; inAccount: boolean };

export async function submitRequest(
  input: RequestSubmissionInput,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch
): Promise<RequestReceipt> {
  let response: Response;
  let result: {
    id?: number;
    inAccount?: boolean;
    error?: string;
    currentConsentVersionId?: number;
  } | null;
  try {
    response = await fetcher('/api/requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    });
    result = await response.json();
  } catch {
    throw new Error(
      'Не удалось отправить заявку. Проверьте соединение и попробуйте ещё раз.'
    );
  }
  if (!response.ok) {
    const currentId = result?.currentConsentVersionId;
    if (
      response.status === 409 &&
      typeof result?.error === 'string' &&
      typeof currentId === 'number' &&
      Number.isSafeInteger(currentId) &&
      currentId > 0
    ) {
      throw new ConsentVersionConflict(result.error, currentId);
    }
    throw new Error(
      typeof result?.error === 'string'
        ? result.error
        : 'Не удалось отправить заявку. Попробуйте ещё раз.'
    );
  }
  if (
    typeof result?.id !== 'number' ||
    !Number.isSafeInteger(result.id) ||
    result.id <= 0
  ) {
    throw new Error('Не удалось подтвердить сохранение заявки.');
  }
  return { id: result.id, inAccount: result.inAccount === true };
}
