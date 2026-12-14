import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFormControl } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { chatFormSchema, chatInputSchema } from './validation';

test('chat input rejects empty or whitespace-only messages', () => {
  for (const input of ['', ' ', '\n\t']) {
    assert.equal(chatInputSchema.safeParse(input).success, false);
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
    assert.equal(data.input, 'Как выбрать септик?');
    form.reset();
  })();
  assert.equal(submitted, true);
  assert.equal(form.getValues('input'), '');
});

test('chat input trims surrounding whitespace and preserves multiline questions', () => {
  assert.equal(
    chatInputSchema.parse('  Как выбрать септик?\nКакие условия монтажа?  '),
    'Как выбрать септик?\nКакие условия монтажа?'
  );
});
