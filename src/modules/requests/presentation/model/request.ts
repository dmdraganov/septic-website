import type z from 'zod';
import { DEFAULT_REQUEST_TOPIC } from '../data/topics';
import type { requestDraftSchema } from './request-schema';

export type Draft = z.infer<typeof requestDraftSchema>;
export type DraftField = keyof Draft;
export type AssistantDraft = Pick<
  Draft,
  'topic' | 'town' | 'model' | 'comment'
>;
export interface AssistantHandoff {
  draft: AssistantDraft;
  source: 'summary' | 'transcript';
  transcript: string;
}
export type RequestStatus = 'idle' | 'submitting' | 'success';

export const emptyDraft: Draft = {
  name: '',
  phone: '',
  town: '',
  topic: DEFAULT_REQUEST_TOPIC,
  model: '',
  comment: '',
};
