import { createContext } from 'react';
import type { RequestDraft } from './request';

export type RequestContact = Pick<RequestDraft, 'name' | 'phone'>;

export const RequestContactContext = createContext<RequestContact | null>(null);
