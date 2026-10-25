import z from 'zod';

export const slugSchema = z
  .string()
  .min(1)
  .toLowerCase()
  .regex(/^[a-z0-9-]+$/, 'Некорректный формат slug');
