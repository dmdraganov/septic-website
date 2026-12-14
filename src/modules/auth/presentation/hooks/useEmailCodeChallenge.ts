import { useState, useSyncExternalStore } from 'react';
import z from 'zod';
import {
  readSessionValue,
  writeSessionValue,
} from '@/shared/presentation/lib/session-storage';
import { emailCodeLifetimeMs } from '../../domain/email-challenge';

const challengeSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  sentAt: z.number(),
});

export type EmailCodeChallenge = z.infer<typeof challengeSchema>;

const subscribe = () => () => {};

function readChallenge(raw: string | null) {
  if (!raw) return null;
  try {
    const result = challengeSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function useEmailCodeChallenge(
  purpose: 'registration' | 'password_reset'
) {
  const key = `auth:email-code:${purpose}`;
  const saved = useSyncExternalStore(
    subscribe,
    () => {
      const raw = readSessionValue(key);
      const challenge = readChallenge(raw);
      return challenge && challenge.sentAt + emailCodeLifetimeMs > Date.now()
        ? raw
        : null;
    },
    () => null
  );
  const [current, setCurrent] = useState<EmailCodeChallenge | null>();
  const challenge = current === undefined ? readChallenge(saved) : current;

  function setChallenge(
    value: Pick<EmailCodeChallenge, 'id' | 'email'> | null
  ) {
    const next = value
      ? { id: value.id, email: value.email, sentAt: Date.now() }
      : null;
    writeSessionValue(key, next ? JSON.stringify(next) : null);
    setCurrent(next);
  }

  return [challenge, setChallenge] as const;
}
