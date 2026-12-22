import { renderEmail } from '@/shared/infra/email/render-email';
import { sendEmail } from '@/shared/infra/email/smtp';
import { AuthError } from '../domain/auth-error';
import {
  emailCodeLifetimeMs,
  type EmailChallengePurpose,
} from '../domain/email-challenge';

const copy = {
  registration: {
    title: 'Подтвердите почту',
    intro:
      'Введите этот код на сайте, чтобы подтвердить адрес электронной почты.',
  },
  password_reset: {
    title: 'Восстановление пароля',
    intro: 'Введите этот код на сайте, чтобы задать новый пароль.',
  },
  account_change: {
    title: 'Подтвердите изменение данных аккаунта',
    intro: 'Введите этот код на сайте, чтобы подтвердить изменения.',
  },
} satisfies Record<EmailChallengePurpose, { title: string; intro: string }>;

export async function sendAuthEmail(
  email: string,
  code: string | null,
  purpose: EmailChallengePurpose,
  id: string
) {
  const { title, intro } =
    code === null
      ? {
          title: 'У вас уже есть аккаунт',
          intro: 'Войдите на сайт или воспользуйтесь восстановлением пароля.',
        }
      : copy[purpose];
  const subject = `${title} — Новый горизонт`;
  const note =
    code === null
      ? 'Если вы не запрашивали регистрацию, проигнорируйте письмо.'
      : `Код действует ${emailCodeLifetimeMs / 60_000} минут. Если вы не запрашивали код, проигнорируйте письмо.`;
  const highlight =
    code === null ? undefined : { label: 'Ваш код', value: code };
  try {
    await sendEmail({
      to: email,
      subject,
      text: [
        subject,
        intro,
        highlight && `${highlight.label}: ${highlight.value}`,
        note,
      ]
        .filter(Boolean)
        .join('\n\n'),
      html: renderEmail({ title, intro, highlight, note }),
      messageKey: `auth-${id}`,
    });
  } catch (error) {
    throw new AuthError('email_unavailable', { cause: error });
  }
}
