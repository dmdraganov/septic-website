'use client';

import { createContext } from 'react';
import { type Draft } from './enquiry';

export interface EnquiryContextValue {
  draft: Draft;
  setDraft: (draft: Draft) => void;
  openEnquiry: (topic?: string, model?: string) => void;
  closeEnquiry: () => void;
  complete: () => void;
  setExtraDirty: (dirty: boolean) => void;
  resetVersion: number;
  status: 'idle' | 'submitting' | 'success';
  submitEnquiry: () => void;
}

export const EnquiryContext = createContext<EnquiryContextValue | null>(null);
