import type z from 'zod';
import type { requestFormSchema } from './request-schema';

export type RequestFormInput = z.infer<typeof requestFormSchema>;
export type RequestDraft = Omit<RequestFormInput, 'consent'>;
export type DraftField = keyof RequestDraft;
export type AssistantDraft = Pick<
  RequestDraft,
  'topicId' | 'locality' | 'productId' | 'text'
>;
export interface AssistantHandoff {
  draft: AssistantDraft;
  source: 'summary' | 'transcript';
  transcript: string;
}
export type RequestStatus = 'idle' | 'submitting' | 'success';

export const emptyDraft: RequestDraft = {
  name: '',
  phone: '',
  locality: '',
  topicId: 0,
  productId: null,
  text: '',
};
