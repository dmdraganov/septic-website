import type { registrationSchema } from './credentials';
import type z from 'zod';
import type { AccountChangeDraft } from './account';

export const emailCodeLifetimeMs = 10 * 60 * 1_000;
export const emailCodeMaxAttempts = 5;
export const emailCodeResendDelayMs = 60_000;

export type RegistrationDraft = { kind: 'registration' } & (
  | (Omit<z.output<typeof registrationSchema>, 'password' | 'consent'> & {
      existingAccount?: false;
      passwordHash: string;
    })
  | { existingAccount: true; email: string }
);

export type PasswordResetDraft = { kind: 'password_reset' } & (
  { userId: number; authVersion: number } | { userId: null }
);

export type EmailChallengePayload =
  RegistrationDraft | PasswordResetDraft | AccountChangeDraft;
export type EmailChallengePurpose = EmailChallengePayload['kind'];
