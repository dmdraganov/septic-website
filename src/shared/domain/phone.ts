import z from 'zod';

const phoneError = 'Проверьте номер: от 10 до 15 цифр';

const phoneMaxLength = 30;
const phonePattern = String.raw`(?=(?:\D*\d){10,15}\D*$)[+\d\s\(\).\-]+`;

export const phoneSchema = z
  .string()
  .trim()
  .min(1, 'Укажите телефон для связи')
  .max(
    phoneMaxLength,
    `Телефон должен содержать не более ${phoneMaxLength} символов`
  )
  .regex(new RegExp(`^(?:${phonePattern})$`), phoneError);

export function normalizePhone(value: string) {
  if (!phoneSchema.safeParse(value).success) return null;
  const digits = value.replace(/\D/g, '');
  if (digits.length === 11 && /^[78]/.test(digits))
    return '+7' + digits.slice(1);
  if (digits.length === 10) return '+7' + digits;
  return '+' + digits;
}
