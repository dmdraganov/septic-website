import { createHash, randomBytes } from 'node:crypto';
import { and, desc, eq, gt, isNotNull, isNull } from 'drizzle-orm';
import { requireRole } from '@/modules/auth/application/require-role';
import { db } from '@/shared/infra/db/db';
import {
  productsTable,
  reviewsTable,
  requestsTable,
  reviewInvitesTable,
  serviceAuditTable,
} from '@/shared/infra/db/schema';
import { OfficeError, staffRoles } from '@/shared/domain/office-operation';
import { officeAudit } from '@/shared/infra/db/office-operation';
import type { Review } from '../domain/review';

export const reviewConsentVersion = '1';
export const reviewConsentText =
  'Разрешаю «Септиме» опубликовать моё имя, фотографию и текст отзыва на сайте компании. Я могу отозвать согласие в любой момент.';
const digest = (token: string) =>
  createHash('sha256').update(token).digest('hex');

export function reviewModerationSnapshot(state: {
  status: string;
  publishedAt: Date | null;
  consentAt: Date | null;
  revokedAt: Date | null;
  consentTokenHash: string | null;
  userId: number | null;
}) {
  const {
    status,
    publishedAt,
    consentAt,
    revokedAt,
    consentTokenHash,
    userId,
  } = state;
  return digest(
    JSON.stringify([
      status,
      publishedAt,
      consentAt,
      revokedAt,
      consentTokenHash,
      userId,
    ])
  );
}

export const publicReview = and(
  eq(reviewsTable.status, 'accepted'),
  isNotNull(reviewsTable.publicationConsentAt),
  isNotNull(reviewsTable.publicationConsentVersion),
  isNull(reviewsTable.publicationRevokedAt),
  isNotNull(reviewsTable.publishedAt)
);

export async function publishedReviewRows(
  productSlug?: string
): Promise<Review[]> {
  const rows = await db
    .select({
      id: reviewsTable.id,
      name: reviewsTable.name,
      text: reviewsTable.text,
      avatar: reviewsTable.avatarPath,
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
    author: row.name || 'Клиент «Септимы»',
    text: row.text ?? '',
    avatar: row.avatar,
    date: row.createdAt.toISOString(),
    productSlug: row.slug ?? undefined,
    productName: row.productName ?? undefined,
    status: 'accepted',
  }));
}

export async function manageReview(
  token: string | undefined,
  id: string,
  operation: 'accept' | 'reject' | 'publish' | 'unpublish' | 'consentLink',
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
      (expectedState || operation === 'consentLink') &&
      expectedState !==
        reviewModerationSnapshot({
          ...review,
          consentAt: review.publicationConsentAt,
          revokedAt: review.publicationRevokedAt,
        })
    )
      throw new OfficeError(
        'Отзыв или ссылка изменились. Загрузите актуальные данные перед повторным действием.',
        true
      );
    if (operation === 'consentLink') {
      if (review.userId)
        throw new OfficeError(
          'Автор может управлять согласием в личном кабинете.'
        );
      const secret = randomBytes(32).toString('base64url');
      await tx
        .update(reviewsTable)
        .set({ consentTokenHash: digest(secret) })
        .where(eq(reviewsTable.id, id));
      await officeAudit(tx, actor.id, operation, id, {
        requestId: review.requestId,
      });
      return '/reviews/permission/' + secret;
    }
    if (
      operation === 'publish' &&
      (review.status !== 'accepted' ||
        !review.publicationConsentAt ||
        !review.publicationConsentVersion ||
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

type ReviewOwner = { token: string } | { userId: number; reviewId: string };
function authorFilter(owner: ReviewOwner) {
  return 'token' in owner
    ? and(
        eq(reviewsTable.consentTokenHash, digest(owner.token)),
        isNull(reviewsTable.userId)
      )
    : and(
        eq(reviewsTable.id, owner.reviewId),
        eq(reviewsTable.userId, owner.userId)
      );
}

export async function reviewAuthorState(owner: ReviewOwner) {
  const [row] = await db
    .select({
      name: reviewsTable.name,
      consent: reviewsTable.publicationConsentAt,
      revoked: reviewsTable.publicationRevokedAt,
    })
    .from(reviewsTable)
    .where(authorFilter(owner));
  return row;
}

export async function updateReviewConsent(
  owner: ReviewOwner,
  grant: boolean,
  version: string
) {
  if (version !== reviewConsentVersion) return false;
  return db.transaction(async (tx) => {
    const [review] = await tx
      .select()
      .from(reviewsTable)
      .where(authorFilter(owner))
      .for('update');
    if (!review) return false;
    if (
      grant
        ? review.publicationConsentAt && !review.publicationRevokedAt
        : !review.publicationConsentAt || review.publicationRevokedAt
    )
      return true;
    const now = new Date();
    const change = grant
      ? {
          publicationConsentAt: now,
          publicationConsentVersion: version,
          publicationRevokedAt: null,
        }
      : { publicationRevokedAt: now, publishedAt: null };
    await tx
      .update(reviewsTable)
      .set(change)
      .where(eq(reviewsTable.id, review.id));
    await tx.insert(serviceAuditTable).values({
      actorId: 'userId' in owner ? owner.userId : null,
      operation: grant ? 'grantReviewConsent' : 'revokeReviewConsent',
      targetId: review.id,
      change: { version, to: grant },
    });
    return true;
  });
}
