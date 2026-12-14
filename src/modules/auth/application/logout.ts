import { deleteSession } from './session';

export function logout(token: string | null | undefined) {
  return deleteSession(token);
}
