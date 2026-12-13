import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareMarkdown, readingChange } from './compare-markdown';

test('reading mode separates the changed words from long common context without losing source text', () => {
  const prefix = 'Данные обрабатываются '.repeat(400);
  const suffix = ' со дня получения заявления.'.repeat(400);
  const [change] = compareMarkdown(
    prefix + 'год' + suffix,
    prefix + 'месяц' + suffix
  );
  assert.deepEqual(readingChange(change.removed, change.added), {
    prefix,
    suffix,
    removed: 'год',
    added: 'месяц',
  });
  assert.equal(change.removed, prefix + 'год' + suffix);
  assert.equal(change.added, prefix + 'месяц' + suffix);
});

test('changed link targets and markdown formatting remain available for inspection', () => {
  const link = '[Текст согласия](/consent?version=1)';
  const replacement = '[Текст согласия](/consent?version=2)';
  const [change] = compareMarkdown(link, replacement);
  const reading = readingChange(change.removed, change.added);
  assert.equal(reading.removed, link);
  assert.equal(reading.added, replacement);
  assert.equal(readingChange('## Срок', '## Период').added, '## Период');
  assert.equal(readingChange(null, '**Важно**').removed, null);
  assert.equal(readingChange('**Важно**', 'Важно').removed, '**Важно**');
  assert.equal(readingChange('', ' ').removed, '');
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

  assert.deepEqual(compareMarkdown(before.join('\n'), after.join('\r\n')), [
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
  assert.deepEqual(
    compareMarkdown('Вступление\r\nВывод', 'Вступление\nВывод'),
    []
  );
  const [change] = compareMarkdown(
    'Вступление\nВывод',
    'Вступление\nДобавлено\nВывод'
  );
  assert.equal(change.removed, null);
  assert.equal(change.added, 'Добавлено');
  assert.equal(change.afterLine, 2);
});
