import { consentSchema } from '@/modules/legal-documents/presentation/lib/consent-schema';
import z from 'zod';
import { credentialLimits } from '../../domain/credentials';
import { loginFormSchema } from './login-schema';
import { phoneInputSchema } from '@/shared/presentation/lib/phone-input';

export const registerFormSchema = loginFormSchema.extend({
  phone: phoneInputSchema,
  name: z
    .string()
    .trim()
    .min(1, 'Укажите имя.')
    .max(
      credentialLimits.name,
      `Введите не более ${credentialLimits.name} символов.`
    ),
  password: loginFormSchema.shape.password.pipe(
    z
      .string()
      .min(
        credentialLimits.passwordMin,
        `Введите не менее ${credentialLimits.passwordMin} символов.`
      )
  ),
  consent: z.boolean().pipe(consentSchema),
});
