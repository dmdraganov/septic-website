import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareMarkdown } from './compare-markdown';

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
