'use client';

import { useEffect } from 'react';

export function CatalogResultAnnouncement({ message }: { message: string }) {
  useEffect(() => {
    const region = document.getElementById('catalog-result-status');
    if (region && region.textContent !== message) region.textContent = message;
  }, [message]);
  return null;
}
