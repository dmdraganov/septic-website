import { getEnvConfig } from '@/shared/config/env-config';
import { createClient } from 'redis';

const envConfig = getEnvConfig();

const timeoutMs = 2_000;

const client = createClient({
  socket: {
    host: envConfig.REDIS_HOST,
    port: envConfig.REDIS_PORT,
    connectTimeout: timeoutMs,
    reconnectStrategy: false,
  },
  password: envConfig.REDIS_PASSWORD,
  disableOfflineQueue: true,
});

client.on('error', (error: Error) => {
  console.error('Redis client error:', error.message);
});

let connection: ReturnType<typeof client.connect> | undefined;

export function disconnectRedis() {
  if (client.isOpen) client.destroy();
}

export async function getRedis() {
  if (client.isReady) return client;

  if (!connection) {
    const timeout = setTimeout(() => client.destroy(), timeoutMs);
    connection = client.connect().finally(() => {
      clearTimeout(timeout);
      connection = undefined;
    });
  }

  return connection;
}

export async function runRedisCommand<T>(
  command: (redis: typeof client) => Promise<T>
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
