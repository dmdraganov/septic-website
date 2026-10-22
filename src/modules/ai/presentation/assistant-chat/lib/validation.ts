import z from 'zod';

export const chatInputSchema = z.string().trim().min(1);

export const chatFormSchema = z.object({ input: chatInputSchema });
