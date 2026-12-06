import { createHash } from 'node:crypto';
import { and, desc, eq, gt, isNotNull, isNull } from 'drizzle-orm';
import { requireRole } from '@/modules/auth/application/require-role';
import { db } from '@/shared/infra/db/db';
import {
  productsTable,
  reviewsTable,
  requestsTable,
  reviewInvitesTable,
} from '@/shared/infra/db/schema';
import { OfficeError, staffRoles } from '@/shared/domain/office-operation';
import { officeAudit } from '@/shared/infra/db/office-operation';
import type { Review } from '../domain/review';
import { publicReview } from '../infra/repositories/public-review.queries';
import { hasReviewPublicationConsent } from '../domain/review-consent';

export function reviewModerationSnapshot(state: {
  status: string;
  publishedAt: Date | null;
  consentAt: Date | null;
  revokedAt: Date | null;
  userId: number | null;
}) {
  const { status, publishedAt, consentAt, revokedAt, userId } = state;
  return createHash('sha256')
    .update(JSON.stringify([status, publishedAt, consentAt, revokedAt, userId]))
    .digest('hex');
}

export async function publishedReviewRows(
  productSlug?: string
): Promise<Review[]> {
  const rows = await db
    .select({
      id: reviewsTable.id,
      name: reviewsTable.name,
      isExample: reviewsTable.isExample,
      text: reviewsTable.text,
      avatar: reviewsTable.avatarPath,
      publication: reviewsTable.publicationConsent,
      createdAt: reviewsTable.createdAt,
      slug: productsTable.slug,
      productName: productsTable.name,
    })
    .from(reviewsTable)
    .innerJoin(requestsTable, eq(requestsTable.id, reviewsTable.requestId))
    .leftJoin(
      productsTable,
      and(
        eq(productsTable.id, requestsTable.productId),
        isNull(productsTable.deletedAt),
        isNotNull(productsTable.publishedAt)
      )
    )
    .where(
      and(
        publicReview,
        productSlug ? eq(productsTable.slug, productSlug) : undefined
      )
    )
    .orderBy(desc(reviewsTable.createdAt), desc(reviewsTable.id))
    .limit(60);
  return rows.map((row) => ({
    id: row.id,
    author: row.isExample
      ? `${row.name || 'Автор'} · пример отзыва`
      : (!row.publication || row.publication.author.showName
          ? row.name
          : null) || 'Клиент «Септимы»',
    text: row.text ?? '',
    avatar:
      !row.publication || row.publication.author.showPhoto ? row.avatar : '',
    publicationConditions: row.publication
      ? [
          row.publication.author.restrictReuse
            ? row.publication.restriction
            : '',
          row.publication.author.conditions,
        ]
          .filter(Boolean)
          .join(' ')
      : undefined,
    date: row.createdAt.toISOString(),
    productSlug: row.slug ?? undefined,
    productName: row.productName ?? undefined,
    status: 'accepted',
  }));
}

export async function manageReview(
  token: string | undefined,
  id: string,
  operation: 'accept' | 'reject' | 'publish' | 'unpublish' | 'revokeConsent',
  expectedState?: string
) {
  const actor = await requireRole(
    token,
    operation === 'publish' || operation === 'unpublish'
      ? ['admin']
      : staffRoles
  );
  return db.transaction(async (tx) => {
    const [review] = await tx
      .select()
      .from(reviewsTable)
      .where(eq(reviewsTable.id, id))
      .for('update');
    if (!review) throw new OfficeError('Отзыв не найден.');
    if (
      expectedState &&
      expectedState !==
        reviewModerationSnapshot({
          ...review,
          consentAt: review.publicationConsentAt,
          revokedAt: review.publicationRevokedAt,
        })
    )
      throw new OfficeError(
        'Отзыв изменился. Загрузите актуальные данные перед повторным действием.',
        true
      );
    if (
      operation === 'publish' &&
      (review.status !== 'accepted' ||
        !review.publicationConsentAt ||
        !hasReviewPublicationConsent(
          review.publicationConsentVersion,
          review.publicationConsent
        ) ||
        review.publicationRevokedAt)
    ) {
      throw new OfficeError(
        'Для публикации нужны одобрение и действующее согласие автора.'
      );
    }
    if (
      operation === 'reject' &&
      review.publishedAt &&
      actor.role.name !== 'admin'
    ) {
      throw new OfficeError(
        'Администратор должен снять отзыв с публикации перед отклонением.'
      );
    }
    if (operation === 'revokeConsent') {
      if (review.publicationRevokedAt) return;
      if (!review.publicationConsentAt || !review.publicationConsentVersion)
        throw new OfficeError('У отзыва нет согласия на публикацию.');

      const revokedAt = new Date();
      await tx
        .update(reviewsTable)
        .set({ publicationRevokedAt: revokedAt, publishedAt: null })
        .where(eq(reviewsTable.id, id));
      await officeAudit(tx, actor.id, 'revokeReviewConsent', id, {
        from: { status: review.status, publishedAt: review.publishedAt },
        to: { status: review.status, publishedAt: null, revokedAt },
      });
      return;
    }
    const status =
      operation === 'accept'
        ? 'accepted'
        : operation === 'reject'
          ? 'rejected'
          : review.status;
    const publishedAt =
      operation === 'publish'
        ? (review.publishedAt ?? new Date())
        : operation === 'unpublish' || operation === 'reject'
          ? null
          : review.publishedAt;
    if (status !== review.status || publishedAt !== review.publishedAt) {
      await tx
        .update(reviewsTable)
        .set({ status, publishedAt })
        .where(eq(reviewsTable.id, id));
      await officeAudit(tx, actor.id, operation, id, {
        from: { status: review.status, publishedAt: review.publishedAt },
        to: { status, publishedAt },
      });
    }
  });
}

export async function revokeReviewInvite(
  token: string | undefined,
  inviteId: number
) {
  const actor = await requireRole(token, staffRoles);
  return db.transaction(async (tx) => {
    const now = new Date();
    const [invite] = await tx
      .update(reviewInvitesTable)
      .set({ revokedAt: now })
      .where(
        and(
          eq(reviewInvitesTable.id, inviteId),
          isNull(reviewInvitesTable.consumedAt),
          isNull(reviewInvitesTable.revokedAt),
          gt(reviewInvitesTable.expiresAt, now)
        )
      )
      .returning({ id: reviewInvitesTable.id });
    if (invite)
      await officeAudit(tx, actor.id, 'revokeReviewInvite', inviteId, {
        to: 'revoked',
      });
    else
      throw new OfficeError(
        'Приглашение уже не действует. Загрузите актуальные данные.',
        true
      );
  });
}
