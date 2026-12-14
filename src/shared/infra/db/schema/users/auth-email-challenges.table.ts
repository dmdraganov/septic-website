import type {
  EmailChallengePayload,
  EmailChallengePurpose,
} from '@/modules/auth/domain/email-challenge';
import { index, snakeCase, uniqueIndex } from 'drizzle-orm/pg-core';
import { isNotNull, isNull } from 'drizzle-orm';

export const authEmailChallengesTable = snakeCase.table(
  'auth_email_challenges',
  (t) => ({
    id: t.uuid().primaryKey(),
    email: t.varchar({ length: 100 }).notNull(),
    purpose: t.varchar({ length: 20 }).$type<EmailChallengePurpose>().notNull(),
    codeHash: t.varchar({ length: 64 }).notNull(),
    payload: t.jsonb().$type<EmailChallengePayload>().notNull(),
    attempts: t.integer().notNull().default(0),
    expiresAt: t.timestamp({ withTimezone: true }).notNull(),
    replacedBy: t.uuid(),
  }),
  (t) => [
    uniqueIndex('auth_email_challenges_active_email_purpose_idx')
      .on(t.email, t.purpose)
      .where(isNull(t.replacedBy)),
    index('auth_email_challenges_replaced_by_idx')
      .on(t.replacedBy)
      .where(isNotNull(t.replacedBy)),
    index('auth_email_challenges_expires_at_idx').on(t.expiresAt),
  ]
);
