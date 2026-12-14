import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mock, test, type TestContext } from 'node:test';
import { NextRequest } from 'next/server';

process.env.TRUSTED_CLIENT_IP_HEADER = 'x-test-client-ip';
const redis = createRequire(import.meta.url)('redis') as typeof import('redis');
const evaluateLimit: (
  script: string,
  options: { keys: string[] }
) => Promise<number> = async () => 0;
const redisClient = { isReady: true, on: () => {}, eval: evaluateLimit };
mock.method(redis, 'createClient', () => redisClient);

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

async function setup(t: TestContext) {
  process.env.DB_URL ??= 'postgres://unused';
  process.env.REDIS_HOST ??= 'localhost';
  process.env.REDIS_PORT ??= '6379';
  process.env.REDIS_PASSWORD ??= 'test-password';
  process.env.AI_API_KEY ??= 'test-key';
  process.env.AI_API_URL ??= 'https://provider.invalid/v1';
  const rateLimit = t.mock.method(redisClient, 'eval', evaluateLimit);
  const { POST } = await import('./route');
  const { productCatalogRepository } =
    await import('@/modules/products/infra/product-catalog.repo');
  const { requestTopicRepository } =
    await import('@/modules/requests/infra/repositories/topic.repo');
  const { db } = await import('@/shared/infra/db/db');
  const { RequestRepository } =
    await import('@/modules/requests/infra/repositories/request.repo');
  t.mock.method(
    db,
    'transaction',
    async (run: Parameters<typeof db.transaction>[0]) => run(db as never)
  );
  t.mock.method(db, 'execute', async () => ({ rows: [] }));
  const findSubmission = t.mock.method(
    RequestRepository.prototype,
    'findPublicSubmission',
    async () => undefined
  );
  t.mock.method(
    requestTopicRepository,
    'findForSubmission',
    async (_tx: unknown, id: number) => (id === 17 ? { id } : undefined)
  );
  t.mock.method(
    productCatalogRepository,
    'findForSubmission',
    async () => undefined
  );
  const consentDocuments = db.query.consentDocuments;
  t.mock.method(consentDocuments, 'findFirst', async () => ({ id: 23 }));
  const create = t.mock.method(
    RequestRepository.prototype,
    'insertWithHistory',
    async () => ({ id: 42 })
  );
  return {
    POST,
    create,
    productCatalogRepository,
    consentDocuments,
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

test('the API saves validated backend fields, ignoring forged request IDs and status', async (t) => {
  const { POST, create } = await setup(t);
  const response = await POST(
    request({
      ...input,
      id: 999,
      userId: 999,
      status: 'completed',
      consentDocumentId: 999,
    })
  );
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { id: 42 });
  assert.deepEqual(create.mock.calls[0].arguments[0], {
    name: 'Александр',
    phone: input.phone,
    locality: 'Истра',
    topicId: 17,
    productId: null,
    text: 'Дом для семьи',
    consentDocumentId: 23,
    userId: null,
  });
  const submissionOptions = create.mock.calls[0].arguments[1];
  assert.ok(submissionOptions && 'publicSubmission' in submissionOptions);
  assert.equal(submissionOptions.publicSubmission.id, input.submissionId);
});

test('the API rejects malformed JSON, missing submission ID or consent, and values that exceed database limits', async (t) => {
  const { POST, create, findSubmission } = await setup(t);
  assert.equal(
    (
      await POST(
        new NextRequest('http://localhost/api/requests', {
          method: 'POST',
          body: '{',
        })
      )
    ).status,
    400
  );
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
    assert.equal((await POST(request({ ...input, ...invalid }))).status, 400);
  assert.equal(create.mock.callCount(), 0);
  assert.equal(findSubmission.mock.callCount(), 0);
});

test('a request is linked to the account from the session cookie', async (t) => {
  const { POST, create } = await setup(t);
  const { sessionRepository } =
    await import('@/modules/auth/infra/repositories/session.repo');
  const { db } = await import('@/shared/infra/db/db');
  const token = 'a'.repeat(43);
  const session = t.mock.method(
    sessionRepository,
    'findIdentity',
    async () => ({
      userId: 7,
      authVersion: 1,
    })
  );
  t.mock.method(db.query.users, 'findFirst', async () => ({
    id: 7,
    authVersion: 1,
  }));

  const response = await POST(request({ ...input, userId: 999 }, token));
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { id: 42, inAccount: true });
  assert.deepEqual(session.mock.calls[0].arguments, [token]);
  assert.equal(create.mock.calls[0].arguments[0]?.userId, 7);
});

test('the API rejects excess traffic before reading the body or using the database', async (t) => {
  const { POST, rateLimit, findSubmission } = await setup(t);
  rateLimit.mock.mockImplementation(async () => 2_500);
  const incoming = request(input);
  incoming.headers.set('x-test-client-ip', '192.0.2.8');
  const response = await POST(incoming);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('Retry-After'), '3');
  assert.equal(incoming.bodyUsed, false);
  assert.equal(findSubmission.mock.callCount(), 0);
  const [, { keys }] = rateLimit.mock.calls[0].arguments;
  assert.deepEqual(
    keys.map((key) => key.replace(/:[a-f0-9]{64}$/, '')),
    ['requests:submit:global', 'requests:submit:ip']
  );
});

test('the API rejects oversized bodies before parsing or writing a request', async (t) => {
  const { POST, findSubmission } = await setup(t);
  const incoming = request({ ...input, unused: 'x'.repeat(8 * 1024) });
  assert.equal(incoming.headers.get('Content-Length'), null);
  assert.equal((await POST(incoming)).status, 413);
  assert.equal(findSubmission.mock.callCount(), 0);
});

test('the API returns a timeout when the body deadline expires', async (t) => {
  const { POST, findSubmission } = await setup(t);
  t.mock.method(AbortSignal, 'timeout', () => AbortSignal.abort());
  assert.equal((await POST(request(input))).status, 408);
  assert.equal(findSubmission.mock.callCount(), 0);
});

test('a session store outage keeps a signed-in submission retryable', async (t) => {
  const { POST, create, findSubmission } = await setup(t);
  const { sessionRepository } =
    await import('@/modules/auth/infra/repositories/session.repo');
  t.mock.method(sessionRepository, 'findIdentity', async () => {
    throw Object.assign(new Error('Redis unavailable'), {
      code: 'ECONNREFUSED',
    });
  });
  const response = await POST(request(input, 'a'.repeat(43)));
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, 'SESSION_UNAVAILABLE');
  assert.ok(response.headers.get('X-Request-Id'));
  assert.equal(create.mock.callCount(), 0);
  assert.equal(findSubmission.mock.callCount(), 0);
});

test('unavailable topics and models cannot be saved', async (t) => {
  const { POST, create } = await setup(t);
  assert.equal((await POST(request({ ...input, productId: 999 }))).status, 400);
  assert.equal((await POST(request({ ...input, topicId: 999 }))).status, 400);
  assert.equal(
    (await POST(request({ ...input, topicId: 2_147_483_648 }))).status,
    400
  );
  assert.equal(
    (await POST(request({ ...input, productId: 2_147_483_648 }))).status,
    400
  );
  assert.equal(create.mock.callCount(), 0);
});

test('a selected catalog model is saved by ID', async (t) => {
  const { POST, create, productCatalogRepository } = await setup(t);
  t.mock.method(productCatalogRepository, 'findForSubmission', async () => ({
    id: 31,
  }));
  const response = await POST(request({ ...input, productId: 31, text: '' }));
  assert.equal(response.status, 201);
  assert.equal(create.mock.calls[0].arguments[0]?.productId, 31);
  assert.equal(create.mock.calls[0].arguments[0]?.text, null);
});

test('a missing seeded consent document prevents creation', async (t) => {
  const { POST, create, consentDocuments } = await setup(t);
  t.mock.method(consentDocuments, 'findFirst', async () => undefined);
  assert.equal((await POST(request(input))).status, 503);
  assert.equal(create.mock.callCount(), 0);
});

test('a database error never produces a success response', async (t) => {
  const { POST } = await setup(t);
  const { db } = await import('@/shared/infra/db/db');
  t.mock.method(db, 'transaction', async () => {
    throw new Error('Database unavailable');
  });
  t.mock.method(console, 'error', () => {});
  assert.equal((await POST(request(input))).status, 503);
});

test('a stale consent version is rejected until confirmed again', async (t) => {
  const { POST, create, consentDocuments } = await setup(t);
  t.mock.method(consentDocuments, 'findFirst', async () => ({ id: 24 }));

  const stale = await POST(request(input));
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).currentConsentVersionId, 24);
  assert.equal(create.mock.callCount(), 0);

  const current = await POST(request({ ...input, consentVersionId: 24 }));
  assert.equal(current.status, 201);
  assert.equal(create.mock.calls[0].arguments[0]?.consentDocumentId, 24);
});
