'use client';

import { RequestContext } from '../model/request-context';
import { useContext } from 'react';

export function useRequest() {
  const value = useContext(RequestContext);
  if (!value) throw new Error('RequestProvider is required');
  return value;
}
