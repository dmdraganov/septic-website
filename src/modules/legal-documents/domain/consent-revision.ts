export class ConsentRevisionChanged extends Error {
  constructor(readonly currentConsentVersionId: number | null) {
    super(
      'Согласие обновилось. Ознакомьтесь с новой редакцией и подтвердите его заново.'
    );
  }
}

export class ReviewPublicationRevisionChanged extends Error {
  constructor(readonly currentVersionId: number | null) {
    super('Согласие на публикацию отзыва обновилось.');
  }
}

export function assertConsentRevision<Document extends { id: number }>(
  current: Document | null | undefined,
  id: number | null | undefined
): Document {
  if (!current || current.id !== id)
    throw new ConsentRevisionChanged(current?.id ?? null);
  return current;
}
