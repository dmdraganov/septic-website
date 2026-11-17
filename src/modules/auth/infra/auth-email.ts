import { getMailConfig } from '@/shared/config/env-config';
import { postResendEmail } from '@/shared/infra/email/resend';
import { AuthError } from '../domain/auth-error';
import type { EmailChallengePurpose } from '../domain/email-challenge';

export async function sendAuthEmail(
  email: string,
  code: string,
  purpose: EmailChallengePurpose,
  id: string
) {
  const subject =
    purpose === 'registration'
      ? 'Подтвердите почту — Септима'
      : purpose === 'password_reset'
        ? 'Восстановление пароля — Септима'
        : 'Подтвердите изменение данных аккаунта — Септима';
  try {
    const { RESEND_API_KEY, RESEND_FROM_EMAIL } = getMailConfig();
    if (!RESEND_API_KEY || !RESEND_FROM_EMAIL)
      throw new AuthError('email_unavailable');
    const response = await postResendEmail({
      to: email,
      subject,
      text: `${subject}\n\nВаш код: ${code}\n\nКод действует 10 минут. Если вы не запрашивали код, проигнорируйте письмо.`,
      key: `auth/${id}`,
    });
    if (!response.ok)
      throw new AuthError('email_unavailable', {
        cause: { code: `RESEND_HTTP_${response.status}` },
      });
    const result: unknown = await response.json();
    if (
      !result ||
      typeof result !== 'object' ||
      !('id' in result) ||
      typeof result.id !== 'string'
    )
      throw new AuthError('email_unavailable', {
        cause: { code: 'RESEND_INVALID_RESPONSE' },
      });
  } catch (error) {
    if (error instanceof AuthError) throw error;
    throw new AuthError('email_unavailable', { cause: error });
  }
}
