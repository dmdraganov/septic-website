import z from 'zod';

const phoneError = 'Проверьте номер: от 10 до 15 цифр';

const phoneMaxLength = 30;
const phonePattern = String.raw`(?=(?:\D*\d){10,15}\D*$)[+\d\s\(\).\-]+`;
export const internationalPhonePrefix = /^[^+0-9]*[+]/;

export const phoneSchema = z
  .string()
  .trim()
  .min(1, 'Укажите телефон для связи')
  .max(
    phoneMaxLength,
    `Телефон должен содержать не более ${phoneMaxLength} символов`
  )
  .regex(new RegExp(`^(?:${phonePattern})$`), phoneError);

export const russianPhoneSchema = z
  .string()
  .trim()
  .min(1, 'Укажите телефон для связи')
  .max(phoneMaxLength)
  .refine(
    (value) => /^(?:\+?7|8)?\d{10}$/.test(value.replace(/[\s().-]/g, '')),
    'Введите российский номер в формате +7 и 10 цифр'
  );

export function normalizePhone(value: string) {
  if (!phoneSchema.safeParse(value).success) return null;
  const digits = value.replace(/\D/g, '');
  if (internationalPhonePrefix.test(value)) return '+' + digits;
  if (digits.length === 11 && /^[78]/.test(digits))
    return '+7' + digits.slice(1);
  if (digits.length === 10) return '+7' + digits;
  return '+' + digits;
}
