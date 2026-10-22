import { type UIMessage } from 'ai';
import {
  handoffDraftSchema,
  handoffInputSchema,
} from '@/modules/ai/domain/request-handoff';
import { type AssistantHandoff } from '@/modules/requests/presentation/model/request';
import { handoffContext, messageText } from './messages';

export async function requestAssistantHandoff(
  messages: UIMessage[],
  topic: string,
  fetcher: typeof fetch = fetch
): Promise<AssistantHandoff> {
  const transcript = handoffContext(messages);
  try {
    const input = handoffInputSchema.parse({
      messages: messages
        .filter(({ role }) => role === 'user' || role === 'assistant')
        .map((message) => ({
          role: message.role,
          content: messageText(message),
        }))
        .filter(({ content }) => content.trim()),
    });
    const response = await fetcher('/api/chat/handoff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!response.ok) throw new Error('Handoff unavailable');
    const draft = handoffDraftSchema.parse(await response.json());
    return {
      draft: {
        topic: draft.topic,
        town: draft.town,
        model: draft.model,
        comment: draft.summary,
      },
      source: 'summary',
      transcript,
    };
  } catch {
    return {
      draft: { topic, town: '', model: '', comment: transcript },
      source: 'transcript',
      transcript,
    };
  }
}
