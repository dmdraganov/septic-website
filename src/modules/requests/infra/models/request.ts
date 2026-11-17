import { requestsTable } from '@/shared/infra/db/schema';
import { createInsertSchema, createSelectSchema } from 'drizzle-orm/zod';
import z from 'zod';
import { requestStatusSchema } from '../../domain/request-status';
import { requestTopicSchema } from './request-topic';

const requestSchemaRefine = {
  status: requestStatusSchema,
};

export const requestSchema = createSelectSchema(
  requestsTable,
  requestSchemaRefine
)
  .extend({
    topic: requestTopicSchema,
  })
  .omit({
    topicId: true,
  });

export const createRequestSchema = createInsertSchema(
  requestsTable,
  requestSchemaRefine
).omit({
  status: true,
  publicSubmissionId: true,
  publicSubmissionHash: true,
  updatedAt: true,
  createdAt: true,
});

export const updateRequestSchema = createRequestSchema
  .omit({
    userId: true,
    submissionId: true,
    equipmentId: true,
    scheduledAt: true,
    performedOn: true,
  })
  .partial()
  .strict();

export type Request = z.infer<typeof requestSchema>;
export type CreateRequestDto = z.infer<typeof createRequestSchema>;
export type UpdateRequestDto = z.infer<typeof updateRequestSchema>;
