import { requestTopicsTable } from '@/shared/infra/db/schema';
import { createInsertSchema, createSelectSchema } from 'drizzle-orm/zod';
import z from 'zod';

export const requestTopicSchema = createSelectSchema(requestTopicsTable);
export const createRequestTopicSchema = createInsertSchema(requestTopicsTable);

export type RequestTopic = z.infer<typeof requestTopicSchema>;
export type CreateRequestTopicDto = z.infer<typeof createRequestTopicSchema>;
