import type { MetadataRoute } from 'next';
import { getSiteOrigin } from '@/shared/config/site-origin';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin();
  if (!origin) return { rules: { userAgent: '*', disallow: '/' } };

  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: new URL('/sitemap.xml', origin).href,
  };
}
