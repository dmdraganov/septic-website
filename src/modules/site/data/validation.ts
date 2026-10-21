export const topics = [
  'Подбор септика',
  'Покупка септика',
  'Монтаж',
  'Обслуживание',
  'Другой вопрос',
];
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
export function validateDraft(
  draft: Draft
): Partial<Record<keyof Draft, string>> {
  const errors: Partial<Record<keyof Draft, string>> = {};
  if (!draft.name.trim()) errors.name = 'Введите имя';
  const digits = draft.phone.replace(/\D/g, '');
  if (!draft.phone.trim()) errors.phone = 'Укажите телефон для связи';
  else if (
    !/^[+\d\s().-]+$/.test(draft.phone) ||
    digits.length < 10 ||
    digits.length > 15
  )
    errors.phone = 'Проверьте номер: от 10 до 15 цифр';
  if (!draft.town.trim()) errors.town = 'Укажите населённый пункт';
  if (!topics.includes(draft.topic)) errors.topic = 'Выберите тему обращения';
  return errors;
}
export const hasDraftChanges = (draft: Draft) =>
  Boolean(draft.name || draft.phone || draft.town || draft.comment);

export function validateReview(draft: {
  name: string;
  text: string;
  avatar: string;
}) {
  return {
    name: draft.name.trim() ? '' : 'Введите имя',
    avatar: draft.avatar ? '' : 'Добавьте фото автора отзыва',
    text: draft.text.trim() ? '' : 'Напишите текст отзыва',
  };
}

export function validateReviewPhoto(file: { type: string; size: number }) {
  if (!file.size) return 'Файл пустой. Выберите другую фотографию';
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.size > 2 * 1024 * 1024
  ) {
    return 'Выберите JPG, PNG или WebP размером до 2 МБ';
  }
  return '';
}
