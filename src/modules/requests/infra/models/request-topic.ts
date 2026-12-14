import type { requestTopicsTable } from '@/shared/infra/db/schema';

export type RequestTopic = typeof requestTopicsTable.$inferSelect;
export type CreateRequestTopicDto = typeof requestTopicsTable.$inferInsert;
