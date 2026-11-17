import { getRedisConfig } from '@/shared/config/env-config';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { createClient } from 'redis';

const timeoutMs = 2_000;
type RedisClient = ReturnType<typeof createClient>;
let client: RedisClient | undefined;
let connection: ReturnType<RedisClient['connect']> | undefined;

export function disconnectRedis() {
  if (client?.isOpen) client.destroy();
}

export async function getRedis() {
  if (!client) {
    const config = getRedisConfig();
    client = createClient({
      socket: {
        host: config.REDIS_HOST,
        port: config.REDIS_PORT,
        connectTimeout: timeoutMs,
        reconnectStrategy: false,
      },
      password: config.REDIS_PASSWORD,
      disableOfflineQueue: true,
    });
    client.on('error', (error: Error) =>
      logUnexpectedError('redis.client', error)
    );
  }
  const redis = client;
  if (redis.isReady) return redis;

  if (!connection) {
    const timeout = setTimeout(() => redis.destroy(), timeoutMs);
    connection = redis.connect().finally(() => {
      clearTimeout(timeout);
      connection = undefined;
    });
  }

  return connection;
}

export async function runRedisCommand<T>(
  command: (redis: RedisClient) => Promise<T>
) {
  const redis = await getRedis();
  // Bound the wait for a reply even after the command has been sent.
  const timeout = setTimeout(() => redis.destroy(), timeoutMs);
  try {
    return await command(redis);
  } finally {
    clearTimeout(timeout);
  }
}
