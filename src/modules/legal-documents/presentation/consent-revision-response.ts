import type { ConsentRevisionChanged } from '../domain/consent-revision';

export function consentRevisionResponse(
  error: ConsentRevisionChanged,
  unavailableMessage: string
) {
  if (error.currentConsentVersionId === null) {
    return Response.json({ error: unavailableMessage }, { status: 503 });
  }
  return Response.json(
    {
      error: error.message,
      currentConsentVersionId: error.currentConsentVersionId,
    },
    { status: 409 }
  );
}
