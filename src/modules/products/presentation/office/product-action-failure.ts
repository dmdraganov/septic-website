import {
  officeActionFailure,
  officeDatabaseError,
} from '@/modules/office/presentation/office-action-failure';

export function productActionFailure(error: unknown) {
  const cause = officeDatabaseError(error);
  if (
    cause?.code === '23505' &&
    'constraint' in cause &&
    cause.constraint === 'products_slug_key'
  ) {
    const message = 'Этот адрес уже занят. Введите другой адрес модели.';
    return { error: message, fields: { slug: message } };
  }
  return officeActionFailure(error);
}
