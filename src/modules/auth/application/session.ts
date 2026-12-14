import { AuthError } from '../domain/auth-error';
import type { Session } from '../domain/session';
import { sessionRepository } from '../infra/repositories/session.repo';
import { generateSessionToken } from '../infra/session-token';

const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1_000;
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;

function isSessionToken(token: unknown): token is string {
  return typeof token === 'string' && tokenPattern.test(token);
}

async function withSessionStore<T>(operation: () => Promise<T>) {
  try {
    return await operation();
  } catch (cause) {
    throw new AuthError('session_store_unavailable', { cause });
  }
}

export async function createSession(
  userId: number,
  authVersion: number
): Promise<Session> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const token = generateSessionToken();
    const expiresAt = new Date(Date.now() + sessionLifetimeMs);
    const stored = await withSessionStore(() =>
      sessionRepository.create(token, userId, expiresAt, authVersion)
    );
    if (stored) return { token, expiresAt };
  }

  throw new AuthError('session_store_unavailable', {
    cause: new Error('Failed to allocate a unique session key.'),
  });
}

export async function findSessionIdentity(token: string | null | undefined) {
  if (!isSessionToken(token)) return null;

  return withSessionStore(() => sessionRepository.findIdentity(token));
}

export async function deleteSession(token: string | null | undefined) {
  if (!isSessionToken(token)) return;

  await withSessionStore(() => sessionRepository.delete(token));
}
