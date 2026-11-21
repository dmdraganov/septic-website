import type { Metadata } from 'next';
import { getSiteOrigin } from './site-origin';

export function publicPageMetadata(
  path: string,
  metadata: Metadata = {}
): Metadata {
  const origin = getSiteOrigin();
  return origin
    ? { ...metadata, alternates: { canonical: new URL(path, origin) } }
    : metadata;
}
