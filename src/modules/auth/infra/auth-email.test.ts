import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { SendMailOptions } from 'nodemailer';
import { sendAuthEmail } from './auth-email';

const address = 'customer@example.test';
const sendMail = vi.hoisted(() =>
  vi.fn<(mail: SendMailOptions) => Promise<{ accepted: string[] }>>()
);
const createTransport = vi.hoisted(() => vi.fn(() => ({ sendMail })));
vi.mock('nodemailer', () => ({
  default: { createTransport },
}));

beforeEach(() => {
  vi.stubEnv('SMTP_HOST', 'smtp.example.test');
  vi.stubEnv('SMTP_PORT', '587');
  vi.stubEnv('SMTP_FROM_EMAIL', 'test@example.test');
  vi.stubEnv('SMTP_USER', '');
  vi.stubEnv('SMTP_PASSWORD', '');
  vi.stubEnv('SMTP_ALLOW_INSECURE_LOOPBACK', undefined);
  createTransport.mockClear();
  sendMail.mockReset().mockResolvedValue({ accepted: [address] });
});

afterEach(() => vi.unstubAllEnvs());

test.each([
  ['registration', 'Подтвердите почту'],
  ['password_reset', 'Восстановление пароля'],
  ['account_change', 'Подтвердите изменение данных аккаунта'],
] as const)(
  'sends the %s code as HTML and plain text',
  async (purpose, title) => {
    await sendAuthEmail(address, '012345', purpose, purpose);
    expect(sendMail).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ to: { name: '', address } })
    );
    const [mail] = sendMail.mock.calls[0];
    expect(mail.subject).toBe(`${title} — Новый горизонт`);
    expect(mail.messageId).toBe(`<auth-${purpose}@example.test>`);
    expect(String(mail.text)).toMatch(/Ваш код: 012345/);
    expect(String(mail.html)).toMatch(/>012345<\/p>/);
    expect(String(mail.html)).toContain(`>${title}</h1>`);

    for (const part of [mail.text, mail.html]) {
      expect(String(part)).toMatch(/Код действует 10 минут/);
      expect(String(part)).toMatch(/Если вы не запрашивали код/);
    }
    expect(String(mail.html)).not.toMatch(/href=/);
  }
);

test('notifies an existing account without sending a code', async () => {
  await sendAuthEmail(address, null, 'registration', 'existing');
  expect(sendMail).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ to: { name: '', address } })
  );
  const [notice] = sendMail.mock.calls[0];
  expect(notice.subject).toBe('У вас уже есть аккаунт — Новый горизонт');
  for (const part of [notice.text, notice.html]) {
    expect(String(part)).toMatch(/восстановлением пароля/);
    expect(String(part)).not.toMatch(/Ваш код/);
  }
});

test.each([
  ['development', '127.0.0.1', 'true', '', false],
  ['production', '127.0.0.1', 'true', '', true],
  ['development', 'smtp.example.test', 'true', '', true],
  ['development', '127.0.0.1', undefined, '', true],
  ['development', '127.0.0.1', 'true', 'user', true],
] as const)(
  'requires STARTTLS in %s on %s with plaintext opt-in %s and user %s: %s',
  async (environment, host, optIn, user, requireTLS) => {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', environment);
    vi.stubEnv('SMTP_HOST', host);
    vi.stubEnv('SMTP_ALLOW_INSECURE_LOOPBACK', optIn);
    vi.stubEnv('SMTP_USER', user);
    vi.stubEnv('SMTP_PASSWORD', user ? 'password' : '');

    const { sendAuthEmail: sendEmail } = await import('./auth-email');
    await sendEmail(address, '012345', 'registration', 'local-smtp');

    expect(createTransport).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ requireTLS })
    );
  }
);
