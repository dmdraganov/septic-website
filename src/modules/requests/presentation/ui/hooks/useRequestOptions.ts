'use client';

import { useCallback, useRef, useState } from 'react';
import type { CatalogOption } from '@/modules/products/presentation/ui/model/catalog-context';
import type { RequestTopic } from '../../../infra/models/request-topic';

type Options = { products: CatalogOption[]; topics: RequestTopic[] };
type OptionsState =
  | { status: 'loading' | 'retrying' | 'error'; options: null }
  | { status: 'ready'; options: Options };

export function useRequestOptions() {
  const [state, setState] = useState<OptionsState>({
    status: 'loading',
    options: null,
  });
  const { options } = state;
  const pending = useRef<Promise<Options | null> | null>(null);

  const load = useCallback(() => {
    if (options) return Promise.resolve(options);
    if (pending.current) return pending.current;
    setState((current) =>
      current.status === 'error' ? { ...current, status: 'retrying' } : current
    );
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
        setState({ status: 'ready', options: data });
        return data;
      })
      .catch(() => {
        setState({ status: 'error', options: null });
        return null;
      })
      .finally(() => {
        pending.current = null;
      });
    return pending.current;
  }, [options]);

  return { ...state, load };
}
