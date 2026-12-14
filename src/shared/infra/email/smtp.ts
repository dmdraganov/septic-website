import nodemailer from 'nodemailer';
import { getSmtpConfig } from '@/shared/config/env-config';

export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
  html: string;
  messageKey: string;
}): Promise<void> {
  const { SMTP_HOST, SMTP_PORT, SMTP_FROM_EMAIL, SMTP_USER, SMTP_PASSWORD } =
    getSmtpConfig();
  const secure = SMTP_PORT === 465;
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure,
    requireTLS: !secure,
    auth:
      SMTP_USER && SMTP_PASSWORD
        ? { user: SMTP_USER, pass: SMTP_PASSWORD }
        : undefined,
  });
  const senderDomain = SMTP_FROM_EMAIL.slice(
    SMTP_FROM_EMAIL.lastIndexOf('@') + 1
  );
  const { accepted } = await transport.sendMail({
    from: SMTP_FROM_EMAIL,
    to: { name: '', address: input.to },
    subject: input.subject,
    text: input.text,
    html: input.html,
    messageId: `<${input.messageKey}@${senderDomain}>`,
    signal: AbortSignal.timeout(10_000),
  });
  if (!accepted.length)
    throw new Error('SMTP server did not accept the recipient');
}
