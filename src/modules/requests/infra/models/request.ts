import { requestsTable } from '@/shared/infra/db/schema';
import { createInsertSchema } from 'drizzle-orm/zod';
import z from 'zod';
import { requestStatusSchema } from '../../domain/request-status';

const requestSchemaRefine = {
  status: requestStatusSchema,
};

export const createRequestSchema = createInsertSchema(
  requestsTable,
  requestSchemaRefine
).omit({
  status: true,
  submissionHash: true,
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

export type CreateRequestDto = z.infer<typeof createRequestSchema>;
export type UpdateRequestDto = z.infer<typeof updateRequestSchema>;
