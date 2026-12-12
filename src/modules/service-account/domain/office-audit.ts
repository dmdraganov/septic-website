export const auditEntities = {
  request: 'Заявка',
  account: 'Аккаунт',
  product: 'Модель',
  document: 'Редакция документа',
  review: 'Отзыв',
  invitation: 'Приглашение',
} as const;

type AuditEntity = keyof typeof auditEntities;

export const auditOperations: Record<
  string,
  { entity: AuditEntity; label: string }
> = {
  manualRequest: { entity: 'request', label: 'Создана заявка' },
  assign: { entity: 'request', label: 'Назначен ответственный' },
  finish: { entity: 'request', label: 'Завершена заявка' },
  close: { entity: 'request', label: 'Заявка закрыта без результата' },
  correct: { entity: 'request', label: 'Исправлен итог' },
  linkAccount: { entity: 'request', label: 'Заявка привязана к аккаунту' },
  unlink: { entity: 'request', label: 'Аккаунт отвязан' },
  relinkAccount: { entity: 'request', label: 'Изменён кабинет заявки' },
  role: { entity: 'account', label: 'Изменена роль' },
  publishProduct: { entity: 'product', label: 'Опубликована модель' },
  archiveProduct: { entity: 'product', label: 'Изменён статус модели' },
  productDraft: { entity: 'product', label: 'Изменён черновик модели' },
  deleteProductDraft: { entity: 'product', label: 'Удалён черновик модели' },
  productGallery: { entity: 'product', label: 'Изменена галерея' },
  productRecommendation: {
    entity: 'product',
    label: 'Изменена рекомендация на главной',
  },
  documentDraft: { entity: 'document', label: 'Изменён черновик документа' },
  deleteDocumentDraft: {
    entity: 'document',
    label: 'Удалён черновик документа',
  },
  changeObject: { entity: 'request', label: 'Уточнён объект заявки' },
  reopen: { entity: 'request', label: 'Заявка возвращена в работу' },
  publishDocument: { entity: 'document', label: 'Опубликован документ' },
  restoreDocument: { entity: 'document', label: 'Восстановлена редакция' },
  grantReviewConsent: { entity: 'review', label: 'Получено согласие автора' },
  revokeReviewConsent: { entity: 'review', label: 'Автор отозвал согласие' },
  holdReviewPublication: {
    entity: 'review',
    label: 'Публикация заблокирована по условию автора',
  },
  recordReviewPublicationConditions: {
    entity: 'review',
    label: 'Условия публикации отзыва',
  },
  issueReviewInvite: { entity: 'request', label: 'Выдано приглашение' },
  revokeReviewInvite: { entity: 'invitation', label: 'Приглашение отозвано' },
  publish: { entity: 'review', label: 'Отзыв опубликован' },
  unpublish: { entity: 'review', label: 'Отзыв скрыт' },
  accept: { entity: 'review', label: 'Отзыв одобрен' },
  reject: { entity: 'review', label: 'Отзыв отклонён' },
  estimate: { entity: 'request', label: 'Обновлена смета' },
  consentLink: { entity: 'review', label: 'Выдана ссылка автору отзыва' },
};
