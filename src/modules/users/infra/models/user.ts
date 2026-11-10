import type { DbQueryOptions } from '@/shared/infra/db/model/query-options';
import { usersTable } from '@/shared/infra/db/schema';
import { createInsertSchema, createSelectSchema } from 'drizzle-orm/zod';
import z from 'zod';
import { cyrillicNameSchema } from '@/shared/domain/person-name';
import { phoneSchema } from '@/shared/domain/phone';
import { roleSchema } from './role';

export const userColumns = {
  id: true,
  name: true,
  surname: true,
  patronymic: true,
  email: true,
  phone: true,
  avatarPath: true,
  emailVerifiedAt: true,
  authVersion: true,
  roleId: true,
  consentDocumentId: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const userSchema = createSelectSchema(usersTable)
  .pick(userColumns)
  .extend({ role: roleSchema });

export const createUserSchema = createInsertSchema(usersTable, {
  name: (schema) => schema.pipe(cyrillicNameSchema('имя').min(1)),
  surname: (schema) => schema.pipe(cyrillicNameSchema('фамилию').min(1)),
  patronymic: (schema) => schema.pipe(cyrillicNameSchema('отчество').min(1)),
  email: (schema) => schema.trim().pipe(z.email()),
  phone: () => phoneSchema,
  passwordHash: (schema) => schema.min(1),
  roleId: (schema) => schema.positive(),
})
  .omit({ createdAt: true, updatedAt: true, authVersion: true })
  .strict();

export const updateUserSchema = createUserSchema
  .omit({ consentDocumentId: true, emailVerifiedAt: true })
  .partial()
  .refine(
    (input) => Object.values(input).some((value) => value !== undefined),
    {
      message: 'At least one user field is required.',
    }
  );

export type User = z.infer<typeof userSchema>;
export type CreateUserDto = z.infer<typeof createUserSchema>;
export type UpdateUserDto = z.infer<typeof updateUserSchema>;

type UserQueryOptions = DbQueryOptions<
  { search?: string; roleId?: number },
  'id' | 'name' | 'email' | 'createdAt'
>;

export type FindUserOptions = Omit<UserQueryOptions, 'pagination'> & {
  pagination?: UserQueryOptions['pagination'];
};
