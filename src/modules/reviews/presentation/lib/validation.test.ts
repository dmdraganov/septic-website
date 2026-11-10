import assert from 'node:assert/strict';
import { test } from 'node:test';
import z from 'zod';
import { createFormControl } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  createReviewFormSchema,
  reviewPhotoSchema,
} from '../model/review-schema';

const reviewFormSchema = createReviewFormSchema(false);

function photo(type = 'image/png', size = 16) {
  return new File([new Uint8Array(size)], 'author-photo', { type });
}

test('a valid review keeps its photo and normalizes text without modifying the draft', () => {
  const draft = {
    name: '  Александр  ',
    text: '  Спасибо за установку!  ',
    avatar: photo(),
    model: '',
    consent: true,
  };
  const original = { ...draft };
  const parsed = reviewFormSchema.parse(draft);

  assert.equal(parsed.name, 'Александр');
  assert.equal(parsed.text, 'Спасибо за установку!');
  assert.strictEqual(parsed.avatar, draft.avatar);
  assert.deepEqual(draft, original);
});

test('a review requires a nonblank name, photo, nonblank text and consent', () => {
  const result = reviewFormSchema.safeParse({
    name: ' \t ',
    avatar: null,
    text: '\n ',
    model: '',
    consent: false,
  });
  if (result.success) assert.fail('Expected required-field errors');
  assert.deepEqual(z.flattenError(result.error).fieldErrors, {
    name: ['Введите имя'],
    avatar: ['Добавьте фото автора отзыва'],
    text: ['Напишите текст отзыва'],
    consent: ['Дайте согласие на обработку персональных данных'],
  });
});

test('a profile avatar allows the form to submit without a separate file', () => {
  const result = createReviewFormSchema(true).safeParse({
    name: 'Александр',
    avatar: null,
    text: 'Спасибо!',
    model: '',
    consent: true,
  });
  assert.equal(result.success, true);
});

test('review photos accept JPG, PNG and WebP up to and including 2 MB', () => {
  for (const type of ['image/jpeg', 'image/png', 'image/webp']) {
    for (const size of [1, 2 * 1024 * 1024]) {
      assert.equal(
        reviewPhotoSchema.safeParse(photo(type, size)).success,
        true,
        `${type}, ${size}`
      );
    }
  }
});

test('an empty photo reports the empty-file error even if its type is unsupported', () => {
  for (const type of ['image/jpeg', '', 'text/plain']) {
    const result = reviewPhotoSchema.safeParse(photo(type, 0));
    if (result.success) assert.fail('Expected an empty-file error');
    assert.equal(
      result.error.issues[0].message,
      'Файл пустой. Выберите другую фотографию'
    );
  }
});

test('review photos reject unsupported types and files larger than 2 MB', () => {
  for (const file of [
    photo('image/gif'),
    photo('image/svg+xml'),
    photo(''),
    photo('image/jpeg', 2 * 1024 * 1024 + 1),
  ]) {
    const result = reviewPhotoSchema.safeParse(file);
    if (result.success) assert.fail('Expected a photo validation error');
    assert.equal(
      result.error.issues[0].message,
      'Выберите JPG, PNG или WebP размером до 2 МБ'
    );
  }
});

test('react-hook-form rejects invalid photos on submit and accepts a corrected file', async () => {
  const form = createFormControl({
    resolver: zodResolver(reviewFormSchema),
    defaultValues: {
      name: 'Александр',
      avatar: photo('image/gif'),
      text: 'Спасибо!',
      model: '',
      consent: true,
    },
  });
  await form.handleSubmit(
    () => assert.fail('An invalid photo must block submission'),
    (errors) =>
      assert.equal(
        errors.avatar?.message,
        'Выберите JPG, PNG или WebP размером до 2 МБ'
      )
  )();

  const validPhoto = photo();
  form.setValue('avatar', validPhoto);
  let submitted = false;
  await form.handleSubmit((data) => {
    submitted = true;
    assert.strictEqual(data.avatar, validPhoto);
  })();
  assert.equal(submitted, true);
});
