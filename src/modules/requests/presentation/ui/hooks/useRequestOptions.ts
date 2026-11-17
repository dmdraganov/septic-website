'use client';

import { useCallback, useRef, useState } from 'react';
import type { CatalogOption } from '@/modules/products/presentation/ui/model/catalog-context';
import type { RequestTopic } from '../../../infra/models/request-topic';

type Options = { products: CatalogOption[]; topics: RequestTopic[] };

export function useRequestOptions() {
  const [options, setOptions] = useState<Options | null>(null);
  const [failed, setFailed] = useState(false);
  const pending = useRef<Promise<Options | null> | null>(null);

  const load = useCallback(() => {
    if (options) return Promise.resolve(options);
    if (pending.current) return pending.current;
    setFailed(false);
    pending.current = fetch('/api/requests/options', {
      signal: AbortSignal.timeout(10_000),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Request options unavailable');
        const data: Options = await response.json();
        if (
          !Array.isArray(data.topics) ||
          !data.topics.length ||
          !Array.isArray(data.products)
        )
          throw new Error('Invalid request options');
        setOptions(data);
        return data;
      })
      .catch(() => {
        setFailed(true);
        return null;
      })
      .finally(() => {
        pending.current = null;
      });
    return pending.current;
  }, [options]);

  return { options, failed, load };
}
