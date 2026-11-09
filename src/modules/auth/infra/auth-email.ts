import { envConfig } from '@/shared/config/env-config';
import { AuthError } from '../domain/auth-error';
import type { EmailChallengePurpose } from '../domain/email-challenge';

export async function sendAuthEmail(
  email: string,
  code: string,
  purpose: EmailChallengePurpose,
  id: string
) {
  const { RESEND_API_KEY, RESEND_FROM_EMAIL } = envConfig;
  if (!RESEND_API_KEY || !RESEND_FROM_EMAIL)
    throw new AuthError('email_unavailable');

  const subject =
    purpose === 'registration'
      ? 'Подтвердите почту — Септима'
      : purpose === 'password_reset'
        ? 'Восстановление пароля — Септима'
        : 'Подтвердите изменение данных аккаунта — Септима';
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': `auth/${id}`,
    },
    body: JSON.stringify({
      from: RESEND_FROM_EMAIL,
      to: [email],
      subject,
      text: `${subject}\n\nВаш код: ${code}\n\nКод действует 10 минут. Если вы не запрашивали код, проигнорируйте письмо.`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    console.error('Auth email delivery failed', { status: response.status });
    throw new AuthError('email_unavailable');
  }
  const result: unknown = await response.json();
  if (
    !result ||
    typeof result !== 'object' ||
    !('id' in result) ||
    typeof result.id !== 'string'
  ) {
    throw new AuthError('email_unavailable');
  }
}
