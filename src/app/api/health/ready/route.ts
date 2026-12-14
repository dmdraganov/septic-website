import { db } from '@/shared/infra/db/db';
import { runRedisCommand } from '@/shared/infra/redis/redis';

export const dynamic = 'force-dynamic';

const probe = { text: 'SELECT 1', query_timeout: 2000 };

export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    await Promise.all([
      db.$client.query(probe),
      runRedisCommand((redis) => redis.ping()),
    ]);
    return new Response(null, { status: 200, headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
