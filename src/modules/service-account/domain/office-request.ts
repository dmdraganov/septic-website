export const closeReasons = {
  declined: 'Отказ клиента',
  duplicate: 'Дубль',
  unreachable: 'Нет связи',
  other: 'Другая причина',
} as const;

export const requestSources = ['site', 'phone', 'messenger'] as const;
