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
