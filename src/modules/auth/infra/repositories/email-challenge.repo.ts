import { db, type DbClient } from '@/shared/infra/db/db';
import { authEmailChallengesTable as challenges } from '@/shared/infra/db/schema';
import { and, eq, isNull, lt, notExists, or } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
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
    input: Omit<Challenge, 'attempts' | 'expiresAt' | 'replacedBy'>,
    source?: { transaction: DbClient; verifiedId: string }
  ) {
    const save = async (tx: DbClient) => {
      const now = new Date();
      await tx.delete(challenges).where(lt(challenges.expiresAt, now));
      await tx
        .update(challenges)
        .set({ replacedBy: input.id })
        .where(
          and(
            isNull(challenges.replacedBy),
            or(
              and(
                eq(challenges.email, input.email),
                eq(challenges.purpose, input.purpose)
              ),
              source && eq(challenges.id, source.verifiedId)
            )
          )
        );
      await tx.insert(challenges).values({
        ...input,
        expiresAt: new Date(now.getTime() + emailCodeLifetimeMs),
      });
    };
    if (source) await save(source.transaction);
    else await db.transaction(save);
  }

  async cancelIssue(id: string) {
    await db.transaction(async (tx) => {
      const [cancelled] = await tx
        .delete(challenges)
        .where(and(eq(challenges.id, id), isNull(challenges.replacedBy)))
        .returning({ id: challenges.id });
      if (!cancelled) return;

      const active = alias(challenges, 'active_challenge');
      await tx
        .update(challenges)
        .set({ replacedBy: null })
        .where(
          and(
            eq(challenges.replacedBy, id),
            notExists(
              tx
                .select({ id: active.id })
                .from(active)
                .where(
                  and(
                    eq(active.email, challenges.email),
                    eq(active.purpose, challenges.purpose),
                    isNull(active.replacedBy)
                  )
                )
            )
          )
        );
    });
  }

  async findRegistration(id: string) {
    const [challenge] = await db
      .select()
      .from(challenges)
      .where(
        and(
          eq(challenges.id, id),
          eq(challenges.purpose, 'registration'),
          isNull(challenges.replacedBy)
        )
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
        and(
          eq(challenges.id, id),
          eq(challenges.purpose, 'account_change'),
          isNull(challenges.replacedBy)
        )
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
        .where(
          and(
            eq(challenges.id, id),
            eq(challenges.purpose, purpose),
            isNull(challenges.replacedBy)
          )
        )
        .for('update');
      if (!challenge) return { error: 'invalid_code' } as const;
      if (challenge.expiresAt.getTime() <= Date.now()) {
        return { error: 'code_expired' } as const;
      }
      if (challenge.attempts >= emailCodeMaxAttempts) {
        return { error: 'code_attempts_exhausted' } as const;
      }
      const actual = Buffer.from(hashEmailCode(id, purpose, code), 'hex');
      const expected = Buffer.from(challenge.codeHash, 'hex');
      if (
        actual.length !== expected.length ||
        !timingSafeEqual(actual, expected) ||
        (challenge.payload.kind === 'registration' &&
          challenge.payload.existingAccount) ||
        (challenge.payload.kind === 'password_reset' &&
          challenge.payload.userId === null)
      ) {
        const attempts = challenge.attempts + 1;
        await tx
          .update(challenges)
          .set({ attempts })
          .where(eq(challenges.id, id));
        return {
          error:
            attempts >= emailCodeMaxAttempts
              ? 'code_attempts_exhausted'
              : 'code_incorrect',
        } as const;
      }
      const value = await operation(tx, challenge.payload);
      await tx
        .delete(challenges)
        .where(and(eq(challenges.id, id), isNull(challenges.replacedBy)));
      return { value } as const;
    });
    if (result.error) throw new AuthError(result.error);
    return result.value;
  }
}

export const emailChallengeRepository = new EmailChallengeRepository();
