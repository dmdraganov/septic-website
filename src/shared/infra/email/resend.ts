import { getMailConfig } from '@/shared/config/env-config';

export function postResendEmail(input: {
  to: string;
  subject: string;
  text: string;
  key: string;
  tags?: { name: string; value: string }[];
}) {
  const { RESEND_API_KEY, RESEND_FROM_EMAIL } = getMailConfig();
  if (!RESEND_API_KEY || !RESEND_FROM_EMAIL)
    throw new Error('Email provider unavailable');
  return fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': input.key,
    },
    body: JSON.stringify({
      from: RESEND_FROM_EMAIL,
      to: [input.to],
      subject: input.subject,
      text: input.text,
      tags: input.tags,
    }),
    signal: AbortSignal.timeout(10_000),
  });
}
