import { runRedisCommand } from '@/shared/infra/redis/redis';
import { createHash } from 'node:crypto';

function sessionKey(token: string) {
  const digest = createHash('sha256').update(token).digest('hex');
  // Older keys may contain the same counter values as the restored column.
  return `auth:session:v2:${digest}`;
}

class SessionRepository {
  async create(
    token: string,
    userId: number,
    expiresAt: Date,
    authVersion: number
  ) {
    const result = await runRedisCommand((redis) =>
      redis.set(sessionKey(token), JSON.stringify({ userId, authVersion }), {
        expiration: { type: 'PXAT', value: expiresAt.getTime() },
        condition: 'NX',
      })
    );
    return result === 'OK';
  }

  async findIdentity(token: string) {
    const value = await runRedisCommand((redis) =>
      redis.get(sessionKey(token))
    );
    if (value === null) return null;
    try {
      const identity = JSON.parse(value);
      if (
        !identity ||
        !Number.isInteger(identity.userId) ||
        identity.userId <= 0 ||
        identity.userId > 2_147_483_647 ||
        !Number.isInteger(identity.authVersion) ||
        identity.authVersion < 0
      )
        return null;
      return identity as { userId: number; authVersion: number };
    } catch {
      return null;
    }
  }

  async delete(token: string) {
    await runRedisCommand((redis) => redis.del(sessionKey(token)));
  }
}

export const sessionRepository = new SessionRepository();
