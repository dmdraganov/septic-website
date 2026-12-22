import { assert, expect, test, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { DbClient } from '@/shared/infra/db/db';
import {
  consentDocument,
  signedInUser,
} from '@/shared/infra/testing/database-fixtures';

// The workflows handle missing SELECT rows even though the repositories infer a row type.
type SubmissionLookup = {
  findForSubmission(
    tx: DbClient,
    id: number
  ): Promise<{ id: number } | undefined>;
};

const evaluateLimit: (
  script: string,
  options: { keys: string[] }
) => Promise<number> = async () => 0;
const redisClient = { isReady: true, on: () => {}, eval: evaluateLimit };
vi.mock('redis', () => ({ createClient: () => redisClient }));

const input = {
  name: ' Александр ',
  phone: '+7 999 123 45 67',
  locality: ' Истра ',
  topicId: 17,
  productId: null,
  text: ' Дом для семьи ',
  consent: true,
  consentVersionId: 23,
  submissionId: '746b39df-2405-4bd7-97a1-87f768f06d65',
};

async function setup() {
  vi.stubEnv('TRUSTED_CLIENT_IP_HEADER', 'x-test-client-ip');
  const rateLimit = vi
    .spyOn(redisClient, 'eval')
    .mockImplementation(evaluateLimit);
  const { POST } = await import('./route');
  const { productCatalogRepository } =
    await import('@/modules/products/infra/product-catalog.repo');
  const { requestTopicRepository } =
    await import('@/modules/requests/infra/repositories/topic.repo');
  const { db } = await import('@/shared/infra/db/db');
  const { RequestRepository } =
    await import('@/modules/requests/infra/repositories/request.repo');
  const transactionBoundary: {
    transaction(run: (tx: DbClient) => Promise<unknown>): Promise<unknown>;
  } = db;
  const transaction = vi
    .spyOn(transactionBoundary, 'transaction')
    .mockImplementation((run) => run(db));
  vi.spyOn(db, 'execute').mockResolvedValue({
    command: 'LOCK',
    rowCount: null,
    oid: 0,
    fields: [],
    rows: [],
  });
  const findSubmission = vi
    .spyOn(RequestRepository.prototype, 'findPublicSubmission')
    .mockImplementation(async () => undefined);
  const topicLookup: SubmissionLookup = requestTopicRepository;
  const productLookup: SubmissionLookup = productCatalogRepository;
  vi.spyOn(topicLookup, 'findForSubmission').mockImplementation(
    async (_tx, id) => (id === 17 ? { id } : undefined)
  );
  const findProduct = vi
    .spyOn(productLookup, 'findForSubmission')
    .mockResolvedValue(undefined);
  const findConsent = vi
    .spyOn(db.query.consentDocuments, 'findFirst')
    .mockResolvedValue(consentDocument(23));
  const create = vi
    .spyOn(RequestRepository.prototype, 'insertWithHistory')
    .mockImplementation(async () => ({ id: 42 }));
  return {
    POST,
    create,
    transaction,
    findProduct,
    findConsent,
    findSubmission,
    rateLimit,
  };
}

function request(body: unknown, token?: string) {
  const request = new NextRequest('http://localhost/api/requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (token) request.cookies.set('session', token);
  return request;
}

test('the API saves validated backend fields, ignoring forged request IDs and status', async () => {
  const { POST, create } = await setup();
  const response = await POST(
    request({
      ...input,
      id: 999,
      userId: 999,
      status: 'completed',
      consentDocumentId: 999,
    })
  );
  expect(response.status).toBe(201);
  expect(await response.json()).toStrictEqual({ id: 42 });
  expect(create.mock.calls[0][0]).toStrictEqual({
    name: 'Александр',
    phone: input.phone,
    locality: 'Истра',
    topicId: 17,
    productId: null,
    text: 'Дом для семьи',
    consentDocumentId: 23,
    userId: null,
  });
  const submissionOptions = create.mock.calls[0][1];
  assert.ok(submissionOptions && 'publicSubmission' in submissionOptions);
  expect(submissionOptions.publicSubmission.id).toBe(input.submissionId);
});

test('the API rejects malformed JSON, missing submission ID or consent, and values that exceed database limits', async () => {
  const { POST, create, findSubmission } = await setup();
  expect(
    (
      await POST(
        new NextRequest('http://localhost/api/requests', {
          method: 'POST',
          body: '{',
        })
      )
    ).status
  ).toBe(400);
  for (const invalid of [
    { submissionId: undefined },
    { submissionId: 'invalid' },
    { consent: false },
    { consentVersionId: undefined },
    { consentVersionId: 0 },
    { phone: 'abc' },
    { name: 'а'.repeat(101) },
    { locality: 'а'.repeat(51) },
    { text: 'а'.repeat(256) },
    { topicId: 'Монтаж' },
    { topicId: 0 },
    { productId: '31' },
  ])
    expect((await POST(request({ ...input, ...invalid }))).status).toBe(400);
  expect(create).not.toHaveBeenCalled();
  expect(findSubmission).not.toHaveBeenCalled();
});

test('a request is linked to the account from the session cookie', async () => {
  const { POST, create } = await setup();
  const { sessionRepository } =
    await import('@/modules/auth/infra/repositories/session.repo');
  const { db } = await import('@/shared/infra/db/db');
  const token = 'a'.repeat(43);
  const session = vi
    .spyOn(sessionRepository, 'findIdentity')
    .mockImplementation(async () => ({
      userId: 7,
      authVersion: 1,
    }));
  vi.spyOn(db.query.users, 'findFirst').mockResolvedValue(signedInUser(7));

  const response = await POST(request({ ...input, userId: 999 }, token));
  expect(response.status).toBe(201);
  expect(await response.json()).toStrictEqual({ id: 42, inAccount: true });
  expect(session.mock.calls[0]).toStrictEqual([token]);
  expect(create.mock.calls[0][0]?.userId).toBe(7);
});

test('the API rejects excess traffic before reading the body or using the database', async () => {
  const { POST, rateLimit, findSubmission } = await setup();
  rateLimit.mockImplementation(async () => 2_500);
  const incoming = request(input);
  incoming.headers.set('x-test-client-ip', '192.0.2.8');
  const response = await POST(incoming);
  expect(response.status).toBe(429);
  expect(response.headers.get('Retry-After')).toBe('3');
  expect(incoming.bodyUsed).toBe(false);
  expect(findSubmission).not.toHaveBeenCalled();
  const [, { keys }] = rateLimit.mock.calls[0];
  expect(keys.map((key) => key.replace(/:[a-f0-9]{64}$/, ''))).toStrictEqual([
    'requests:submit:global',
    'requests:submit:ip',
  ]);
});

test('the API rejects oversized bodies before parsing or writing a request', async () => {
  const { POST, findSubmission } = await setup();
  const incoming = request({ ...input, unused: 'x'.repeat(8 * 1024) });
  expect(incoming.headers.get('Content-Length')).toBe(null);
  expect((await POST(incoming)).status).toBe(413);
  expect(findSubmission).not.toHaveBeenCalled();
});

test('the API returns a timeout when the body deadline expires', async () => {
  const { POST, findSubmission } = await setup();
  vi.spyOn(AbortSignal, 'timeout').mockImplementation(() =>
    AbortSignal.abort()
  );
  expect((await POST(request(input))).status).toBe(408);
  expect(findSubmission).not.toHaveBeenCalled();
});

test('a session store outage keeps a signed-in submission retryable', async () => {
  const { POST, create, findSubmission } = await setup();
  const { sessionRepository } =
    await import('@/modules/auth/infra/repositories/session.repo');
  vi.spyOn(sessionRepository, 'findIdentity').mockImplementation(async () => {
    throw Object.assign(new Error('Redis unavailable'), {
      code: 'ECONNREFUSED',
    });
  });
  const response = await POST(request(input, 'a'.repeat(43)));
  expect(response.status).toBe(503);
  expect((await response.json()).code).toBe('SESSION_UNAVAILABLE');
  assert.ok(response.headers.get('X-Request-Id'));
  expect(create).not.toHaveBeenCalled();
  expect(findSubmission).not.toHaveBeenCalled();
});

test('unavailable topics and models cannot be saved', async () => {
  const { POST, create } = await setup();
  expect((await POST(request({ ...input, productId: 999 }))).status).toBe(400);
  expect((await POST(request({ ...input, topicId: 999 }))).status).toBe(400);
  expect(
    (await POST(request({ ...input, topicId: 2_147_483_648 }))).status
  ).toBe(400);
  expect(
    (await POST(request({ ...input, productId: 2_147_483_648 }))).status
  ).toBe(400);
  expect(create).not.toHaveBeenCalled();
});

test('a selected catalog model is saved by ID', async () => {
  const { POST, create, findProduct } = await setup();
  findProduct.mockResolvedValue({ id: 31 });
  const response = await POST(request({ ...input, productId: 31, text: '' }));
  expect(response.status).toBe(201);
  expect(create.mock.calls[0][0]?.productId).toBe(31);
  expect(create.mock.calls[0][0]?.text).toBe(null);
});

test('a missing seeded consent document prevents creation', async () => {
  const { POST, create, findConsent } = await setup();
  findConsent.mockResolvedValue(undefined);
  expect((await POST(request(input))).status).toBe(503);
  expect(create).not.toHaveBeenCalled();
});

test('a database error never produces a success response', async () => {
  const { POST, transaction } = await setup();
  transaction.mockRejectedValueOnce(new Error('Database unavailable'));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect((await POST(request(input))).status).toBe(503);
});

test('a stale consent version is rejected until confirmed again', async () => {
  const { POST, create, findConsent } = await setup();
  findConsent.mockResolvedValue(consentDocument(24));

  const stale = await POST(request(input));
  expect(stale.status).toBe(409);
  expect((await stale.json()).currentConsentVersionId).toBe(24);
  expect(create).not.toHaveBeenCalled();

  const current = await POST(request({ ...input, consentVersionId: 24 }));
  expect(current.status).toBe(201);
  expect(create.mock.calls[0][0]?.consentDocumentId).toBe(24);
});
