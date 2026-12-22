import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assert, expect, onTestFinished, test, vi } from 'vitest';
import { NextRequest } from 'next/server';
import sharp from 'sharp';
import { reviewConsentVersion } from '@/modules/reviews/domain/review-consent';
import { getMediaConfig } from '@/shared/config/env-config';
import { localMedia } from '@/shared/infra/media/local-media';
import {
  consentDocument,
  signedInUser,
} from '@/shared/infra/testing/database-fixtures';

const invite = 'a'.repeat(43);
const sessionToken = 'b'.repeat(43);
const publicationDocumentId = 27;
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAECAYAAACzzX7wAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEklEQVQImWP4b8yQhg8z0F4BAEcnMwHPZsFKAAAAAElFTkSuQmCC',
  'base64'
);

async function setup() {
  const directory = await mkdtemp(join(tmpdir(), 'review-photos-'));
  const env = getMediaConfig();
  const previousDirectory = env.MEDIA_STORAGE_DIR;
  env.MEDIA_STORAGE_DIR = directory;
  onTestFinished(() => {
    env.MEDIA_STORAGE_DIR = previousDirectory;
    return rm(directory, { recursive: true, force: true });
  });

  const { POST } = await import('./route');
  const { db } = await import('@/shared/infra/db/db');
  const { sessionRepository } =
    await import('@/modules/auth/infra/repositories/session.repo');
  const { reviewRepository } =
    await import('@/modules/reviews/infra/repositories/review.repo');
  vi.spyOn(db.query.consentDocuments, 'findFirst').mockResolvedValue(
    consentDocument(23)
  );
  const { reviewPublicationDocumentRepository } =
    await import('@/modules/legal-documents/infra/repositories/review-publication-document.repo');
  const currentPublication = vi
    .spyOn(reviewPublicationDocumentRepository, 'findCurrent')
    .mockImplementation(async () => ({
      id: publicationDocumentId,
      text: 'Условия публикации',
      createdAt: new Date(),
      updatedAt: null,
      publishedAt: new Date(),
      publisherId: null,
    }));
  const user = signedInUser(7);
  vi.spyOn(db.query.users, 'findFirst').mockResolvedValue(user);
  vi.spyOn(db.query.reviews, 'findFirst').mockResolvedValue(undefined);
  vi.spyOn(sessionRepository, 'findIdentity').mockImplementation(async () => ({
    userId: user.id,
    authVersion: user.authVersion,
  }));
  const findInvite = vi
    .spyOn(reviewRepository, 'findInvite')
    .mockImplementation(async () => ({
      consumedAt: null,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      status: 'completed' as const,
      reviewId: null,
    }));
  const canReview = vi
    .spyOn(reviewRepository, 'canReview')
    .mockImplementation(async () => true);
  const create = vi
    .spyOn(reviewRepository, 'create')
    .mockImplementation(async () => true);
  const createFromAccount = vi
    .spyOn(reviewRepository, 'createFromAccount')
    .mockImplementation(async () => true);
  return {
    POST,
    create,
    createFromAccount,
    directory,
    user,
    reviewRepository,
    findInvite,
    canReview,
    currentPublication,
  };
}

function request(
  overrides: Record<string, string | File | undefined> = {},
  signedIn = false
) {
  const body = new FormData();
  const data = {
    token: invite,
    name: ' Анна ',
    text: ' Спасибо! ',
    avatar: new File([new Uint8Array(png)], 'photo.png', {
      type: 'image/png',
    }),
    consent: 'true',
    consentVersionId: '23',
    publicationConsent: 'true',
    publicationConsentVersion: reviewConsentVersion,
    publicationConsentDocumentId: String(publicationDocumentId),
    publicationFullName: 'Анна Иванова',
    publicationEmail: 'anna@example.test',
    userId: '999',
    ...overrides,
  };
  for (const [name, value] of Object.entries(data)) {
    if (value !== undefined) body.set(name, value);
  }
  const request = new NextRequest('http://localhost/api/reviews', {
    method: 'POST',
    body,
  });
  if (signedIn) request.cookies.set('session', sessionToken);
  return request;
}

test('reviews use the signed-in account and ignore client-supplied ownership', async () => {
  const { POST, create } = await setup();
  expect((await POST(request({}, true))).status).toBe(201);
  expect((await POST(request())).status).toBe(201);

  const [token, review] = create.mock.calls[0];
  const [, guestReview] = create.mock.calls[1];
  assert.ok(review);
  assert.ok(guestReview);
  expect(token).toBe(invite);
  expect(review.name).toBe('Анна');
  expect(review.userId).toBe(7);
  expect(review.consentDocumentId).toBe(23);
  const bytes = await localMedia.read('reviews', review.avatarPath);
  assert.ok(bytes);
  expect((await sharp(bytes).metadata()).format).toBe('webp');
  expect(guestReview.userId).toBe(null);
});

test('both review sources require publication consent before saving the review', async () => {
  const { POST, create, createFromAccount, directory } = await setup();
  for (const [source, signedIn] of [
    [{}, false],
    [{ token: undefined, requestId: '12' }, true],
  ] as const) {
    for (const publicationConsent of [undefined, 'false']) {
      const response = await POST(
        request({ ...source, publicationConsent }, signedIn)
      );
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(
        'Дайте согласие на публикацию отзыва'
      );
    }
  }
  expect(create).not.toHaveBeenCalled();
  expect(createFromAccount).not.toHaveBeenCalled();
  expect(await readdir(directory)).toStrictEqual([]);
});

test('publication consent is bound to the current document revision', async () => {
  const { POST, create } = await setup();
  const stale = await POST(request({ publicationConsentDocumentId: '26' }));
  expect(stale.status).toBe(409);
  expect((await stale.json()).currentPublicationConsentDocumentId).toBe(
    publicationDocumentId
  );
  expect(create).not.toHaveBeenCalled();

  expect((await POST(request())).status).toBe(201);
  const [, review] = create.mock.calls[0];
  assert.ok(review?.publicationConsentAt instanceof Date);
  expect(review.publicationConsentVersion).toBe(reviewConsentVersion);
  expect(review.publicationConsentDocumentId).toBe(publicationDocumentId);
  expect(review.publicationConsent).toStrictEqual({
    author: {
      fullName: 'Анна Иванова',
      email: 'anna@example.test',
      showName: true,
      showPhoto: true,
      conditions: '',
    },
  });
});

test('a missing publication document blocks submission without writing a photo', async () => {
  const { POST, create, directory, currentPublication } = await setup();
  currentPublication.mockImplementation(async () => undefined);
  const response = await POST(request());
  expect(response.status).toBe(503);
  expect((await response.json()).currentPublicationConsentDocumentId).toBe(
    null
  );
  expect(create).not.toHaveBeenCalled();
  expect(await readdir(directory)).toStrictEqual([]);
});

test('obsolete publication choices cannot be converted into standard consent', async () => {
  const { POST, create } = await setup();
  const response = await POST(
    request({ publicationShowPhoto: 'false', publicationRestrictReuse: 'true' })
  );
  expect(response.status).toBe(409);
  expect(create).not.toHaveBeenCalled();
});

test('invalid invitations, oversized photos and stale consent cannot consume an invitation', async () => {
  const { POST, create } = await setup();
  expect((await POST(request({ token: 'demo' }))).status).toBe(400);
  const avatar = new File([new Uint8Array(3 * 1024 * 1024)], 'photo.png', {
    type: 'image/png',
  });
  expect((await POST(request({ avatar }))).status).toBe(413);
  const stale = await POST(request({ consentVersionId: '22' }));
  expect(stale.status).toBe(409);
  expect((await stale.json()).currentConsentVersionId).toBe(23);
  expect(create).not.toHaveBeenCalled();
});

test('unavailable reviews are rejected before an image is processed', async () => {
  const { POST, findInvite, canReview, create, createFromAccount, directory } =
    await setup();
  findInvite.mockImplementation(async () => ({
    consumedAt: new Date(),
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    status: 'completed' as const,
    reviewId: null,
  }));
  canReview.mockImplementation(async () => false);
  const avatar = new File(['invalid image'], 'photo.png', {
    type: 'image/png',
  });
  expect((await POST(request({ avatar }))).status).toBe(409);
  expect(
    (await POST(request({ token: undefined, requestId: '12', avatar }, true)))
      .status
  ).toBe(409);
  expect(create).not.toHaveBeenCalled();
  expect(createFromAccount).not.toHaveBeenCalled();
  expect(await readdir(directory)).toStrictEqual([]);
});

test('reviews copy the session avatar and reject a stale or foreign preview path', async () => {
  const { POST, create, createFromAccount, user } = await setup();
  const bytes = await sharp(png).webp().toBuffer();
  const previousPath = await localMedia.write('avatars', bytes);
  user.avatarPath = await localMedia.write('avatars', bytes);
  const stale = await POST(
    request({ avatar: undefined, expectedAvatarPath: previousPath }, true)
  );
  expect(stale.status).toBe(409);
  expect((await stale.json()).currentAvatarPath).toBe(user.avatarPath);
  const guest = await POST(
    request({ avatar: undefined, expectedAvatarPath: user.avatarPath })
  );
  expect(guest.status).toBe(409);
  expect((await guest.json()).currentAvatarPath).toBe(null);
  expect(create).not.toHaveBeenCalled();

  const reviewBody = { avatar: undefined, expectedAvatarPath: user.avatarPath };
  expect((await POST(request(reviewBody, true))).status).toBe(201);
  const saved = create.mock.calls[0][1];
  assert.ok(saved);
  expect(saved.avatarPath).not.toBe(user.avatarPath);
  await localMedia.remove('avatars', user.avatarPath);
  expect(await localMedia.read('reviews', saved.avatarPath)).toStrictEqual(
    bytes
  );

  user.avatarPath = await localMedia.write('avatars', bytes);
  const account = request(
    {
      token: undefined,
      requestId: '12',
      avatar: undefined,
      expectedAvatarPath: user.avatarPath,
    },
    true
  );
  expect((await POST(account)).status).toBe(201);
  expect(createFromAccount).toHaveBeenCalledTimes(1);
});

test('a rejected review submission removes the unbound image', async () => {
  const { POST, create, directory } = await setup();
  create.mockImplementation(async () => false);
  expect((await POST(request())).status).toBe(409);
  expect(await readdir(join(directory, 'reviews'))).toStrictEqual([]);
});

test('account reviews require a session and a single submission source', async () => {
  const { POST, createFromAccount, create } = await setup();
  const accountReview = { token: undefined, requestId: '12' };
  expect((await POST(request({ requestId: '12' }, true))).status).toBe(400);
  expect((await POST(request(accountReview))).status).toBe(401);
  expect((await POST(request(accountReview, true))).status).toBe(201);
  const [requestId, review] = createFromAccount.mock.calls[0];
  expect(requestId).toBe(12);
  expect(review?.userId).toBe(7);
  expect(review?.publicationConsentDocumentId).toBe(publicationDocumentId);
  expect(createFromAccount).toHaveBeenCalledTimes(1);
  expect(create).not.toHaveBeenCalled();
});

test('an invitation retry confirms the saved review even if consent or photo has changed', async () => {
  const { POST, create, reviewRepository } = await setup();
  const submissionId = '746b39df-2405-4bd7-97a1-87f768f06d65';
  vi.spyOn(reviewRepository, 'hasSubmission').mockImplementation(
    async (
      id: string,
      source: Parameters<typeof reviewRepository.hasSubmission>[1]
    ) =>
      id === submissionId &&
      'token' in source &&
      source.token === invite &&
      create.mock.calls.length > 0
  );
  expect((await POST(request({ submissionId }))).status).toBe(201);
  expect(create.mock.calls[0][1]?.submissionId).toBe(submissionId);
  expect(
    (
      await POST(
        request({ submissionId, avatar: undefined, consentVersionId: '22' })
      )
    ).status
  ).toBe(201);
  expect(create).toHaveBeenCalledTimes(1);
});
