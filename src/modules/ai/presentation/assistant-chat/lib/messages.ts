import { type UIMessage } from 'ai';

export const PREPARING_REPLY = 'Готовлю ответ…';

export function messageText(message: UIMessage) {
  return message.parts
    .filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('\n');
}

export function handoffContext(messages: UIMessage[]) {
  const transcript = messages
    .map((message) => {
      const text = messageText(message);
      return text
        ? `${message.role === 'user' ? 'Клиент' : 'ИИ-консультант'}: ${text}`
        : '';
    })
    .filter(Boolean)
    .join('\n\n');

  return ['Обращение из ИИ-консультанта.', transcript]
    .filter(Boolean)
    .join('\n');
}

export function appendHandoffContext(comment: string, messages: UIMessage[]) {
  const context = handoffContext(messages);
  return comment.includes(context)
    ? comment
    : [comment, context].filter(Boolean).join('\n\n');
}
