import z from 'zod';

export const REQUEST_STATUSES = {
  new: 'new',
  inProgress: 'in_progress',
  closed: 'closed',
} as const;

export const requestStatusSchema = z.enum([
  REQUEST_STATUSES.new,
  REQUEST_STATUSES.inProgress,
  REQUEST_STATUSES.closed,
]);

export type RequestStatus = z.infer<typeof requestStatusSchema>;
