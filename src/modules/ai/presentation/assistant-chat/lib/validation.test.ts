import { assert, expect, test } from 'vitest';
import { createFormControl } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { chatFormSchema, chatInputSchema } from './validation';

test('chat input rejects empty or whitespace-only messages', () => {
  for (const input of ['', ' ', '\n\t']) {
    expect(chatInputSchema.safeParse(input).success).toBe(false);
  }
});

test('react-hook-form blocks blank messages and resets the composer after a valid submission', async () => {
  const form = createFormControl({
    resolver: zodResolver(chatFormSchema),
    defaultValues: { input: '' },
  });
  await form.handleSubmit(
    () => assert.fail('A blank message must not be sent'),
    (errors) => assert.ok(errors.input)
  )();

  form.setValue('input', '  Как выбрать септик?  ');
  let submitted = false;
  await form.handleSubmit((data) => {
    submitted = true;
    expect(data.input).toBe('Как выбрать септик?');
    form.reset();
  })();
  expect(submitted).toBe(true);
  expect(form.getValues('input')).toBe('');
});

test('chat input trims surrounding whitespace and preserves multiline questions', () => {
  expect(
    chatInputSchema.parse('  Как выбрать септик?\nКакие условия монтажа?  ')
  ).toBe('Как выбрать септик?\nКакие условия монтажа?');
});
