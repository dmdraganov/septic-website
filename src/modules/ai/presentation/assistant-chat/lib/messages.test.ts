import { expect, test } from 'vitest';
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
  expect(handoffContext(messages)).toBe(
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
  expect(messageText(message)).toBe('');
  expect(handoffContext([message])).toBe(handoffContext([]));
});

test('handoff preserves the existing comment and separates the transcript', () => {
  expect(appendHandoffContext('Нужен монтаж.', messages)).toBe(
    `Нужен монтаж.\n\n${handoffContext(messages)}`
  );
  expect(appendHandoffContext('', messages)).toBe(handoffContext(messages));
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

  expect(appendHandoffContext(comment, messages)).toBe(comment);
  expect(appendHandoffContext(comment, anotherChat)).toBe(comment);
  expect(appendHandoffContext('', messages)).toBe(handoffContext(messages));
});
