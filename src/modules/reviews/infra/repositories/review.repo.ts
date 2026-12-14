import { ConsentDocumentRepository } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import { assertReviewPublicationRevision } from '@/modules/legal-documents/infra/repositories/review-publication-document.repo';
import { createHash, randomBytes } from 'node:crypto';
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { db, type DbClient } from '@/shared/infra/db/db';
import {
  requestsTable,
  requestTopicsTable,
  reviewInvitesTable,
  reviewsTable,
} from '@/shared/infra/db/schema';
import { isReviewable } from '@/modules/service-account/domain/service-account';
import type { ReviewSubmissionSource } from '../../domain/review';
import { OfficeError } from '@/shared/domain/office-operation';

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

type NewReview = Pick<
  typeof reviewsTable.$inferInsert,
  | 'name'
  | 'text'
  | 'userId'
  | 'consentDocumentId'
  | 'publicationConsentAt'
  | 'publicationConsentVersion'
  | 'publicationConsentDocumentId'
  | 'publicationConsent'
  | 'avatarPath'
  | 'submissionId'
>;

function requestForReview(client: DbClient, id: number) {
  return client
    .select({
      userId: requestsTable.userId,
      status: requestsTable.status,
      topic: requestTopicsTable.name,
      reviewId: reviewsTable.id,
    })
    .from(requestsTable)
    .innerJoin(
      requestTopicsTable,
      eq(requestTopicsTable.id, requestsTable.topicId)
    )
    .leftJoin(reviewsTable, eq(reviewsTable.requestId, requestsTable.id))
    .where(eq(requestsTable.id, id));
}

async function insertReview(
  client: DbClient,
  review: NewReview,
  source: Pick<typeof reviewsTable.$inferInsert, 'inviteId' | 'requestId'>
) {
  const [created] = await client
    .insert(reviewsTable)
    .values({ ...review, ...source })
    .onConflictDoNothing({ target: reviewsTable.requestId })
    .returning({ id: reviewsTable.id });
  return Boolean(created);
}

class ReviewRepository {
  async hasSubmission(submissionId: string, source: ReviewSubmissionSource) {
    const query = db.select({ id: reviewsTable.id }).from(reviewsTable);
    const submission = eq(reviewsTable.submissionId, submissionId);
    if ('token' in source) {
      const [review] = await query
        .innerJoin(
          reviewInvitesTable,
          eq(reviewsTable.inviteId, reviewInvitesTable.id)
        )
        .where(
          and(
            submission,
            eq(reviewInvitesTable.tokenHash, hashToken(source.token))
          )
        );
      return Boolean(review);
    }
    const [review] = await query.where(
      and(
        submission,
        eq(reviewsTable.requestId, source.requestId),
        eq(reviewsTable.userId, source.userId),
        isNull(reviewsTable.inviteId)
      )
    );
    return Boolean(review);
  }

  async createForCompletedRequest(
    client: DbClient,
    requestId: number,
    expectedActiveInviteId: number
  ) {
    const [request] = await client
      .select({ status: requestsTable.status })
      .from(requestsTable)
      .where(eq(requestsTable.id, requestId))
      .for('update');
    if (!request || !isReviewable(request.status)) return null;

    // A review may have committed while the request lock was pending.
    const [review] = await client
      .select({ id: reviewsTable.id })
      .from(reviewsTable)
      .where(eq(reviewsTable.requestId, requestId));
    if (review) return null;

    const now = new Date();
    const active = and(
      eq(reviewInvitesTable.requestId, requestId),
      isNull(reviewInvitesTable.consumedAt),
      isNull(reviewInvitesTable.revokedAt),
      gt(reviewInvitesTable.expiresAt, now)
    );
    const [current] = await client
      .select({ id: reviewInvitesTable.id })
      .from(reviewInvitesTable)
      .where(active)
      .orderBy(desc(reviewInvitesTable.id))
      .limit(1)
      .for('update');
    if ((current?.id ?? 0) !== expectedActiveInviteId)
      throw new OfficeError(
        'Состояние приглашения изменилось. Обновите данные перед выдачей ссылки.',
        true
      );
    await client
      .update(reviewInvitesTable)
      .set({ revokedAt: now })
      .where(active);
    const token = randomBytes(32).toString('base64url');
    const [invite] = await client
      .insert(reviewInvitesTable)
      .values({ tokenHash: hashToken(token), requestId })
      .returning({ id: reviewInvitesTable.id });
    return { ...invite, token, replaced: current?.id };
  }

  async findInvite(token: string) {
    const [invite] = await db
      .select({
        consumedAt: reviewInvitesTable.consumedAt,
        revokedAt: reviewInvitesTable.revokedAt,
        expiresAt: reviewInvitesTable.expiresAt,
        status: requestsTable.status,
        reviewId: reviewsTable.id,
      })
      .from(reviewInvitesTable)
      .innerJoin(
        requestsTable,
        eq(requestsTable.id, reviewInvitesTable.requestId)
      )
      .leftJoin(
        reviewsTable,
        eq(reviewsTable.requestId, reviewInvitesTable.requestId)
      )
      .where(eq(reviewInvitesTable.tokenHash, hashToken(token)));
    return invite;
  }

  async canReview(requestId: number, userId: number) {
    return (
      (await this.getAccountReviewRequest(requestId, userId))?.available ??
      false
    );
  }

  async getAccountReviewRequest(requestId: number, userId: number) {
    const [request] = await requestForReview(db, requestId);
    if (!request || request.userId !== userId) return null;
    return {
      topic: request.topic,
      available: !request.reviewId && isReviewable(request.status),
    };
  }

  async createFromAccount(
    requestId: number,
    review: NewReview & { userId: number }
  ) {
    return db.transaction(async (tx) => {
      await new ConsentDocumentRepository(tx).assertCurrentRevision(
        review.consentDocumentId
      );
      if (review.publicationConsentDocumentId != null)
        await assertReviewPublicationRevision(
          review.publicationConsentDocumentId,
          tx
        );
      const [request] = await requestForReview(tx, requestId).for('update', {
        of: requestsTable,
      });
      if (
        !request ||
        request.userId !== review.userId ||
        request.reviewId ||
        !isReviewable(request.status)
      ) {
        return false;
      }
      const saved = await insertReview(tx, review, { requestId });
      if (saved) {
        await tx
          .update(reviewInvitesTable)
          .set({ consumedAt: new Date() })
          .where(
            and(
              eq(reviewInvitesTable.requestId, requestId),
              isNull(reviewInvitesTable.consumedAt),
              isNull(reviewInvitesTable.revokedAt),
              gt(reviewInvitesTable.expiresAt, sql`clock_timestamp()`)
            )
          );
      }
      return saved;
    });
  }

  async create(token: string, review: NewReview) {
    return db.transaction(async (tx) => {
      await new ConsentDocumentRepository(tx).assertCurrentRevision(
        review.consentDocumentId
      );
      if (review.publicationConsentDocumentId != null)
        await assertReviewPublicationRevision(
          review.publicationConsentDocumentId,
          tx
        );
      const tokenHash = hashToken(token);
      const [candidate] = await tx
        .select({ requestId: reviewInvitesTable.requestId })
        .from(reviewInvitesTable)
        .where(eq(reviewInvitesTable.tokenHash, tokenHash));
      if (!candidate) return false;
      const [request] = await requestForReview(tx, candidate.requestId).for(
        'update',
        { of: requestsTable }
      );
      if (!request || request.reviewId || !isReviewable(request.status))
        return false;
      const [invite] = await tx
        .select({
          id: reviewInvitesTable.id,
          requestId: reviewInvitesTable.requestId,
        })
        .from(reviewInvitesTable)
        .where(
          and(
            eq(reviewInvitesTable.tokenHash, tokenHash),
            isNull(reviewInvitesTable.consumedAt),
            isNull(reviewInvitesTable.revokedAt),
            gt(reviewInvitesTable.expiresAt, sql`clock_timestamp()`)
          )
        )
        .for('update');
      if (!invite) return false;
      const saved = await insertReview(tx, review, {
        inviteId: invite.id,
        requestId: invite.requestId,
      });
      if (!saved) return false;
      await tx
        .update(reviewInvitesTable)
        .set({ consumedAt: sql`clock_timestamp()` })
        .where(eq(reviewInvitesTable.id, invite.id));
      return true;
    });
  }
}

export const reviewRepository = new ReviewRepository();
