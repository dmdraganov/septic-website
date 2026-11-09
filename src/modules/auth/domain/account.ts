import z from 'zod';
import { phoneSchema } from '@/shared/domain/phone';
import {
  credentialLimits,
  loginSchema,
  registrationSchema,
} from './credentials';

export const profileSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1, 'Укажите имя.')
    .max(credentialLimits.name, 'Введите не более 25 символов.'),
  surname: z.string().trim().max(50, 'Введите не более 50 символов.'),
  patronymic: z.string().trim().max(50, 'Введите не более 50 символов.'),
});

export const accountChangeSchema = z.discriminatedUnion('field', [
  z.strictObject({ field: z.literal('email'), value: loginSchema.shape.email }),
  z.strictObject({ field: z.literal('phone'), value: phoneSchema }),
  z.strictObject({
    field: z.literal('password'),
    value: registrationSchema.shape.password,
  }),
]);

export type AccountChangeField = z.infer<typeof accountChangeSchema>['field'];
export type AccountChange =
  | { field: 'email'; value: string }
  | { field: 'phone'; value: string }
  | { field: 'password'; passwordHash: string };

export type AccountChangeDraft = {
  kind: 'account_change';
  userId: number;
  authVersion: number;
  currentEmail: string;
  stage: 'current_email' | 'new_email';
  change: AccountChange;
};
