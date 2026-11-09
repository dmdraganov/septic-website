import z from 'zod';
import { credentialLimits } from '../../domain/credentials';

export const loginFormSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Укажите электронную почту.')
    .max(
      credentialLimits.email,
      `Введите не более ${credentialLimits.email} символов.`
    )
    .pipe(z.email('Введите почту в формате name@example.ru.')),
  password: z
    .string()
    .min(1, 'Введите пароль.')
    .max(
      credentialLimits.passwordMax,
      `Введите не более ${credentialLimits.passwordMax} символов.`
    ),
});
