import { expect, test } from 'vitest';
import { compareMarkdown, readingChange } from './compare-markdown';

test('reading mode separates the changed words from long common context without losing source text', () => {
  const prefix = 'Данные обрабатываются '.repeat(400);
  const suffix = ' со дня получения заявления.'.repeat(400);
  const [change] = compareMarkdown(
    prefix + 'год' + suffix,
    prefix + 'месяц' + suffix
  );
  expect(readingChange(change.removed, change.added)).toStrictEqual({
    prefix,
    suffix,
    removed: 'год',
    added: 'месяц',
  });
  expect(change.removed).toBe(prefix + 'год' + suffix);
  expect(change.added).toBe(prefix + 'месяц' + suffix);
});

test('changed link targets and markdown formatting remain available for inspection', () => {
  const link = '[Текст согласия](/consent?version=1)';
  const replacement = '[Текст согласия](/consent?version=2)';
  const [change] = compareMarkdown(link, replacement);
  const reading = readingChange(change.removed, change.added);
  expect(reading.removed).toBe(link);
  expect(reading.added).toBe(replacement);
  expect(readingChange('## Срок', '## Период').added).toBe('## Период');
  expect(readingChange(null, '**Важно**').removed).toBe(null);
  expect(readingChange('**Важно**', 'Важно').removed).toBe('**Важно**');
  expect(readingChange('', ' ').removed).toBe('');
});

test('compares separate changes without listing the lines between them', () => {
  const before = [
    'Старая строка',
    'Этот абзац остаётся прежним.',
    '',
    'Старый итог',
  ];
  const after = [
    'Новая строка',
    'Этот абзац остаётся прежним.',
    '',
    'Новый итог',
  ];

  expect(compareMarkdown(before.join('\n'), after.join('\r\n'))).toStrictEqual([
    {
      beforeLine: 1,
      afterLine: 1,
      removed: before[0],
      added: after[0],
      precise: true,
    },
    {
      beforeLine: 4,
      afterLine: 4,
      removed: before[3],
      added: after[3],
      precise: true,
    },
  ]);
});

test('recognizes an inserted line and equivalent line endings', () => {
  expect(
    compareMarkdown('Вступление\r\nВывод', 'Вступление\nВывод')
  ).toStrictEqual([]);
  const [change] = compareMarkdown(
    'Вступление\nВывод',
    'Вступление\nДобавлено\nВывод'
  );
  expect(change.removed).toBe(null);
  expect(change.added).toBe('Добавлено');
  expect(change.afterLine).toBe(2);
});
