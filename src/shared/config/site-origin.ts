import { getSiteConfig } from './env-config';

export function getSiteOrigin() {
  const { APP_BASE_URL, NODE_ENV } = getSiteConfig();
  if (APP_BASE_URL) return new URL(APP_BASE_URL).origin;
  if (NODE_ENV === 'development') return 'http://localhost:3000';
}
