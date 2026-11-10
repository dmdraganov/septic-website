import z from 'zod';

export const REQUEST_STATUSES = {
  new: 'new',
  inProgress: 'in_progress',
  scheduled: 'scheduled',
  completed: 'completed',
  cancelled: 'cancelled',
} as const;

export const requestStatusSchema = z.enum([
  REQUEST_STATUSES.new,
  REQUEST_STATUSES.inProgress,
  REQUEST_STATUSES.scheduled,
  REQUEST_STATUSES.completed,
  REQUEST_STATUSES.cancelled,
]);

export type RequestStatus = z.infer<typeof requestStatusSchema>;
