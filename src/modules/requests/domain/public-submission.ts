export interface PublicSubmission {
  id: string;
  hash: string;
}

export class PublicSubmissionConflict extends Error {
  constructor() {
    super('Эта отправка уже использована. Обновите форму и попробуйте снова.');
  }
}
