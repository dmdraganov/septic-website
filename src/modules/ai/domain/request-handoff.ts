import z from 'zod';
import { topics } from '@/modules/requests/presentation/data/topics';

export const handoffMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(12000),
});

export const handoffInputSchema = z.object({
  messages: z
    .array(handoffMessageSchema)
    .min(1)
    .max(120)
    .refine((messages) => messages.some(({ role }) => role === 'user'))
    .refine(
      (messages) =>
        messages.reduce(
          (length, message) => length + message.content.length,
          0
        ) <= 60000
    ),
});

export const handoffDraftSchema = z.object({
  topic: z.enum(topics),
  town: z.string().trim().max(200),
  model: z.string().trim().max(200),
  summary: z.string().trim().min(1).max(1600),
});

export type HandoffMessage = z.infer<typeof handoffMessageSchema>;
export type HandoffDraft = z.infer<typeof handoffDraftSchema>;
