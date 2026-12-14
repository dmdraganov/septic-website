import z from 'zod';

export const consentSchema = z.literal(true, {
  error: 'Дайте согласие на обработку персональных данных',
});
