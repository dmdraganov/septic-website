'use client';

import { createContext, useContext } from 'react';
import type { useRequestOptions } from '../hooks/useRequestOptions';

export const RequestOptionsContext = createContext<ReturnType<
  typeof useRequestOptions
> | null>(null);

export function usePublicRequestOptions() {
  const context = useContext(RequestOptionsContext);
  if (!context) throw new Error('RequestProvider is required');
  return context;
}
