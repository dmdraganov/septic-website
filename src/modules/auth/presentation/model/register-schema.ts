import { consentSchema } from '@/modules/legal-documents/presentation/lib/consent-schema';
import z from 'zod';
import { credentialLimits, registrationSchema } from '../../domain/credentials';
import { loginFormSchema } from './login-schema';
import { phoneInputSchema } from '@/shared/presentation/lib/phone-input';

export const registerFormSchema = loginFormSchema.extend({
  phone: phoneInputSchema,
  name: registrationSchema.shape.name,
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
