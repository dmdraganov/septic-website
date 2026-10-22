export interface Draft {
  name: string;
  phone: string;
  town: string;
  topic: string;
  model: string;
  comment: string;
}

export const emptyDraft: Draft = {
  name: '',
  phone: '',
  town: '',
  topic: 'Подбор септика',
  model: '',
  comment: '',
};
