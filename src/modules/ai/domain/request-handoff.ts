import z from 'zod';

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
  topicId: z.number().int().positive(),
  locality: z.string().trim().max(50),
  productId: z.number().int().positive().nullable(),
  text: z.string().trim().min(1).max(255),
});

export type HandoffMessage = z.infer<typeof handoffMessageSchema>;
export type HandoffDraft = z.infer<typeof handoffDraftSchema>;
