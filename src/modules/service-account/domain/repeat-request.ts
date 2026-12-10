import z from 'zod';
import { phoneSchema } from '@/shared/domain/phone';
import { consentSchema } from '@/modules/legal-documents/domain/consent-schema';
import { serviceAddress, serviceId, serviceLocality } from './service-account';

export const repeatRequestSchema = z.object({
  equipmentId: serviceId,
  name: z.string().trim().min(1, 'Введите имя').max(100),
  phone: phoneSchema,
  locality: serviceLocality,
  address: serviceAddress,
  text: z
    .string()
    .trim()
    .min(1, 'Опишите проблему')
    .max(255, 'Описание — не более 255 символов'),
  consent: z.boolean().pipe(consentSchema),
});

export const repeatRequestDataSchema = repeatRequestSchema.extend({
  consentVersionId: serviceId,
});

export const repeatSubmissionSchema = repeatRequestDataSchema.extend({
  submissionId: z.uuid(),
});

export function repeatRequestData(
  input: z.infer<typeof repeatRequestDataSchema>
) {
  const {
    equipmentId,
    name,
    phone,
    locality,
    address,
    text,
    consentVersionId,
  } = input;
  return {
    equipmentId,
    name,
    phone,
    locality,
    address,
    text,
    consentVersionId,
  };
}
