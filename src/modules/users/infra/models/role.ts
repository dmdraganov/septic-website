import { rolesTable } from '@/shared/infra/db/schema';
import { createInsertSchema, createSelectSchema } from 'drizzle-orm/zod';
import z from 'zod';

export const roleSchema = createSelectSchema(rolesTable);
export const createRoleSchema = createInsertSchema(rolesTable, {
  name: (schema) => schema.trim().min(1),
}).strict();

export type Role = z.infer<typeof roleSchema>;
export type CreateRoleDto = z.infer<typeof createRoleSchema>;
