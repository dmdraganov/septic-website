export const REQUEST_TOPICS = {
  selection: 'selection',
  purchase: 'purchase',
  installation: 'installation',
  maintenance: 'maintenance',
  other: 'other',
} as const;

export type RequestTopicCode =
  (typeof REQUEST_TOPICS)[keyof typeof REQUEST_TOPICS];
