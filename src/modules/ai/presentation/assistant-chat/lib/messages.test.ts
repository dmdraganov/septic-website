import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type UIMessage } from 'ai';
import { appendHandoffContext, handoffContext, messageText } from './messages';

const messages: UIMessage[] = [
  {
    id: 'question',
    role: 'user',
    parts: [{ type: 'text', text: 'Как выбрать септик?' }],
  },
  {
    id: 'reply',
    role: 'assistant',
    parts: [
      { type: 'step-start' },
      { type: 'text', text: 'Уточните количество жильцов.' },
      { type: 'reasoning', text: 'Служебные рассуждения' },
      { type: 'text', text: 'И особенности участка.' },
    ],
  },
];

test('transcript includes text and authors without internal message parts', () => {
  assert.equal(
    handoffContext(messages),
    'Обращение из ИИ-консультанта.\nКлиент: Как выбрать септик?\n\n' +
      'ИИ-консультант: Уточните количество жильцов.\nИ особенности участка.'
  );
});

test('messages without text do not create empty transcript entries', () => {
  const message: UIMessage = {
    id: 'internal',
    role: 'assistant',
    parts: [{ type: 'step-start' }],
  };
  assert.equal(messageText(message), '');
  assert.equal(handoffContext([message]), handoffContext([]));
});

test('handoff preserves the existing comment and separates the transcript', () => {
  assert.equal(
    appendHandoffContext('Нужен монтаж.', messages),
    `Нужен монтаж.\n\n${handoffContext(messages)}`
  );
  assert.equal(appendHandoffContext('', messages), handoffContext(messages));
});

test('handoff does not duplicate a transcript after another chat was added', () => {
  const firstHandoff = appendHandoffContext('Комментарий клиента.', messages);
  const anotherChat: UIMessage[] = [
    {
      id: 'maintenance',
      role: 'user',
      parts: [{ type: 'text', text: 'Как обслуживать септик?' }],
    },
  ];
  const comment = appendHandoffContext(firstHandoff, anotherChat);

  assert.equal(appendHandoffContext(comment, messages), comment);
  assert.equal(appendHandoffContext(comment, anotherChat), comment);
  assert.equal(appendHandoffContext('', messages), handoffContext(messages));
});
