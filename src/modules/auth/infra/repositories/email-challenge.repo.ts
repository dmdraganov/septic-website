import { db, type DbClient } from '@/shared/infra/db/db';
import { authEmailChallengesTable as challenges } from '@/shared/infra/db/schema';
import { and, eq, lt } from 'drizzle-orm';
import { timingSafeEqual } from 'node:crypto';
import { AuthError } from '../../domain/auth-error';
import {
  emailCodeLifetimeMs,
  emailCodeMaxAttempts,
  type EmailChallengePayload,
  type EmailChallengePurpose,
} from '../../domain/email-challenge';
import { hashEmailCode } from '../email-code';

type Challenge = typeof challenges.$inferInsert;

class EmailChallengeRepository {
  async issue(
    input: Omit<Challenge, 'attempts' | 'expiresAt'>,
    client: DbClient = db
  ) {
    await client.delete(challenges).where(lt(challenges.expiresAt, new Date()));
    const challenge = {
      ...input,
      attempts: 0,
      expiresAt: new Date(Date.now() + emailCodeLifetimeMs),
    };
    await client
      .insert(challenges)
      .values(challenge)
      .onConflictDoUpdate({
        target: [challenges.email, challenges.purpose],
        set: challenge,
      });
  }

  async findRegistration(id: string) {
    const [challenge] = await db
      .select()
      .from(challenges)
      .where(
        and(eq(challenges.id, id), eq(challenges.purpose, 'registration'))
      );
    if (
      !challenge ||
      challenge.expiresAt.getTime() <= Date.now() ||
      challenge.payload.kind !== 'registration'
    ) {
      throw new AuthError('invalid_code');
    }
    return challenge.payload;
  }

  async findAccountChange(id: string) {
    const [challenge] = await db
      .select()
      .from(challenges)
      .where(
        and(eq(challenges.id, id), eq(challenges.purpose, 'account_change'))
      );
    if (
      !challenge ||
      challenge.expiresAt.getTime() <= Date.now() ||
      challenge.payload.kind !== 'account_change'
    ) {
      throw new AuthError('invalid_code');
    }
    return challenge.payload;
  }

  async withVerifiedCode<T>(
    id: string,
    purpose: EmailChallengePurpose,
    code: string,
    operation: (tx: DbClient, payload: EmailChallengePayload) => Promise<T>
  ): Promise<T> {
    const result = await db.transaction(async (tx) => {
      const [challenge] = await tx
        .select()
        .from(challenges)
        .where(and(eq(challenges.id, id), eq(challenges.purpose, purpose)))
        .for('update');
      if (
        !challenge ||
        challenge.expiresAt.getTime() <= Date.now() ||
        challenge.attempts >= emailCodeMaxAttempts
      ) {
        return { valid: false } as const;
      }
      const actual = Buffer.from(hashEmailCode(id, purpose, code), 'hex');
      const expected = Buffer.from(challenge.codeHash, 'hex');
      if (
        actual.length !== expected.length ||
        !timingSafeEqual(actual, expected)
      ) {
        await tx
          .update(challenges)
          .set({ attempts: challenge.attempts + 1 })
          .where(eq(challenges.id, id));
        return { valid: false } as const;
      }
      const value = await operation(tx, challenge.payload);
      await tx.delete(challenges).where(eq(challenges.id, id));
      return { valid: true, value } as const;
    });
    if (!result.valid) throw new AuthError('invalid_code');
    return result.value;
  }
}

export const emailChallengeRepository = new EmailChallengeRepository();
