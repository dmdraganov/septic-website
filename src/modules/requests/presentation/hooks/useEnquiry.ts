'use client';

import { EnquiryContext } from '../model/enquiry-context';
import { useContext } from 'react';

export function useEnquiry() {
  const value = useContext(EnquiryContext);
  if (!value) throw new Error('EnquiryProvider is required');
  return value;
}
