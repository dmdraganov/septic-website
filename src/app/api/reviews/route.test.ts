import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { NextRequest } from 'next/server';
import sharp from 'sharp';
import { reviewConsentVersion } from '@/modules/reviews/domain/review-consent';
import { getMediaConfig } from '@/shared/config/env-config';
import { localMedia } from '@/shared/infra/media/local-media';

const invite = 'a'.repeat(43);
const sessionToken = 'b'.repeat(43);
const publicationDocumentId = 27;
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAECAYAAACzzX7wAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEklEQVQImWP4b8yQhg8z0F4BAEcnMwHPZsFKAAAAAElFTkSuQmCC',
  'base64'
);

async function setup(t: TestContext) {
  process.env.DB_URL ??= 'postgres://unused';
  process.env.REDIS_HOST ??= 'localhost';
  process.env.REDIS_PORT ??= '6379';
  process.env.REDIS_PASSWORD ??= 'test-password';
  process.env.AI_API_KEY ??= 'test-key';
  process.env.AI_API_URL ??= 'https://provider.invalid/v1';
  const directory = await mkdtemp(join(tmpdir(), 'review-photos-'));
  const env = getMediaConfig();
  const previousDirectory = env.MEDIA_STORAGE_DIR;
  env.MEDIA_STORAGE_DIR = directory;
  t.after(() => {
    env.MEDIA_STORAGE_DIR = previousDirectory;
    return rm(directory, { recursive: true, force: true });
  });

  const { POST } = await import('./route');
  const { db } = await import('@/shared/infra/db/db');
  const { sessionRepository } =
    await import('@/modules/auth/infra/repositories/session.repo');
  const { reviewRepository } =
    await import('@/modules/reviews/infra/repositories/review.repo');
  t.mock.method(db.query.consentDocuments, 'findFirst', async () => ({
    id: 23,
  }));
  const { reviewPublicationDocumentRepository } =
    await import('@/modules/legal-documents/infra/repositories/review-publication-document.repo');
  const currentPublication = t.mock.method(
    reviewPublicationDocumentRepository,
    'findCurrent',
    async () => ({
      id: publicationDocumentId,
      text: 'Условия публикации',
      createdAt: new Date(),
      updatedAt: null,
      publishedAt: new Date(),
      publisherId: null,
    })
  );
  const user = { id: 7, authVersion: 1, avatarPath: null as string | null };
  t.mock.method(db.query.users, 'findFirst', async () => user);
  t.mock.method(db.query.reviews, 'findFirst', async () => undefined);
  t.mock.method(sessionRepository, 'findIdentity', async () => ({
    userId: user.id,
    authVersion: user.authVersion,
  }));
  const findInvite = t.mock.method(
    reviewRepository,
    'findInvite',
    async () => ({
      consumedAt: null,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      status: 'completed' as const,
      reviewId: null,
    })
  );
  const canReview = t.mock.method(
    reviewRepository,
    'canReview',
    async () => true
  );
  const create = t.mock.method(reviewRepository, 'create', async () => true);
  const createFromAccount = t.mock.method(
    reviewRepository,
    'createFromAccount',
    async () => true
  );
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

test('reviews use the signed-in account and ignore client-supplied ownership', async (t) => {
  const { POST, create } = await setup(t);
  assert.equal((await POST(request({}, true))).status, 201);
  assert.equal((await POST(request())).status, 201);

  const [token, review] = create.mock.calls[0].arguments;
  const [, guestReview] = create.mock.calls[1].arguments;
  assert.ok(review);
  assert.ok(guestReview);
  assert.equal(token, invite);
  assert.equal(review.name, 'Анна');
  assert.equal(review.userId, 7);
  assert.equal(review.consentDocumentId, 23);
  const bytes = await localMedia.read('reviews', review.avatarPath);
  assert.ok(bytes);
  assert.equal((await sharp(bytes).metadata()).format, 'webp');
  assert.equal(guestReview.userId, null);
});

test('both review sources require publication consent before saving the review', async (t) => {
  const { POST, create, createFromAccount, directory } = await setup(t);
  for (const [source, signedIn] of [
    [{}, false],
    [{ token: undefined, requestId: '12' }, true],
  ] as const) {
    for (const publicationConsent of [undefined, 'false']) {
      const response = await POST(
        request({ ...source, publicationConsent }, signedIn)
      );
      assert.equal(response.status, 400);
      assert.equal(
        (await response.json()).error,
        'Дайте согласие на публикацию отзыва'
      );
    }
  }
  assert.equal(create.mock.callCount(), 0);
  assert.equal(createFromAccount.mock.callCount(), 0);
  assert.deepEqual(await readdir(directory), []);
});

test('publication consent is bound to the current document revision', async (t) => {
  const { POST, create } = await setup(t);
  const stale = await POST(request({ publicationConsentDocumentId: '26' }));
  assert.equal(stale.status, 409);
  assert.equal(
    (await stale.json()).currentPublicationConsentDocumentId,
    publicationDocumentId
  );
  assert.equal(create.mock.callCount(), 0);

  assert.equal((await POST(request())).status, 201);
  const [, review] = create.mock.calls[0].arguments;
  assert.ok(review?.publicationConsentAt instanceof Date);
  assert.equal(review.publicationConsentVersion, reviewConsentVersion);
  assert.equal(review.publicationConsentDocumentId, publicationDocumentId);
  assert.deepEqual(review.publicationConsent, {
    author: {
      fullName: 'Анна Иванова',
      email: 'anna@example.test',
      showName: true,
      showPhoto: true,
      conditions: '',
    },
  });
});

test('a missing publication document blocks submission without writing a photo', async (t) => {
  const { POST, create, directory, currentPublication } = await setup(t);
  currentPublication.mock.mockImplementation(async () => undefined);
  const response = await POST(request());
  assert.equal(response.status, 503);
  assert.equal(
    (await response.json()).currentPublicationConsentDocumentId,
    null
  );
  assert.equal(create.mock.callCount(), 0);
  assert.deepEqual(await readdir(directory), []);
});

test('obsolete publication choices cannot be converted into standard consent', async (t) => {
  const { POST, create } = await setup(t);
  const response = await POST(
    request({ publicationShowPhoto: 'false', publicationRestrictReuse: 'true' })
  );
  assert.equal(response.status, 409);
  assert.equal(create.mock.callCount(), 0);
});

test('invalid invitations, oversized photos and stale consent cannot consume an invitation', async (t) => {
  const { POST, create } = await setup(t);
  assert.equal((await POST(request({ token: 'demo' }))).status, 400);
  const avatar = new File([new Uint8Array(3 * 1024 * 1024)], 'photo.png', {
    type: 'image/png',
  });
  assert.equal((await POST(request({ avatar }))).status, 413);
  const stale = await POST(request({ consentVersionId: '22' }));
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).currentConsentVersionId, 23);
  assert.equal(create.mock.callCount(), 0);
});

test('unavailable reviews are rejected before an image is processed', async (t) => {
  const { POST, findInvite, canReview, create, createFromAccount, directory } =
    await setup(t);
  findInvite.mock.mockImplementation(async () => ({
    consumedAt: new Date(),
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    status: 'completed' as const,
    reviewId: null,
  }));
  canReview.mock.mockImplementation(async () => false);
  const avatar = new File(['invalid image'], 'photo.png', {
    type: 'image/png',
  });
  assert.equal((await POST(request({ avatar }))).status, 409);
  assert.equal(
    (await POST(request({ token: undefined, requestId: '12', avatar }, true)))
      .status,
    409
  );
  assert.equal(create.mock.callCount(), 0);
  assert.equal(createFromAccount.mock.callCount(), 0);
  assert.deepEqual(await readdir(directory), []);
});

test('reviews copy the session avatar and reject a stale or foreign preview path', async (t) => {
  const { POST, create, createFromAccount, user } = await setup(t);
  const bytes = await sharp(png).webp().toBuffer();
  const previousPath = await localMedia.write('avatars', bytes);
  user.avatarPath = await localMedia.write('avatars', bytes);
  const stale = await POST(
    request({ avatar: undefined, expectedAvatarPath: previousPath }, true)
  );
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).currentAvatarPath, user.avatarPath);
  const guest = await POST(
    request({ avatar: undefined, expectedAvatarPath: user.avatarPath })
  );
  assert.equal(guest.status, 409);
  assert.equal((await guest.json()).currentAvatarPath, null);
  assert.equal(create.mock.callCount(), 0);

  const reviewBody = { avatar: undefined, expectedAvatarPath: user.avatarPath };
  assert.equal((await POST(request(reviewBody, true))).status, 201);
  const saved = create.mock.calls[0].arguments[1];
  assert.ok(saved);
  assert.notEqual(saved.avatarPath, user.avatarPath);
  await localMedia.remove('avatars', user.avatarPath);
  assert.deepEqual(await localMedia.read('reviews', saved.avatarPath), bytes);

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
  assert.equal((await POST(account)).status, 201);
  assert.equal(createFromAccount.mock.callCount(), 1);
});

test('a rejected review submission removes the unbound image', async (t) => {
  const { POST, create, directory } = await setup(t);
  create.mock.mockImplementation(async () => false);
  assert.equal((await POST(request())).status, 409);
  assert.deepEqual(await readdir(join(directory, 'reviews')), []);
});

test('account reviews require a session and a single submission source', async (t) => {
  const { POST, createFromAccount, create } = await setup(t);
  const accountReview = { token: undefined, requestId: '12' };
  assert.equal((await POST(request({ requestId: '12' }, true))).status, 400);
  assert.equal((await POST(request(accountReview))).status, 401);
  assert.equal((await POST(request(accountReview, true))).status, 201);
  const [requestId, review] = createFromAccount.mock.calls[0].arguments;
  assert.equal(requestId, 12);
  assert.equal(review?.userId, 7);
  assert.equal(review?.publicationConsentDocumentId, publicationDocumentId);
  assert.equal(createFromAccount.mock.callCount(), 1);
  assert.equal(create.mock.callCount(), 0);
});

test('an invitation retry confirms the saved review even if consent or photo has changed', async (t) => {
  const { POST, create, reviewRepository } = await setup(t);
  const submissionId = '746b39df-2405-4bd7-97a1-87f768f06d65';
  t.mock.method(
    reviewRepository,
    'hasSubmission',
    async (
      id: string,
      source: Parameters<typeof reviewRepository.hasSubmission>[1]
    ) =>
      id === submissionId &&
      'token' in source &&
      source.token === invite &&
      create.mock.callCount() > 0
  );
  assert.equal((await POST(request({ submissionId }))).status, 201);
  assert.equal(create.mock.calls[0].arguments[1]?.submissionId, submissionId);
  assert.equal(
    (
      await POST(
        request({ submissionId, avatar: undefined, consentVersionId: '22' })
      )
    ).status,
    201
  );
  assert.equal(create.mock.callCount(), 1);
});
