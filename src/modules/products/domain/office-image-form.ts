import z from 'zod';
import {
  imageMimeTypes,
  productImageMaxBytes,
} from '@/shared/domain/media/image';

const imageFile = z
  .file({ error: 'Выберите фотографию.' })
  .min(1, 'Файл пустой. Выберите другую фотографию.')
  .max(productImageMaxBytes, 'Выберите фотографию до 10 МиБ.')
  .refine(
    ({ type }) =>
      !type ||
      type === 'application/octet-stream' ||
      imageMimeTypes.some((mime) => mime === type),
    'Выберите JPEG, PNG или WebP.'
  );

export const officeImageFormSchema = z.object({
  file: z.preprocess(
    (value) =>
      value instanceof File && !value.name && value.size === 0
        ? undefined
        : value,
    imageFile
  ),
  alt: z
    .string()
    .trim()
    .max(250, 'Сократите описание до 250 символов.')
    .optional(),
});
