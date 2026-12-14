import { requireRole } from '../application/require-role';
import { getSessionToken } from './http-session';

export async function requireOfficeAdmin() {
  return requireRole(await getSessionToken(), ['admin']);
}
