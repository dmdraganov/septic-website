import z from 'zod';

export function cyrillicNameSchema(field: string) {
  return z
    .string({ error: `Введите ${field}.` })
    .trim()
    .regex(
      /^(?:(?=\p{L})\p{Script=Cyrillic}(?:[ -](?=\p{L}))?)*$/u,
      `Введите ${field} кириллицей`
    );
}
