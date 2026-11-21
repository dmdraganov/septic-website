import assert from 'node:assert/strict';
import { test } from 'node:test';
import nodemailer, { type SendMailOptions } from 'nodemailer';
import { sendAuthEmail } from './auth-email';

test('sends all authentication emails as HTML and plain text', async (t) => {
  const smtp = {
    SMTP_HOST: 'smtp.example.test',
    SMTP_PORT: '587',
    SMTP_FROM_EMAIL: 'test@example.test',
    SMTP_USER: '',
    SMTP_PASSWORD: '',
  };
  for (const [key, value] of Object.entries(smtp)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }
  const sendMail = t.mock.fn(async ({ to }: SendMailOptions) => {
    assert.deepEqual(to, { name: '', address: 'customer@example.test' });
    return { accepted: ['customer@example.test'] };
  });
  t.mock.method(nodemailer, 'createTransport', () => ({ sendMail }));

  const cases = [
    ['registration', 'Подтвердите почту'],
    ['password_reset', 'Восстановление пароля'],
    ['account_change', 'Подтвердите изменение данных аккаунта'],
  ] as const;

  for (const [purpose, title] of cases) {
    await sendAuthEmail('customer@example.test', '012345', purpose, purpose);
    const [mail] = sendMail.mock.calls.at(-1)!.arguments;
    assert.equal(mail.subject, `${title} — Септима`);
    assert.equal(mail.messageId, `<auth-${purpose}@example.test>`);
    assert.match(String(mail.text), /Ваш код: 012345/);
    assert.match(String(mail.html), />012345<\/p>/);
    assert.ok(String(mail.html).includes(`>${title}</h1>`));

    for (const part of [mail.text, mail.html]) {
      assert.match(String(part), /Код действует 10 минут/);
      assert.match(String(part), /Если вы не запрашивали код/);
    }
    assert.doesNotMatch(String(mail.html), /href=/);
  }

  assert.equal(sendMail.mock.callCount(), cases.length);
  await sendAuthEmail(
    'customer@example.test',
    null,
    'registration',
    'existing'
  );
  const [notice] = sendMail.mock.calls.at(-1)!.arguments;
  assert.equal(notice.subject, 'У вас уже есть аккаунт — Септима');
  for (const part of [notice.text, notice.html]) {
    assert.match(String(part), /восстановлением пароля/);
    assert.doesNotMatch(String(part), /Ваш код/);
  }
});
