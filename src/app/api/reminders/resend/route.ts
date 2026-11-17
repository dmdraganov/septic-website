import { createHmac, timingSafeEqual } from 'node:crypto';
import z from 'zod';
import { getMailConfig } from '@/shared/config/env-config';
import { recordReminderReceipt } from '@/modules/service-account/application/deliver-reminders';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { readRequestBody } from '@/shared/presentation/http/read-request-body';

const eventSchema = z.object({
  type: z.string(),
  created_at: z.iso.datetime({ offset: true }),
  data: z.object({
    tags: z
      .object({
        reminder_id: z
          .string()
          .regex(/^\d{1,10}$/)
          .optional(),
      })
      .optional(),
  }),
});

function verified(headers: Headers, payload: Buffer, secret: string) {
  const id = headers.get('svix-id');
  const time = headers.get('svix-timestamp');
  const signatures = headers.get('svix-signature');
  if (
    !id ||
    !time ||
    !signatures ||
    !/^\d{1,12}$/.test(time) ||
    Math.abs(Date.now() - Number(time) * 1000) > 300_000
  )
    return false;
  const expected = createHmac('sha256', Buffer.from(secret.slice(6), 'base64'))
    .update(id + '.' + time + '.')
    .update(payload)
    .digest();
  return signatures.split(/\s+/).some((part) => {
    if (!part.startsWith('v1,')) return false;
    const signature = Buffer.from(part.slice(3), 'base64');
    return (
      signature.length === expected.length &&
      timingSafeEqual(signature, expected)
    );
  });
}

export async function POST(request: Request) {
  try {
    const secret = getMailConfig().RESEND_WEBHOOK_SECRET;
    if (!secret) return new Response(null, { status: 404 });
    return await receiveReceipt(request, secret);
  } catch (error) {
    const requestId = logUnexpectedError('reminders.record_receipt', error);
    return new Response(null, {
      status: 503,
      headers: { 'X-Request-Id': requestId },
    });
  }
}

async function receiveReceipt(request: Request, secret: string) {
  const body = await readRequestBody(request, 64 * 1024);
  if (body.kind === 'too-large') return new Response(null, { status: 413 });
  if (body.kind === 'invalid') return new Response(null, { status: 400 });
  const payload = body.bytes;
  if (!verified(request.headers, payload, secret))
    return new Response(null, { status: 401 });
  let raw: unknown;
  try {
    raw = JSON.parse(payload.toString('utf8'));
  } catch {
    return new Response(null, { status: 400 });
  }
  const event = eventSchema.safeParse(raw);
  if (!event.success) return new Response(null, { status: 400 });
  const { type, created_at, data } = event.data;
  const id = Number(data.tags?.reminder_id);
  if (
    id > 0 &&
    id <= 2147483647 &&
    (type === 'email.delivered' ||
      type === 'email.failed' ||
      type === 'email.bounced' ||
      type === 'email.suppressed')
  ) {
    await recordReminderReceipt(id, type, new Date(created_at));
  }
  return new Response(null, { status: 200 });
}
