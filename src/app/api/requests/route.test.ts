import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { NextRequest } from 'next/server';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';

const input = {
  name: ' Александр ',
  phone: '+7 999 123 45 67',
  locality: ' Истра ',
  topicId: 17,
  productId: null,
  text: ' Дом для семьи ',
  consent: true,
  consentVersionId: 23,
};

async function setup(t: TestContext) {
  process.env.DB_URL ??= 'postgres://unused';
  process.env.REDIS_HOST ??= 'localhost';
  process.env.REDIS_PORT ??= '6379';
  process.env.REDIS_PASSWORD ??= 'test-password';
  process.env.AI_API_KEY ??= 'test-key';
  process.env.AI_API_URL ??= 'https://provider.invalid/v1';
  const { POST } = await import('./route');
  const { requestController } =
    await import('@/modules/requests/presentation/controllers/request.controller');
  const { requestTopicController } =
    await import('@/modules/requests/presentation/controllers/request-topic.controller');
  const { productCatalogController } =
    await import('@/modules/products/presentation/controllers/catalog.contoller');
  const { db } = await import('@/shared/infra/db/db');
  t.mock.method(requestTopicController, 'getAll', async () => [
    { id: 17, code: REQUEST_TOPICS.selection, name: 'Подбор септика' },
  ]);
  t.mock.method(productCatalogController, 'getAllProducts', async () => []);
  const consentDocuments = db.query.consentDocuments;
  t.mock.method(consentDocuments, 'findFirst', async () => ({ id: 23 }));
  const create = t.mock.method(requestController, 'create', async () => [
    { id: 42 },
  ]);
  return {
    POST,
    create,
    requestController,
    requestTopicController,
    productCatalogController,
    consentDocuments,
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

test('the API passes backend field names to the controller, ignoring forged request IDs and status', async (t) => {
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
});

test('the API rejects malformed JSON, missing consent and values that exceed database limits before creation', async (t) => {
  const { POST, create } = await setup(t);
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
  assert.deepEqual(session.mock.calls[0].arguments, [token]);
  assert.equal(create.mock.calls[0].arguments[0]?.userId, 7);
});

test('unavailable topics and models cannot be saved', async (t) => {
  const { POST, create } = await setup(t);
  assert.equal((await POST(request({ ...input, productId: 999 }))).status, 400);
  assert.equal((await POST(request({ ...input, topicId: 999 }))).status, 400);
  assert.equal(create.mock.callCount(), 0);
});

test('a selected catalog model is saved by ID', async (t) => {
  const { POST, create, productCatalogController } = await setup(t);
  t.mock.method(productCatalogController, 'getAllProducts', async () => [
    { id: 31, name: 'Септима 5' },
  ]);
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
  const { POST, requestController } = await setup(t);
  t.mock.method(requestController, 'create', async () => {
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
