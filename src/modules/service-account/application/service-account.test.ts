import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { NextRequest } from 'next/server';
import { Client } from 'pg';
import sharp from 'sharp';

const testDb = process.env.SERVICE_TEST_DB_URL;

test(
  'request workflow and review ownership with PostgreSQL',
  { skip: !testDb },
  async (t) => {
    assert.ok(testDb);
    const schema = `service_test_${randomUUID().replaceAll('-', '')}`;
    const admin = new Client({ connectionString: testDb });
    await admin.connect();
    await admin.query(`CREATE SCHEMA "${schema}"`);
    t.after(async () => {
      await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
      await admin.end();
    });
    const url = new URL(testDb);
    url.searchParams.set('options', `-csearch_path=${schema},public`);
    Object.assign(process.env, {
      DB_URL: url.href,
      REDIS_HOST: 'localhost',
      REDIS_PORT: '6379',
      REDIS_PASSWORD: 'test',
      AI_API_KEY: 'test',
      AI_API_URL: 'https://provider.invalid/v1',
    });
    const redis = createRequire(import.meta.url)(
      'redis'
    ) as typeof import('redis');
    t.mock.method(redis, 'createClient', () => ({
      isReady: true,
      on: () => {},
      eval: async () => 0,
    }));

    const { db } = await import('@/shared/infra/db/db');
    const { sessionRepository } =
      await import('@/modules/auth/infra/repositories/session.repo');
    const { reviewRepository } =
      await import('@/modules/reviews/infra/repositories/review.repo');
    const { getReviewInviteState } =
      await import('@/modules/reviews/application/get-review-invite-state');
    const {
      getClientRequests,
      getClientRequestHistory,
      getClientRequestSummary,
      getClientReviews,
    } = await import('../infra/client-account.queries');
    const { moscowDate } = await import('../domain/service-account');
    const { officeDashboard } =
      await import('../infra/office/dashboard.queries');
    const {
      requestOverview,
      requestList,
      findOpenRequestsByPhone,
      manualRequestClient,
    } = await import('../infra/office/requests.queries');
    const { executeOfficeCommand } = await import('./office-commands');
    const { issueReviewInvite, manageReview } =
      await import('@/modules/reviews/application/review-publication');
    const sql = db.$client.query.bind(db.$client);
    t.after(async () => db.$client.end());

    await migrate(db, {
      migrationsFolder: fileURLToPath(
        new URL('../../../../drizzle/', import.meta.url)
      ),
      migrationsSchema: schema,
    });

    const { seedRoles } =
      await import('../../../../scripts/seed/tasks/seed-roles');
    await seedRoles(db);

    await sql(`
    INSERT INTO users(name, email, phone, email_verified_at, password_hash, role_id)
      SELECT 'Клиент', 'client@example.test', '+7 999 123 45 67', now(), 'test', id FROM roles WHERE name = 'user';
    INSERT INTO users(name, email, phone, email_verified_at, password_hash, role_id)
      SELECT 'Другой клиент', 'other@example.test', '+7 999 123 45 68', now(), 'test', id FROM roles WHERE name = 'user';
    INSERT INTO users(name, email, phone, email_verified_at, password_hash, role_id)
      SELECT 'Менеджер', 'manager@example.test', '+7 999 123 45 69', now(), 'test', id FROM roles WHERE name = 'manager';
    INSERT INTO users(name, email, phone, email_verified_at, password_hash, role_id)
      SELECT 'Администратор', 'admin@example.test', '+7 999 123 45 60', now(), 'test', id FROM roles WHERE name = 'admin';
    INSERT INTO consent_documents(text, published_at) VALUES ('Test consent', now());
    INSERT INTO request_topics(name, code) VALUES ('Покупка','purchase'), ('Обслуживание','maintenance');
    INSERT INTO products(name, price, slug, height_mm, width_mm, length_mm, users_min, users_max, weight_kg,
      performance_m_3_per_day, peak_flow_l, energy_consumption_kwt_per_day, depth_inflow_cm, published_at)
      VALUES ('ТАНОС 5', 10000, 'test-model', 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, now());
    INSERT INTO requests(user_id, name, phone, topic_id, locality, consent_document_id, status)
      VALUES (1,'Клиент','+7 999 123 45 67',1,'Истра',1,'new'),
        (NULL,'Гость','+7 999 123 45 67',1,'Истра',1,'new'),
        (1,'Клиент','+7 999 123 45 67',2,'Истра',1,'cancelled');
  `);
    await t.test(
      'first publication binds an empty baseline, checks role and replays only the same snapshot',
      async () => {
        const {
          getOfficeDocumentSource,
          getOfficeDocumentRevision,
          listOfficeDocumentSummaries,
          publishOfficeDocument,
        } =
          await import('@/modules/legal-documents/application/office-documents');
        const { LegalDocumentRepository } =
          await import('@/modules/legal-documents/infra/repositories/legal-document.repo');
        const documents = new LegalDocumentRepository(db, 'privacy');
        const actor = { id: 4, authVersion: 0 };
        const first = await documents.createDraft('Первая редакция');
        const second = await documents.createDraft('Другой черновик');
        const snapshot = await getOfficeDocumentRevision('privacy', first.id);
        assert.equal(snapshot.currentId, null);
        assert.deepEqual(await getOfficeDocumentSource('privacy'), {
          id: null,
          text: '',
        });
        const summaries = await listOfficeDocumentSummaries();
        assert.equal(summaries.length, 3);
        assert.deepEqual(
          summaries.find((row) => row.kind === 'privacy'),
          {
            kind: 'privacy',
            current: undefined,
            drafts: [second.id, first.id],
          }
        );
        const key = randomUUID();
        const publish = (user = actor) =>
          publishOfficeDocument(
            user,
            'privacy',
            snapshot.id,
            snapshot.text,
            false,
            key,
            snapshot.currentId
          );
        await assert.rejects(publish({ id: 3, authVersion: 0 }), {
          code: 'forbidden',
        });
        const [published, replay] = await Promise.all([publish(), publish()]);
        assert.equal(published.id, first.id);
        assert.deepEqual(published, replay);
        await assert.rejects(
          publishOfficeDocument(
            actor,
            'privacy',
            second.id,
            second.text,
            false,
            randomUUID(),
            null
          ),
          { reload: true }
        );
        assert.equal((await documents.find(second.id)).publishedAt, null);
        assert.deepEqual(await getOfficeDocumentSource('privacy'), {
          id: first.id,
          text: first.text,
        });
        const current = (await listOfficeDocumentSummaries()).find(
          (row) => row.kind === 'privacy'
        )?.current;
        assert.deepEqual(current, {
          id: first.id,
          publishedAt: published.publishedAt,
        });
        await documents.deleteDraft(second.id, second.text);
      }
    );
    const { seedLegalDocuments } =
      await import('../../../../scripts/seed/tasks/seed-legal-documents');
    await db.transaction((tx) => seedLegalDocuments(tx));
    const { getCurrentReviewPublicationDocument } =
      await import('@/modules/legal-documents/application/read-legal-documents');
    const initialPublicationDocument =
      await getCurrentReviewPublicationDocument();
    assert.equal(initialPublicationDocument?.id, 1);
    assert.match(
      initialPublicationDocument?.text ?? '',
      /Что будет опубликовано/
    );
    const actor = 'a'.repeat(43);
    const customer = 'c'.repeat(43);
    const adminToken = 'd'.repeat(43);
    t.mock.method(sessionRepository, 'findIdentity', async (token: string) => {
      if (token === actor) return { userId: 3, authVersion: 0 };
      if (token === adminToken) return { userId: 4, authVersion: 0 };
      if (token === customer) return { userId: 1, authVersion: 0 };
      return null;
    });
    const { requireRole } =
      await import('@/modules/auth/application/require-role');
    const adminActor = await requireRole(adminToken, ['admin']);

    await t.test('manual intake loads only client name and phone', async () => {
      assert.deepEqual(await manualRequestClient(1), {
        name: 'Клиент',
        phone: '+7 999 123 45 67',
      });
      assert.equal(await manualRequestClient(3), null);
      assert.equal(await manualRequestClient(4), null);
      assert.equal(await manualRequestClient(99999), null);
    });

    await assert.rejects(
      executeOfficeCommand(customer, {
        operation: 'manualRequest',
        key: randomUUID(),
        name: 'Клиент',
        phone: '+79991234567',
        source: 'phone',
        topicId: 2,
        locality: 'Истра',
        address: '',
        text: '',
        evidence: 'Подтверждено по телефону',
        consentVersionId: 1,
        consentAt: '2026-11-18T12:00',
      }),
      { code: 'forbidden' }
    );

    const purchase = {
      operation: 'finish',
      key: randomUUID(),
      requestId: 1,
      productId: 1,
      outcome: 'Подтверждена покупка',
      performedOn: moscowDate(),
    } as const;
    await assert.rejects(executeOfficeCommand(customer, purchase), {
      code: 'forbidden',
    });
    assert.deepEqual(await executeOfficeCommand(actor, purchase), { id: 1 });
    assert.deepEqual(await executeOfficeCommand(actor, purchase), {
      id: 1,
      replayed: true,
    });
    assert.deepEqual(await getClientRequests(2), []);
    assert.equal(await reviewRepository.canReview(3, 1), false);

    const [{ id: requestId }] = (
      await sql(`
      insert into requests (user_id, name, phone, topic_id, locality, consent_document_id, product_id)
      values (1, 'Клиент', '+79991234567', 2, 'Истра', 1, 1) returning id
    `)
    ).rows;
    await executeOfficeCommand(actor, {
      operation: 'assign',
      requestId,
      assigneeId: 3,
    });
    const revision = (await requestOverview(requestId))?.request.revision;
    assert.equal(
      (await requestOverview(requestId))?.request.status,
      'in_progress'
    );
    const [dashboardBefore, unassigned] = await Promise.all([
      officeDashboard({}, 3),
      requestList({ view: 'unassigned' }, 3),
    ]);
    assert.equal(dashboardBefore.counts?.unassigned, unassigned.total);
    await sql(
      `UPDATE requests SET next_contact_at = now() - interval '2 hours' WHERE id = 2`
    );
    await sql(
      `UPDATE requests SET next_contact_at = now() - interval '1 hour' WHERE id = $1`,
      [requestId]
    );
    const overdue = await requestList({ view: 'overdue', page: '2' }, 3);
    assert.equal(overdue.page, 1);
    assert.deepEqual(
      overdue.rows.map(({ request }) => request.id),
      [2, requestId]
    );
    const latestContactFirst = await requestList(
      { view: 'overdue', sort: 'contact-desc' },
      3
    );
    assert.deepEqual(
      latestContactFirst.rows.map(({ request }) => request.id),
      [requestId, 2]
    );
    const allByLatestContact = await requestList({ sort: 'contact-desc' }, 3);
    assert.deepEqual(
      allByLatestContact.rows.slice(0, 2).map(({ request }) => request.id),
      [requestId, 2]
    );
    const closedByLatest = await requestList(
      { status: 'closed', sort: 'closed-desc' },
      3
    );
    assert.deepEqual(
      closedByLatest.rows.map(({ request }) => request.id),
      [1, 3]
    );
    const {
      pagedClientList,
      clientList,
      clientDetailResources,
      openAssignmentCount,
    } = await import('../infra/office/clients.queries');
    assert.deepEqual(
      (await pagedClientList({}, true)).rows.map(({ id }) => id),
      [4, 3]
    );
    assert.equal((await pagedClientList({ accessRole: 'all' }, true)).total, 4);
    assert.equal(
      (await pagedClientList({ accessRole: 'user' }, true)).total,
      2
    );
    assert.deepEqual(
      (await clientList({ accessRole: 'all' }, 12)).map(({ id }) => id),
      [2, 1]
    );
    await sql('UPDATE requests SET assignee_id = 3 WHERE id = 2');
    assert.equal(await openAssignmentCount(3), 2);
    assert.deepEqual(await (await clientDetailResources(3))?.requests, []);
    await sql('UPDATE requests SET assignee_id = NULL WHERE id = 2');
    const history = await (await clientDetailResources(1))?.requests;
    assert.ok(history);
    assert.deepEqual(
      history
        .filter(
          ({ status }) => status === 'completed' || status === 'cancelled'
        )
        .map(({ id, locality, outcome, closedAt }) => [
          id,
          locality,
          outcome,
          Boolean(closedAt),
        ]),
      [
        [1, 'Истра', purchase.outcome, true],
        [3, 'Истра', null, false],
      ]
    );
    const clientsWithOpenRequests = await pagedClientList({
      withOpenRequests: 'yes',
      sort: 'open-requests-desc',
    });
    assert.deepEqual(
      clientsWithOpenRequests.rows.map(({ id, openRequests }) => [
        id,
        openRequests,
      ]),
      [[1, 1]]
    );

    await executeOfficeCommand(actor, {
      operation: 'contact',
      requestId,
      revision,
      summary: 'Зафиксирован разговор',
      nextContactAction: 'clear',
    });
    const finish = {
      operation: 'finish',
      requestId,
      key: randomUUID(),
      outcome: 'Проверили оборудование',
    };
    assert.deepEqual(await executeOfficeCommand(actor, finish), {
      id: requestId,
    });
    assert.deepEqual(await executeOfficeCommand(actor, finish), {
      id: requestId,
      replayed: true,
    });
    const completed = (await getClientRequests(1)).find(
      ({ id }) => id === requestId
    );
    assert.equal(completed?.status, 'completed');
    assert.equal(completed?.outcome, 'Проверили оборудование');
    assert.deepEqual(
      (await getClientRequestHistory(1))
        .filter((entry) => entry.requestId === requestId)
        .map(({ status }) => status),
      ['completed', 'in_progress']
    );
    assert.equal(
      (await requestOverview(requestId))?.request.nextContactAt,
      null
    );
    const guest = await executeOfficeCommand(actor, {
      ...purchase,
      requestId: 2,
      key: randomUUID(),
    });
    assert.equal(guest.id, 2);
    const guestDetail = await requestOverview(2);
    assert.ok(guestDetail);
    assert.equal(guestDetail.account, null);
    const { clientAccountsByPhone } =
      await import('../infra/office/clients.queries');
    assert.deepEqual(
      (await clientAccountsByPhone('8 (999) 123-45-67')).map(({ id }) => id),
      [1]
    );
    assert.deepEqual(await clientAccountsByPhone('+19991234567'), []);
    assert.deepEqual(await clientAccountsByPhone('+79991234569'), []);
    await sql(`insert into users(name, email, phone, password_hash, role_id)
      select 'Другой владелец номера', 'same-phone@example.test', '89991234567', 'test', id
      from roles where name = 'user'`);
    assert.equal(
      (await clientAccountsByPhone(guestDetail.request.phone)).length,
      2
    );
    assert.equal((await requestOverview(2))?.account, null);
    await sql("delete from users where email = 'same-phone@example.test'");
    const link = {
      operation: 'linkAccount',
      requestId: 2,
      revision: guestDetail.request.revision,
      userId: 2,
      key: randomUUID(),
    };
    await assert.rejects(executeOfficeCommand(customer, link), {
      code: 'forbidden',
    });
    assert.deepEqual(await executeOfficeCommand(actor, link), {
      id: 2,
    });
    assert.deepEqual(await executeOfficeCommand(actor, link), {
      id: 2,
      replayed: true,
    });
    await assert.rejects(
      executeOfficeCommand(actor, {
        ...link,
        revision: link.revision + 1,
        key: randomUUID(),
        userId: 1,
      }),
      /Сначала отвяжите текущий аккаунт/
    );
    assert.equal((await requestOverview(2))?.account?.id, 2);
    assert.deepEqual(
      (
        await sql(
          "select actor_id, change from service_audit where operation = 'linkAccount' and target_id = '2'"
        )
      ).rows,
      [{ actor_id: 3, change: { from: null, to: 2 } }]
    );
    assert.equal(
      (await getClientRequests(2)).some(({ id }) => id === 2),
      true
    );
    const unlink = {
      operation: 'unlink',
      requestId: 2,
      reason: 'Проверка исправления привязки',
    };
    await assert.rejects(executeOfficeCommand(actor, unlink), {
      code: 'forbidden',
    });
    await executeOfficeCommand(adminToken, unlink);
    assert.equal(
      (await getClientRequests(2)).some(({ id }) => id === 2),
      false
    );
    assert.equal(await reviewRepository.canReview(requestId, 1), true);
    assert.equal(await reviewRepository.canReview(requestId, 2), false);

    const expired = (
      await sql(
        "insert into review_invites (request_id, token_hash, expires_at) values ($1, $2, now() - interval '1 hour') returning id",
        [requestId, 'e'.repeat(64)]
      )
    ).rows[0];
    const createInvite = {
      requestId,
      expectedActiveInviteId: 0,
    };
    const initialInvites = await Promise.allSettled([
      issueReviewInvite(actor, createInvite),
      issueReviewInvite(adminToken, createInvite),
    ]);
    assert.equal(
      initialInvites.filter(({ status }) => status === 'fulfilled').length,
      1
    );
    const initial = initialInvites.find(({ status }) => status === 'fulfilled');
    assert.ok(initial?.status === 'fulfilled');
    const conflict = initialInvites.find(({ status }) => status === 'rejected');
    assert.ok(conflict?.status === 'rejected');
    assert.match(conflict.reason.message, /Состояние приглашения изменилось/);
    const issued = initial.value;
    assert.ok(issued.path);
    const oldToken = issued.path.split('/').at(-1)!;
    const reissued = await issueReviewInvite(actor, {
      requestId,
      expectedActiveInviteId: (
        await sql(
          'select id from review_invites where request_id = $1 and expires_at > now() and revoked_at is null',
          [requestId]
        )
      ).rows[0].id,
    });
    assert.ok(reissued.path);
    assert.equal(await getReviewInviteState(oldToken), 'invalid');
    const token = reissued.path.split('/').at(-1)!;
    assert.equal(await getReviewInviteState(token), 'available');
    assert.equal(
      (
        await sql('select revoked_at from review_invites where id = $1', [
          expired.id,
        ])
      ).rows[0].revoked_at,
      null
    );
    const review = {
      name: 'Клиент',
      text: 'Спасибо!',
      consentDocumentId: 1,
      avatarPath: '/media/reviews/930fc816-8784-46be-911c-e535e1f68a7e.webp',
      submissionId: randomUUID(),
    };
    assert.equal(
      await reviewRepository.createFromAccount(requestId, {
        ...review,
        userId: 2,
      }),
      false
    );
    const attempts = await Promise.all([
      reviewRepository.createFromAccount(requestId, { ...review, userId: 1 }),
      reviewRepository.create(token, { ...review, userId: null }),
    ]);
    assert.equal(attempts.filter(Boolean).length, 1);
    assert.equal(
      await reviewRepository.hasSubmission(review.submissionId, {
        requestId,
        userId: 1,
      }),
      attempts[0]
    );
    assert.equal(
      await reviewRepository.hasSubmission(review.submissionId, { token }),
      attempts[1]
    );
    assert.equal(
      await reviewRepository.hasSubmission(review.submissionId, {
        token: oldToken,
      }),
      false
    );
    assert.equal(await getReviewInviteState(token), 'used');
    assert.equal(await reviewRepository.create(token, review), false);
    const { reviewConsentVersion, standardReviewPublication } =
      await import('@/modules/reviews/domain/review-consent');
    const publicationConsent = {
      author: {
        fullName: 'Анна Иванова',
        email: 'reviewer@example.test',
        ...standardReviewPublication,
      },
    };
    const publicationConsentAt = new Date();
    const purchaseReviewData = {
      ...review,
      userId: 1,
      publicationConsentAt,
      publicationConsentVersion: reviewConsentVersion,
      publicationConsentDocumentId: 1,
      publicationConsent,
      avatarPath: '/media/reviews/930fc816-8784-46be-911c-e535e1f68a7f.webp',
    };
    await assert.rejects(
      reviewRepository.createFromAccount(1, {
        ...purchaseReviewData,
        publicationConsentDocumentId: 2,
      }),
      { currentVersionId: 1 }
    );
    assert.equal(
      await reviewRepository.createFromAccount(1, purchaseReviewData),
      true
    );
    const [purchaseReview] = (
      await sql('SELECT id FROM reviews WHERE request_id = 1')
    ).rows;
    await manageReview(actor, purchaseReview.id, 'accept');
    assert.ok(
      (await getClientReviews(1)).some(
        (item) =>
          item.id === purchaseReview.id &&
          item.status === 'accepted' &&
          item.requestId === 1 &&
          item.requestTopic === 'Покупка' &&
          !item.published
      )
    );
    assert.deepEqual(await getClientReviews(2), []);
    const { reviewRows } = await import('../infra/office/reviews.queries');
    const accepted = await reviewRows({
      moderation: 'accepted',
      publication: 'unpublished',
      q: '№1',
    });
    assert.deepEqual(
      accepted.rows.map(({ id }) => id),
      [purchaseReview.id]
    );
    const allReviews = await reviewRows({});
    const oldestFirst = await reviewRows({ sort: 'oldest' });
    assert.deepEqual(
      oldestFirst.rows.map(({ id }) => id),
      allReviews.rows.map(({ id }) => id).reverse()
    );
    assert.equal((await reviewRows({ q: 'Спасибо!' })).total, 2);
    assert.equal((await reviewRows({ publication: 'published' })).total, 0);
    assert.equal(
      (await reviewRows({ q: 'нет совпадений' }, purchaseReview.id)).rows[0]
        ?.id,
      purchaseReview.id
    );

    await assert.rejects(
      executeOfficeCommand(adminToken, {
        operation: 'role',
        userId: 4,
        expectedRole: 'admin',
        role: 'user',
      }),
      /остаться администратор/
    );
    await assert.rejects(
      executeOfficeCommand(adminToken, {
        operation: 'role',
        userId: 3,
        expectedRole: 'user',
        role: 'admin',
      }),
      /Роль уже изменили/
    );
    await executeOfficeCommand(adminToken, {
      operation: 'role',
      userId: 3,
      expectedRole: 'manager',
      role: 'user',
    });
    await assert.rejects(
      executeOfficeCommand(adminToken, {
        operation: 'role',
        userId: 3,
        expectedRole: 'manager',
        role: 'user',
      }),
      /Роль уже изменили/
    );
    const { auditRows } = await import('../infra/office/audit.queries');
    const roleAudit = await auditRows({ auditEntity: 'account', q: '3' });
    assert.deepEqual(
      roleAudit.rows.map(({ entry, actor: author }) => [
        entry.operation,
        entry.change,
        author?.email,
      ]),
      [
        [
          'role',
          { from: 'manager', to: 'user', affectedAssignments: 0 },
          'admin@example.test',
        ],
      ]
    );
    assert.equal(
      (await auditRows({ auditEntity: 'product', operation: 'role' })).total,
      0
    );
    await assert.rejects(
      executeOfficeCommand(actor, {
        operation: 'assign',
        requestId,
        assigneeId: 3,
      }),
      { code: 'forbidden' }
    );

    await t.test(
      'profile and catalog photos use local files and database bindings',
      async (mediaTest) => {
        const directory = await mkdtemp(join(tmpdir(), 'septic-media-'));
        const { getMediaConfig } = await import('@/shared/config/env-config');
        const env = getMediaConfig();
        const previousDirectory = env.MEDIA_STORAGE_DIR;
        env.MEDIA_STORAGE_DIR = directory;
        mediaTest.after(() => {
          env.MEDIA_STORAGE_DIR = previousDirectory;
          return rm(directory, { recursive: true, force: true });
        });
        const { PUT } = await import('@/app/api/account/avatar/route');
        const { POST } =
          await import('@/app/api/admin/products/[productId]/images/route');
        const { GET } = await import('@/app/media/[kind]/[filename]/route');
        const { localMedia } = await import('@/shared/infra/media/local-media');
        const { storeBoundImage } =
          await import('@/shared/infra/media/media-bindings');
        const {
          archiveOfficeProduct,
          changeOfficeGallery,
          deleteOfficeProductDraft,
          officeProduct,
          officeProducts,
          setOfficeProductRecommendation,
          publishOfficeProduct,
          productDataSignature,
          productPreviewSignature,
          saveOfficeProduct,
        } =
          await import('@/modules/products/application/management/office-catalog');
        const { manageReview, publishedReviewRows } =
          await import('@/modules/reviews/application/review-publication');
        const { GET: getPrivate } =
          await import('@/app/api/admin/media/[kind]/[filename]/route');
        const { productCatalogRepository } =
          await import('@/modules/products/infra/product-catalog.repo');
        const { userRepository } =
          await import('@/modules/users/infra/repositories/user.repo');

        const photo = await sharp({
          create: { width: 8, height: 4, channels: 3, background: '#f30' },
        })
          .png()
          .toBuffer();
        function uploadRequest(
          path: string,
          method: string,
          session?: string,
          origin = 'http://localhost'
        ) {
          const form = new FormData();
          form.set(
            'file',
            new File([new Uint8Array(photo)], 'photo.png', {
              type: 'image/png',
            })
          );
          const request = new NextRequest(`http://localhost${path}`, {
            method,
            body: form,
            headers: { origin },
          });
          if (session) request.cookies.set('session', session);
          return request;
        }

        function getMedia(path: string) {
          const [, , kind, filename] = path.split('/');
          return GET(new Request(`http://localhost${path}`), {
            params: Promise.resolve({ kind, filename }),
          });
        }

        const accountUrl = '/api/account/avatar';
        assert.equal((await PUT(uploadRequest(accountUrl, 'PUT'))).status, 401);
        assert.equal(
          (
            await PUT(
              uploadRequest(
                accountUrl,
                'PUT',
                customer,
                'https://elsewhere.test'
              )
            )
          ).status,
          403
        );
        const initial = await PUT(uploadRequest(accountUrl, 'PUT', customer));
        assert.equal(initial.status, 200);
        const { avatarPath: oldPath } = await initial.json();
        assert.equal((await userRepository.findById(1))?.avatarPath, oldPath);
        const initialPhoto = await getMedia(oldPath);
        assert.equal(initialPhoto.headers.get('content-type'), 'image/webp');
        const webp = Buffer.from(await initialPhoto.arrayBuffer());

        const replacement = await PUT(
          uploadRequest(accountUrl, 'PUT', customer)
        );
        assert.equal(replacement.status, 200);
        const { avatarPath: newPath } = await replacement.json();
        assert.notEqual(newPath, oldPath);
        assert.equal((await getMedia(oldPath)).status, 404);
        assert.equal(await localMedia.read('avatars', oldPath), null);
        assert.equal((await getMedia(newPath)).status, 200);
        assert.equal(
          await localMedia.read('avatars', '/media/avatars/../../secret.webp'),
          null
        );
        assert.equal(
          (
            await GET(new Request('http://localhost'), {
              params: Promise.resolve({
                kind: 'avatars',
                filename: '../secret.webp',
              }),
            })
          ).status,
          404
        );

        const productUrl = '/api/admin/products/1/images';
        const params = { params: Promise.resolve({ productId: '1' }) };
        assert.equal(
          (await POST(uploadRequest(productUrl, 'POST'), params)).status,
          401
        );
        assert.equal(
          (await POST(uploadRequest(productUrl, 'POST', actor), params)).status,
          403
        );
        await sql(`
        INSERT INTO product_images (path, product_id, sort_order) VALUES ('/cover.webp', 1, 4);
      `);
        const absentProduct = await POST(
          uploadRequest(productUrl, 'POST', adminToken),
          {
            params: Promise.resolve({ productId: '999' }),
          }
        );
        assert.equal(absentProduct.status, 404);
        assert.deepEqual(await readdir(join(directory, 'products')), []);

        const paths = await Promise.all(
          ['Вид сбоку', 'Вид сверху'].map((alt) =>
            storeBoundImage('products', webp, async (path) => {
              await changeOfficeGallery(1, adminActor, {
                append: { path, alt },
              });
              return path;
            })
          )
        );
        for (const path of paths)
          assert.equal((await getMedia(path)).status, 404);
        assert.equal(
          (await productCatalogRepository.findBySlug('test-model'))?.images
            .length,
          1
        );
        const preview = await officeProduct(1);
        assert.ok(preview?.draft);
        await assert.rejects(
          changeOfficeGallery(1, adminActor, {
            index: 2,
            operation: 'move',
            to: 3,
            version: preview.version,
          }),
          /Позиция недоступна/i
        );
        await changeOfficeGallery(1, adminActor, {
          index: 2,
          operation: 'move',
          to: 0,
          version: preview.version,
        });
        await assert.rejects(
          changeOfficeGallery(1, adminActor, {
            index: 0,
            operation: 'move',
            to: 1,
            version: preview.version,
          }),
          /Галерея изменилась/
        );
        await assert.rejects(
          publishOfficeProduct(
            adminActor,
            1,
            preview.version,
            productPreviewSignature(preview)
          ),
          /Версия изменилась/
        );
        const moved = await officeProduct(1);
        assert.ok(moved);
        await assert.rejects(
          changeOfficeGallery(1, adminActor, {
            index: 0,
            operation: 'editPhotoAlt',
            alt: 'Устаревшее описание',
            version: preview.version,
          }),
          /Галерея изменилась/
        );
        await changeOfficeGallery(1, adminActor, {
          index: 0,
          operation: 'editPhotoAlt',
          alt: 'Фотография обложки',
          version: moved.version,
        });
        const changed = await officeProduct(1);
        assert.ok(changed);
        await executeOfficeCommand(adminToken, {
          operation: 'estimate',
          requestId: 1,
          equipment: '11000',
          installation: '5000',
          extras: '800',
        });
        await saveOfficeProduct(
          adminActor,
          { ...changed.data, price: '14000' },
          1,
          preview.version,
          undefined,
          productDataSignature(preview.data, preview.product.officeRevision)
        );
        const final = await officeProduct(1);
        assert.ok(final);
        await mediaTest.test(
          'publication checks price, gallery and current admin role',
          async () => {
            for (const stale of [
              changed,
              { ...final, images: [...final.images].reverse() },
            ]) {
              await assert.rejects(
                publishOfficeProduct(
                  adminActor,
                  1,
                  final.version,
                  productPreviewSignature(stale)
                ),
                /Версия изменилась/
              );
            }
            await sql(
              "UPDATE users SET role_id = (SELECT id FROM roles WHERE name = 'manager') WHERE id = $1",
              [adminActor.id]
            );
            try {
              await assert.rejects(
                publishOfficeProduct(
                  adminActor,
                  1,
                  final.version,
                  productPreviewSignature(final)
                ),
                { code: 'forbidden' }
              );
              assert.deepEqual(await officeProduct(1), final);
            } finally {
              await sql(
                "UPDATE users SET role_id = (SELECT id FROM roles WHERE name = 'admin') WHERE id = $1",
                [adminActor.id]
              );
            }
          }
        );
        await publishOfficeProduct(
          adminActor,
          1,
          final.version,
          productPreviewSignature(final)
        );
        await assert.rejects(
          publishOfficeProduct(
            adminActor,
            1,
            final.version,
            productPreviewSignature(final)
          ),
          /Версия изменилась/
        );
        const gallery = (
          await productCatalogRepository.findBySlug('test-model')
        )?.images;
        assert.deepEqual(
          gallery?.map(({ path }) => path),
          [preview.images[2].path, '/cover.webp', preview.images[1].path]
        );
        assert.equal(gallery?.[0]?.alt, 'Фотография обложки');
        for (const path of paths)
          assert.equal((await getMedia(path)).status, 200);
        assert.equal(
          (await sql('SELECT estimate_equipment FROM requests WHERE id = 1'))
            .rows[0].estimate_equipment,
          '11000.00'
        );

        await assert.rejects(
          saveOfficeProduct(adminActor, changed.data, 1, 0),
          /Черновик изменился/
        );
        await setOfficeProductRecommendation(adminActor, 1, true);
        await archiveOfficeProduct(adminActor, 1, true);
        const archived = await officeProduct(1);
        assert.ok(archived);
        await saveOfficeProduct(adminActor, archived.data, 1, archived.version);
        const archivedDraft = await officeProduct(1);
        assert.ok(archivedDraft);
        await publishOfficeProduct(
          adminActor,
          1,
          archivedDraft.version,
          productPreviewSignature(archivedDraft)
        );
        assert.equal(
          await productCatalogRepository.findBySlug('test-model'),
          undefined
        );
        await archiveOfficeProduct(adminActor, 1, false);
        assert.equal((await officeProduct(1))?.product.recommended, true);
        await setOfficeProductRecommendation(adminActor, 1, false);

        await mediaTest.test(
          'catalog orders displayed draft names naturally before pagination',
          async () => {
            const names = [
              'ТАНОС',
              'ТАНОС 3',
              'ТАНОС 5',
              'ТАНОС 5',
              'ТАНОС 5 ПР',
              'ТАНОС 10',
              'ТАНОС 12',
              'Эко',
            ];
            const ids: number[] = [];
            for (const [index, name] of names.entries()) {
              const id = await saveOfficeProduct(adminActor, {
                ...final.data,
                slug: `order-${index}`,
                name: `Проверка ${index === 5 ? '100' : name}`,
                dischargeType: index === 2 ? 'forced' : 'gravity',
              });
              ids.push(id);
            }
            const renamed = await officeProduct(ids[5]);
            assert.ok(renamed);
            await saveOfficeProduct(
              adminActor,
              { ...renamed.data, name: 'Проверка ТАНОС 10' },
              ids[5],
              renamed.version
            );
            for (const sort of [undefined, 'name-desc']) {
              const expected = sort ? [...ids].reverse() : ids;
              const query = () => officeProducts({ q: 'Проверка ', sort });
              const pages = [
                ...(await query().limit(5)),
                ...(await query().limit(5).offset(5)),
              ];
              assert.deepEqual(
                pages.map((row) => row.product.id),
                expected
              );
              assert.equal(
                pages.find((row) => row.product.id === ids[5])?.displayName,
                'Проверка ТАНОС 10'
              );
            }
            await sql('DELETE FROM product_drafts WHERE product_id = ANY($1)', [
              ids,
            ]);
            await sql('DELETE FROM products WHERE id = ANY($1)', [ids]);
          }
        );

        await mediaTest.test(
          'catalog upload aborts and removes its file when the role changes before writing',
          async (roleTest) => {
            const before = await officeProduct(1);
            const files = await readdir(join(directory, 'products'));
            const audit = await sql('SELECT count(*) FROM service_audit');
            const write = localMedia.write.bind(localMedia);
            roleTest.mock.method(
              localMedia,
              'write',
              async (...args: Parameters<typeof write>) => {
                const path = await write(...args);
                await sql(
                  "UPDATE users SET role_id = (SELECT id FROM roles WHERE name = 'user') WHERE id = $1",
                  [adminActor.id]
                );
                return path;
              }
            );
            try {
              const result = await POST(
                uploadRequest(productUrl, 'POST', adminToken),
                params
              );
              assert.equal(result.status, 403);
              assert.deepEqual(await officeProduct(1), before);
              assert.deepEqual(
                await readdir(join(directory, 'products')),
                files
              );
              assert.deepEqual(
                (await sql('SELECT count(*) FROM service_audit')).rows,
                audit.rows
              );
            } finally {
              await sql(
                "UPDATE users SET role_id = (SELECT id FROM roles WHERE name = 'admin') WHERE id = $1",
                [adminActor.id]
              );
            }
          }
        );

        await mediaTest.test('deleting a product draft', async () => {
          const published = await officeProduct(1);
          assert.ok(published);
          const unpublished = await saveOfficeProduct(adminActor, {
            ...published.data,
            name: 'Черновик новой модели',
            slug: 'draft-only-model',
          });
          const unpublishedPhoto = await localMedia.write('products', webp);
          await changeOfficeGallery(unpublished, adminActor, {
            append: { path: unpublishedPhoto, alt: null },
          });
          const onlyDraft = await officeProduct(unpublished);
          assert.ok(onlyDraft?.draft);
          await deleteOfficeProductDraft(
            adminActor,
            unpublished,
            onlyDraft.version
          );
          await deleteOfficeProductDraft(
            adminActor,
            unpublished,
            onlyDraft.version
          );
          assert.equal(await officeProduct(unpublished), null);
          assert.equal(
            await localMedia.read('products', unpublishedPhoto),
            null
          );
          assert.equal(
            (await saveOfficeProduct(adminActor, onlyDraft.data)) > unpublished,
            true
          );

          const privatePhoto = await localMedia.write('products', webp);
          await changeOfficeGallery(1, adminActor, {
            append: { path: privatePhoto, alt: null },
          });
          const draft = await officeProduct(1);
          assert.ok(draft?.draft);
          await assert.rejects(
            deleteOfficeProductDraft(adminActor, 1, published.version),
            /Черновик изменился/
          );
          await deleteOfficeProductDraft(adminActor, 1, draft.version);
          const restored = await officeProduct(1);
          assert.ok(restored);
          assert.equal(restored.draft, null);
          assert.deepEqual(restored.data, published.data);
          assert.deepEqual(restored.images, published.images);
          assert.deepEqual(
            restored.product.publishedAt,
            published.product.publishedAt
          );
          assert.equal(await localMedia.read('products', privatePhoto), null);
          for (const path of paths)
            assert.equal((await getMedia(path)).status, 200);
          await assert.rejects(
            saveOfficeProduct(
              adminActor,
              draft.data,
              1,
              draft.version,
              undefined,
              productDataSignature(draft.data, draft.product.officeRevision)
            ),
            /Черновик изменился/
          );

          await archiveOfficeProduct(adminActor, 1, true);
          const archived = await officeProduct(1);
          assert.ok(archived?.product.deletedAt);
          await saveOfficeProduct(
            adminActor,
            { ...archived.data, name: 'Правка архива' },
            1,
            archived.version
          );
          const archivedDraft = await officeProduct(1);
          assert.ok(archivedDraft?.draft);
          await deleteOfficeProductDraft(adminActor, 1, archivedDraft.version);
          assert.deepEqual(
            (await officeProduct(1))?.product.deletedAt,
            archived.product.deletedAt
          );
          assert.equal(
            await productCatalogRepository.findBySlug('test-model'),
            undefined
          );
          await archiveOfficeProduct(adminActor, 1, false);
        });

        const snapshot = await localMedia.write('reviews', webp);
        await sql('UPDATE reviews SET avatar_path = $1 WHERE id = $2', [
          snapshot,
          purchaseReview.id,
        ]);
        assert.equal((await getMedia(snapshot)).status, 404);
        const privateRequest = new NextRequest(
          'http://localhost/api/admin' + snapshot
        );
        privateRequest.cookies.set('session', adminToken);
        assert.equal(
          (
            await getPrivate(privateRequest, {
              params: Promise.resolve({
                kind: 'reviews',
                filename: snapshot.split('/').at(-1)!,
              }),
            })
          ).status,
          200
        );
        privateRequest.cookies.set('session', customer);
        assert.equal(
          (
            await getPrivate(privateRequest, {
              params: Promise.resolve({
                kind: 'reviews',
                filename: snapshot.split('/').at(-1)!,
              }),
            })
          ).status,
          404
        );
        const unconsentedReview = allReviews.rows.find(
          (review) => review.id !== purchaseReview.id
        );
        assert.ok(unconsentedReview);
        await manageReview(adminToken, unconsentedReview.id, 'accept');
        await assert.rejects(
          manageReview(adminToken, unconsentedReview.id, 'publish'),
          /действующее согласие/
        );
        await mediaTest.test(
          'moderation and the ready queue reject a whitespace-only review name',
          async () => {
            const { reviewRows } =
              await import('../infra/office/reviews.queries');
            await sql('UPDATE reviews SET name = $1 WHERE id = $2', [
              ' \t ',
              purchaseReview.id,
            ]);
            try {
              const { rows } = await reviewRows({}, purchaseReview.id);
              assert.equal(rows[0]?.canPublish, false);
              const ready = await reviewRows({ publication: 'ready' });
              assert.ok(!ready.rows.some(({ id }) => id === purchaseReview.id));
              await assert.rejects(
                manageReview(adminToken, purchaseReview.id, 'publish'),
                /действующее согласие/
              );
            } finally {
              await sql('UPDATE reviews SET name = $1 WHERE id = $2', [
                review.name,
                purchaseReview.id,
              ]);
            }
          }
        );
        const [savedConsent] = (
          await sql(
            'SELECT publication_consent_at, publication_consent_version, publication_consent_document_id FROM reviews WHERE id = $1',
            [purchaseReview.id]
          )
        ).rows;
        assert.equal(
          savedConsent.publication_consent_version,
          reviewConsentVersion
        );
        assert.deepEqual(
          savedConsent.publication_consent_at,
          publicationConsentAt
        );
        assert.equal(savedConsent.publication_consent_document_id, 1);
        await sql(
          'UPDATE reviews SET publication_consent_document_id = null WHERE id = $1',
          [purchaseReview.id]
        );
        await assert.rejects(
          manageReview(adminToken, purchaseReview.id, 'publish'),
          /действующее согласие/
        );
        await sql(
          'UPDATE reviews SET publication_consent_document_id = $1 WHERE id = $2',
          [savedConsent.publication_consent_document_id, purchaseReview.id]
        );
        await manageReview(adminToken, purchaseReview.id, 'publish');
        assert.ok(
          (await getClientReviews(1)).some(
            (item) => item.id === purchaseReview.id && item.published
          )
        );
        assert.equal((await getMedia(snapshot)).status, 200);
        const [publicReview] = await publishedReviewRows('test-model');
        assert.equal(publicReview?.id, purchaseReview.id);
        assert.equal(publicReview?.author, review.name);
        assert.equal(publicReview?.avatar, snapshot);
        assert.equal(publicReview?.publicationConditions, '');
        await mediaTest.test(
          'unpublishing a review hides its photo and keeps it for moderation',
          async () => {
            await manageReview(adminToken, purchaseReview.id, 'unpublish');
            assert.equal((await getMedia(snapshot)).status, 404);
            assert.deepEqual(await publishedReviewRows('test-model'), []);
            assert.ok(
              (await getClientReviews(1)).some(
                (item) =>
                  item.id === purchaseReview.id &&
                  item.status === 'accepted' &&
                  !item.published
              )
            );
            const { removeUnreferencedMedia } =
              await import('@/shared/infra/media/media-bindings');
            await removeUnreferencedMedia('reviews', snapshot);
            assert.deepEqual(await localMedia.read('reviews', snapshot), webp);
          }
        );
        await mediaTest.test(
          'a previously recorded publication block still prevents republication',
          async () => {
            await sql(
              `UPDATE reviews
               SET publication_consent = publication_consent || '{"publicationHold":"Не показывать фото."}'::jsonb
               WHERE id = $1`,
              [purchaseReview.id]
            );
            assert.equal((await getMedia(snapshot)).status, 404);
            assert.deepEqual(await publishedReviewRows('test-model'), []);
            await assert.rejects(
              manageReview(adminToken, purchaseReview.id, 'publish'),
              /заблокирована/
            );
            await sql(
              "UPDATE reviews SET publication_consent = publication_consent - 'publicationHold' WHERE id = $1",
              [purchaseReview.id]
            );
          }
        );
        await mediaTest.test(
          'recording withdrawal blocks republication',
          async () => {
            await manageReview(adminToken, purchaseReview.id, 'publish');
            await manageReview(adminToken, purchaseReview.id, 'revokeConsent');
            assert.equal((await getMedia(snapshot)).status, 404);
            assert.deepEqual(await publishedReviewRows('test-model'), []);
            const [entry] = (
              await sql(
                "SELECT change FROM service_audit WHERE operation = 'revokeReviewConsent' AND target_id = $1",
                [purchaseReview.id]
              )
            ).rows;
            assert.ok(entry?.change.to.revokedAt);
            await assert.rejects(
              manageReview(adminToken, purchaseReview.id, 'publish'),
              /действующее согласие/
            );
          }
        );
        const {
          saveOfficeDocument,
          deleteOfficeDocumentDraft,
          publishOfficeDocument,
          getOfficeDocumentRevision,
          listOfficeDocumentRevisions,
          compareOfficeDocumentRevisions,
        } =
          await import('@/modules/legal-documents/application/office-documents');
        const { LegalDocumentRepository } =
          await import('@/modules/legal-documents/infra/repositories/legal-document.repo');
        const draft = await new LegalDocumentRepository(
          db,
          'consent'
        ).createDraft('Текст черновика');
        await saveOfficeDocument(adminActor, 'consent', 'Изменённый текст', {
          id: draft.id,
          previousText: draft.text,
        });
        const draftAudit = await auditRows({
          auditEntity: 'document',
          operation: 'documentDraft',
          q: String(draft.id),
        });
        assert.deepEqual(draftAudit.rows[0]?.entry.change, {
          kind: 'consent',
          fromLength: draft.text.length,
          toLength: 'Изменённый текст'.length,
        });
        await assert.rejects(
          publishOfficeDocument(
            adminActor,
            'consent',
            draft.id,
            draft.text,
            false
          ),
          { message: /Загрузите актуальные данные/, reload: true }
        );
        const published = await publishOfficeDocument(
          adminActor,
          'consent',
          draft.id,
          'Изменённый текст',
          false
        );
        const restored = await publishOfficeDocument(
          adminActor,
          'consent',
          1,
          'Test consent',
          true
        );
        assert.notEqual(published.id, restored.id);
        assert.deepEqual(
          await getOfficeDocumentRevision('consent', restored.id, 1),
          {
            id: restored.id,
            text: 'Test consent',
            publishedAt: restored.publishedAt,
            publisher: 'Администратор',
            currentId: restored.id,
            restoredFromId: 1,
          }
        );
        const original = await getOfficeDocumentRevision('consent', 1);
        assert.equal(original.text, 'Test consent');
        assert.equal(original.publisher, null);
        assert.ok(
          original.publishedAt &&
            restored.publishedAt &&
            original.publishedAt < restored.publishedAt
        );
        assert.deepEqual(
          await compareOfficeDocumentRevisions('consent', restored.id, 1),
          []
        );
        assert.equal(
          (
            await compareOfficeDocumentRevisions('consent', published.id, 1)
          )?.[0]?.added,
          'Test consent'
        );
        const revisions = await listOfficeDocumentRevisions('consent', {});
        assert.equal(revisions.rows[0]?.document.id, restored.id);
        assert.equal('text' in revisions.rows[0].document, false);
        assert.equal(
          (
            await compareOfficeDocumentRevisions('consent', 1, published.id)
          )?.[0]?.added,
          'Изменённый текст'
        );
        await mediaTest.test(
          'document draft deletion rejects stale or published revisions and audits once',
          async () => {
            const documents = new LegalDocumentRepository(db, 'consent');
            const draft = await documents.createDraft('Текст для удаления');
            const updatedText = 'Изменённый черновик для удаления';
            await saveOfficeDocument(adminActor, 'consent', updatedText, {
              id: draft.id,
              previousText: draft.text,
            });
            for (const revision of [draft, published, restored]) {
              await assert.rejects(
                deleteOfficeDocumentDraft(
                  adminActor,
                  'consent',
                  revision.id,
                  revision.text
                ),
                { reload: true }
              );
            }
            assert.equal((await documents.find(draft.id))?.text, updatedText);

            const remove = () =>
              deleteOfficeDocumentDraft(
                adminActor,
                'consent',
                draft.id,
                updatedText
              );
            await Promise.all([remove(), remove()]);
            assert.equal(await documents.find(draft.id), undefined);
            assert.equal((await documents.findCurrent())?.id, restored.id);
            assert.equal(
              (await documents.find(published.id))?.text,
              published.text
            );
            const audit = await auditRows({
              auditEntity: 'document',
              operation: 'deleteDocumentDraft',
              objectId: String(draft.id),
            });
            assert.deepEqual(
              audit.rows.map(({ entry }) => entry.change),
              [{ kind: 'consent' }]
            );
          }
        );
        await mediaTest.test(
          'document publication rejects a stale comparison and preserves the other draft',
          async () => {
            const documents = new LegalDocumentRepository(db, 'consent');
            const drafts = await Promise.all([
              documents.createDraft('Первая проверяемая редакция'),
              documents.createDraft('Вторая проверяемая редакция'),
            ]);
            const results = await Promise.allSettled(
              drafts.map(({ id, text }) =>
                publishOfficeDocument(
                  adminActor,
                  'consent',
                  id,
                  text,
                  false,
                  randomUUID(),
                  restored.id
                )
              )
            );
            const publishedIndex = results.findIndex(
              ({ status }) => status === 'fulfilled'
            );
            assert.notEqual(publishedIndex, -1);
            const staleIndex = 1 - publishedIndex;
            const rejected = results[staleIndex];
            assert.equal(rejected.status, 'rejected');
            assert.match(
              rejected.reason.message,
              /Действующая редакция изменилась/
            );
            assert.equal(rejected.reason.reload, true);

            const winner = drafts[publishedIndex];
            const stale = drafts[staleIndex];
            assert.equal((await documents.findCurrent())?.id, winner.id);
            assert.equal((await documents.find(stale.id))?.publishedAt, null);
            const retry = await publishOfficeDocument(
              adminActor,
              'consent',
              stale.id,
              stale.text,
              false,
              randomUUID(),
              winner.id
            );
            assert.equal(retry.id, stale.id);
          }
        );
        for (const [kind, table] of [
          ['consent', 'consent_documents'],
          ['privacy', 'privacy_documents'],
          ['review-publication', 'review_publication_documents'],
        ] as const) {
          const draft = await new LegalDocumentRepository(db, kind).createDraft(
            'Проверка публикации'
          );
          await sql(`update ${table} set text = $1 where id = $2`, [
            'Исправленный черновик',
            draft.id,
          ]);
          await publishOfficeDocument(
            adminActor,
            kind,
            draft.id,
            'Исправленный черновик',
            false
          );
          await assert.rejects(
            sql(`update ${table} set text = 'Изменение' where id = $1`, [
              draft.id,
            ]),
            { code: '23514' }
          );
          await assert.rejects(
            sql(`update ${table} set published_at = null where id = $1`, [
              draft.id,
            ]),
            { code: '23514' }
          );
        }
        await mediaTest.test(
          'document status and pagination preserve the current revision and comparison options',
          async () => {
            const before = await listOfficeDocumentRevisions('privacy', {});
            await sql(`
              insert into privacy_documents (text, published_at)
              select 'Revision ' || n, '2000-01-01T00:00:00Z'::timestamptz + n * interval '1 day'
              from generate_series(1, 17) as n
            `);
            const draft = await new LegalDocumentRepository(
              db,
              'privacy'
            ).createDraft('Draft for sorting');
            const lastChange = '2099-01-01T00:00:00.000Z';
            await sql(
              'update privacy_documents set updated_at = $1 where id = $2',
              [lastChange, draft.id]
            );
            const archive = await listOfficeDocumentRevisions('privacy', {
              revisionStatus: 'archived',
              sort: 'oldest',
              page: '2',
              pageSize: '15',
            });
            assert.equal(archive.page, 2);
            assert.equal(archive.total, before.total + 16);
            assert.equal(archive.currentId, before.currentId);
            assert.equal(
              archive.published.length,
              before.published.length + 17
            );
            assert.equal(
              archive.rows[0]?.document.publishedAt?.toISOString(),
              '2000-01-17T00:00:00.000Z'
            );
            const latest = await listOfficeDocumentRevisions('privacy', {
              sort: 'changed-desc',
            });
            assert.equal(latest.rows[0]?.document.id, draft.id);
            assert.equal(latest.rows[0]?.lastChange.toISOString(), lastChange);
          }
        );
        const currentPublication = await getCurrentReviewPublicationDocument();
        assert.equal(currentPublication?.text, 'Исправленный черновик');
        await db.transaction((tx) => seedLegalDocuments(tx));
        assert.equal(
          (await getCurrentReviewPublicationDocument())?.id,
          currentPublication?.id
        );
        assert.equal(
          (
            await sql(
              'SELECT text FROM review_publication_documents WHERE id = 1'
            )
          ).rows[0].text,
          initialPublicationDocument?.text
        );
        assert.equal(
          (await sql('SELECT consent_document_id FROM requests WHERE id = 1'))
            .rows[0].consent_document_id,
          1
        );
        const { getRequestConsentDocument } =
          await import('@/modules/legal-documents/application/read-legal-documents');
        const accepted = await getRequestConsentDocument(1);
        assert.equal(accepted?.id, 1);
        assert.equal(accepted?.text, 'Test consent');
      }
    );
    await t.test(
      'changing a linked account moves access and revokes the outstanding invite',
      async () => {
        const guest = await requestOverview(2);
        assert.ok(guest);
        await executeOfficeCommand(adminToken, {
          operation: 'linkAccount',
          requestId: 2,
          revision: guest.request.revision,
          userId: 1,
          key: randomUUID(),
        });
        const invite = await issueReviewInvite(adminToken, {
          requestId: 2,
          expectedActiveInviteId: 0,
        });
        assert.ok(invite.path);
        const linked = await requestOverview(2);
        assert.ok(linked);
        await assert.rejects(
          executeOfficeCommand(adminToken, {
            operation: 'relinkAccount',
            requestId: 2,
            revision: linked.request.revision,
            userId: 1,
            reason: 'Повторный выбор текущего кабинета',
            key: randomUUID(),
          }),
          /другой кабинет/
        );
        await executeOfficeCommand(adminToken, {
          operation: 'relinkAccount',
          requestId: 2,
          revision: linked.request.revision,
          userId: 2,
          reason: 'Исправление привязки',
          key: randomUUID(),
        });
        assert.equal(
          (await getClientRequests(1)).some(({ id }) => id === 2),
          false
        );
        assert.equal(
          (await getClientRequests(2)).some(({ id }) => id === 2),
          true
        );
        assert.equal(
          await getReviewInviteState(invite.path.split('/').at(-1)!),
          'invalid'
        );
      }
    );

    await t.test(
      'stale estimates fail and a correction updates the recorded work',
      async () => {
        const [{ revision }] = (
          await sql('select revision from requests where id = $1', [requestId])
        ).rows;
        const estimate = {
          operation: 'estimate',
          requestId,
          revision,
          equipment: '100',
          installation: '200',
          extras: '',
        };
        await executeOfficeCommand(adminToken, estimate);
        await assert.rejects(
          executeOfficeCommand(adminToken, {
            ...estimate,
            equipment: '500',
          }),
          /Запись изменена/
        );
        await executeOfficeCommand(adminToken, {
          operation: 'correct',
          requestId,
          summary: 'Уточнённый результат работ',
          reason: 'Уточнение записи',
        });
        assert.equal(
          (await sql('select outcome from requests where id = $1', [requestId]))
            .rows[0].outcome,
          'Уточнённый результат работ'
        );
      }
    );

    await t.test(
      'concurrent public submissions create one request and one history entry',
      async () => {
        const { POST } = await import('@/app/api/requests/route');
        const { id: consentVersionId } = (
          await sql(
            'select id from consent_documents where published_at is not null order by published_at desc, id desc limit 1'
          )
        ).rows[0];
        const input = {
          name: 'Клиент с сайта',
          phone: '+7 999 123 45 67',
          locality: 'Истра',
          topicId: 1,
          productId: null,
          text: 'Подбор модели',
          consent: true,
          consentVersionId,
          submissionId: randomUUID(),
        };
        const post = (body: typeof input) =>
          POST(
            new NextRequest('http://localhost/api/requests', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
            })
          );
        const [first, retry] = await Promise.all([post(input), post(input)]);
        assert.equal(first.status, 201);
        assert.equal(retry.status, 201);
        const created = await first.json();
        assert.deepEqual(await retry.json(), created);
        assert.equal(
          (await post({ ...input, text: 'Другие данные' })).status,
          409
        );
        assert.equal(
          (
            await sql(
              'select count(*)::int as count from request_status_history where request_id = $1',
              [created.id]
            )
          ).rows[0].count,
          1
        );
        await sql(
          "insert into consent_documents(text, published_at) values ('Updated consent', clock_timestamp())"
        );
        const afterPublication = await post(input);
        assert.equal(afterPublication.status, 201);
        assert.deepEqual(await afterPublication.json(), created);
      }
    );

    await t.test(
      'public requests and product archival follow the product row lock',
      async (subtest) => {
        const { sql: dbSql } = await import('drizzle-orm');
        const { POST } = await import('@/app/api/requests/route');
        const { productCatalogRepository } =
          await import('@/modules/products/infra/product-catalog.repo');
        const { archiveOfficeProduct } =
          await import('@/modules/products/application/management/office-catalog');
        const [{ id: consentVersionId }] = (
          await sql(
            'select id from consent_documents where published_at is not null order by published_at desc, id desc limit 1'
          )
        ).rows;
        const input = {
          name: 'Клиент с сайта',
          phone: '+7 999 123 45 67',
          locality: 'Истра',
          topicId: 1,
          productId: 1,
          text: 'Подбор модели',
          consent: true,
          consentVersionId,
          submissionId: randomUUID(),
        };
        const post = (body: typeof input) =>
          POST(
            new NextRequest('http://localhost/api/requests', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
            })
          );
        const findProduct = productCatalogRepository.findForSubmission.bind(
          productCatalogRepository
        );
        const lookupStarted = Promise.withResolvers<void>();
        const archiveLocked = Promise.withResolvers<void>();
        const commitArchive = Promise.withResolvers<void>();
        const markedArchived = db.transaction(async (tx) => {
          await tx.execute(
            dbSql`update products set deleted_at = clock_timestamp() where id = 1`
          );
          archiveLocked.resolve();
          await commitArchive.promise;
        });
        const waitForLookup = subtest.mock.method(
          productCatalogRepository,
          'findForSubmission',
          async (...args: Parameters<typeof findProduct>) => {
            lookupStarted.resolve();
            return findProduct(...args);
          }
        );
        try {
          await Promise.race([
            archiveLocked.promise,
            markedArchived.then(() => assert.fail('Product lock was not held')),
          ]);
          const posting = post(input);
          await Promise.race([
            lookupStarted.promise,
            posting.then(() => assert.fail('Product lookup did not start')),
          ]);
          commitArchive.resolve();
          await markedArchived;
          assert.equal((await posting).status, 400);
        } finally {
          commitArchive.resolve();
          await markedArchived;
          waitForLookup.mock.restore();
          await archiveOfficeProduct(adminActor, 1, false);
        }

        const productLocked = Promise.withResolvers<void>();
        const commitRequest = Promise.withResolvers<void>();
        subtest.mock.method(
          productCatalogRepository,
          'findForSubmission',
          async (...args: Parameters<typeof findProduct>) => {
            const product = await findProduct(...args);
            productLocked.resolve();
            await commitRequest.promise;
            return product;
          }
        );
        const posting = post(input);
        let archiving: Promise<string> | undefined;
        try {
          await Promise.race([
            productLocked.promise,
            posting.then(() => assert.fail('Product lock was not held')),
          ]);
          const lockUnavailable = (error: unknown) =>
            error instanceof Error &&
            (error.cause as { code?: string } | undefined)?.code === '55P03';
          await assert.rejects(
            db.execute(
              dbSql`select id from products where id = 1 for update nowait`
            ),
            lockUnavailable
          );
          // A seed must not acquire consent and then wait on this product.
          await assert.rejects(
            db.transaction((tx) =>
              tx.execute(
                dbSql`lock table consent_documents in share row exclusive mode nowait`
              )
            ),
            lockUnavailable
          );
          archiving = archiveOfficeProduct(adminActor, 1, true);
          commitRequest.resolve();
          const response = await posting;
          assert.equal(response.status, 201);
          const created = await response.json();
          await archiving;
          const retry = await post(input);
          assert.equal(retry.status, 201);
          assert.deepEqual(await retry.json(), created);
          const [history] = (
            await sql(
              'select count(*)::int as count from request_status_history where request_id = $1',
              [created.id]
            )
          ).rows;
          assert.equal(history.count, 1);
        } finally {
          commitRequest.resolve();
          await posting;
          await archiving;
          await archiveOfficeProduct(adminActor, 1, false);
        }
      }
    );

    await t.test(
      'client pagination returns the last remaining page when the current one disappears',
      async () => {
        const { pagedClientList } =
          await import('../infra/office/clients.queries');
        const {
          rows: [staffAccount],
        } = await sql(
          "select id from users where email = 'admin@example.test'"
        );
        assert.equal(
          (await pagedClientList({ q: '№' + staffAccount.id })).total,
          0
        );
        assert.equal(
          (await pagedClientList({ q: '№' + staffAccount.id }, true)).rows[0]
            ?.id,
          staffAccount.id
        );
        await sql(`
        insert into users(name, email, phone, password_hash, role_id)
        select 'Клиент', 'pagination-' || n || '@example.test',
          '+7 999 123 45 67', 'test', roles.id
        from generate_series(1, 31) n cross join roles where roles.name = 'user'
      `);
        const search = { q: 'pagination-', page: '2' };
        const before = await pagedClientList(search);
        assert.equal(before.page, 2);
        assert.equal(before.rows.length, 1);
        await sql(
          "delete from users where email = 'pagination-31@example.test'"
        );
        const after = await pagedClientList(search);
        assert.equal(after.page, 1);
        assert.equal(after.total, 30);
        assert.equal(after.rows.length, 30);
      }
    );

    await t.test(
      'catalog constraints require valid values and explicit publication',
      async () => {
        const insertProduct = `
        insert into products (name, price, slug, height_mm, width_mm, length_mm,
          users_min, users_max, weight_kg, performance_m_3_per_day, peak_flow_l,
          energy_consumption_kwt_per_day, depth_inflow_cm)
        values ('Проверка модели', $1, 'audit-draft', $2, 1, 1, 1, $3, 1, $4, 1, $5, 1)
        returning published_at
      `;
        const valid = [1000, 1, 2, 1, 0];
        for (const [index, value, constraint] of [
          [0, -1, 'products_positive_price'],
          [0, 'NaN', 'products_positive_price'],
          [1, 0, 'products_positive_dimensions'],
          [2, 0, 'products_users_range'],
          [3, 'Infinity', 'products_finite_performance'],
          [4, 'NaN', 'products_finite_energy_consumption'],
        ] as const) {
          const input = valid.map((original, position) =>
            position === index ? value : original
          );
          await assert.rejects(sql(insertProduct, input), {
            code: '23514',
            constraint,
          });
        }
        const {
          rows: [draft],
        } = await sql(insertProduct, valid);
        assert.equal(draft.published_at, null);
        const { productCatalogRepository } =
          await import('@/modules/products/infra/product-catalog.repo');
        assert.equal(
          await productCatalogRepository.findBySlug('audit-draft'),
          undefined
        );
      }
    );

    await t.test(
      'a published review follows a correction to the completed work',
      async () => {
        const {
          rows: [product],
        } = await sql(`
        update products set published_at = now() where slug = 'audit-draft' returning id
      `);
        assert.ok(product);
        const {
          rows: [review],
        } = await sql('select id from reviews where request_id = $1', [
          requestId,
        ]);
        assert.ok(review);
        const { publishedReviewRows } =
          await import('@/modules/reviews/application/review-publication');
        await sql(
          `
        update reviews set status = 'accepted', publication_consent_at = now(),
           publication_consent_version = $2, publication_consent = $3,
          publication_consent_document_id = $4,
          published_at = now()
        where id = $1
      `,
          [
            review.id,
            reviewConsentVersion,
            {
              ...publicationConsent,
              author: { ...publicationConsent.author, showPhoto: false },
            },
            initialPublicationDocument?.id,
          ]
        );
        assert.ok(
          !(await publishedReviewRows('test-model')).some(
            ({ id }) => id === review.id
          )
        );
        await sql(
          'update reviews set is_example = true, publication_consent = null where id = $1',
          [review.id]
        );
        assert.ok(
          (await publishedReviewRows('test-model')).some(
            ({ id }) => id === review.id
          )
        );
        await sql(
          'update reviews set is_example = false, publication_consent = $2 where id = $1',
          [review.id, publicationConsent]
        );
        assert.ok(
          (await publishedReviewRows('test-model')).some(
            ({ id }) => id === review.id
          )
        );
        await executeOfficeCommand(adminToken, {
          operation: 'correct',
          requestId,
          productId: product.id,
          summary: 'Работы на другой установке',
          reason: 'Исправление привязки',
        });
        assert.ok(
          !(await publishedReviewRows('test-model')).some(
            ({ id }) => id === review.id
          )
        );
        assert.deepEqual(
          (await publishedReviewRows('audit-draft')).map(({ id }) => id),
          [review.id]
        );
      }
    );

    await t.test(
      'a maintenance request can record and clear a follow-up',
      async () => {
        const {
          rows: [consent],
        } = await sql(`select id,
        to_char(now() at time zone 'Europe/Moscow', 'YYYY-MM-DD"T"HH24:MI') as consent_at,
        to_char((now() + interval '1 hour') at time zone 'Europe/Moscow', 'YYYY-MM-DD"T"HH24:MI') as next_contact
        from consent_documents where published_at is not null order by published_at desc, id desc limit 1`);
        const { id } = await executeOfficeCommand(adminToken, {
          operation: 'manualRequest',
          key: randomUUID(),
          name: 'Клиент',
          phone: '+79991234567',
          topicId: 2,
          locality: 'Клин',
          address: 'Лесная, 2',
          text: '',
          source: 'phone',
          evidence: 'Подтверждено по телефону',
          consentVersionId: consent.id,
          consentAt: consent.consent_at,
        });
        const created = await requestOverview(Number(id));
        assert.equal(created?.request.userId, null);
        await executeOfficeCommand(adminToken, {
          operation: 'contact',
          requestId: id,
          summary: 'Договорились перезвонить',
          nextContactAction: 'retry',
          nextContactAt: consent.next_contact,
        });
        assert.ok((await requestOverview(Number(id)))?.request.nextContactAt);
        await executeOfficeCommand(adminToken, {
          operation: 'contact',
          requestId: id,
          summary: 'Повторный звонок не требуется',
          nextContactAction: 'clear',
        });
        assert.equal(
          (await requestOverview(Number(id)))?.request.nextContactAt,
          null
        );
      }
    );

    await t.test(
      'staff can see open phone matches and retry the same manual submission without a duplicate',
      async () => {
        await executeOfficeCommand(adminToken, {
          operation: 'role',
          userId: 3,
          expectedRole: 'user',
          role: 'manager',
        });
        const {
          rows: [consent],
        } = await sql(`select id,
          to_char(now() at time zone 'Europe/Moscow', 'YYYY-MM-DD"T"HH24:MI') as consent_at
          from consent_documents where published_at is not null order by published_at desc, id desc limit 1`);
        const command = {
          operation: 'manualRequest',
          key: randomUUID(),
          name: 'Клиент',
          phone: '+76581234567',
          topicId: 2,
          locality: 'Посёлок для проверки дублей',
          address: 'Лесная, 2',
          text: '',
          source: 'phone',
          evidence: 'Подтверждено по телефону',
          consentVersionId: consent.id,
          consentAt: consent.consent_at,
        };
        assert.deepEqual(await findOpenRequestsByPhone(command.phone), []);
        const [created, retry] = await Promise.all([
          executeOfficeCommand(actor, command),
          executeOfficeCommand(actor, command),
        ]);
        const firstMatch = await findOpenRequestsByPhone(command.phone);
        assert.equal(firstMatch[0].total, 1);
        assert.equal(
          (await requestOverview(Number(created.id)))?.request.userId,
          null
        );
        assert.equal(created.id, retry.id);
        assert.equal(
          Number(Boolean(created.replayed)) + Number(Boolean(retry.replayed)),
          1
        );
        const { rows: alternativeFormats } = await sql(
          `insert into requests (name, phone, topic_id, locality, consent_document_id)
           values ('Клиент', '8 (658) 123-45-67', 2, 'Истра', $1),
                  ('Клиент', '6581234567', 2, 'Истра', $1)
           returning id`,
          [consent.id]
        );
        const { createPublicRequest } =
          await import('@/modules/requests/application/create-request');
        const publicRequest = {
          submissionId: randomUUID(),
          name: 'Клиент с другим номером',
          phone: '(+65) 8123 4567',
          locality: 'Истра',
          topicId: 2,
          productId: null,
          text: '',
          consentVersionId: consent.id,
        };
        const firstPublicSubmission = await createPublicRequest(
          publicRequest,
          1
        );
        assert.equal(firstPublicSubmission.kind, 'saved');
        assert.deepEqual(
          await createPublicRequest(publicRequest, 1),
          firstPublicSubmission
        );
        assert.equal(
          (await requestOverview(firstPublicSubmission.id))?.request.userId,
          1
        );
        await sql(
          `insert into requests (name, phone, topic_id, locality, consent_document_id)
           select 'Клиент с другим номером', phone, 2, 'Истра', $1
           from (values ('+1 6581234567'), ('+8 6581234567')) as numbers(phone)
           cross join generate_series(1, 2)`,
          [consent.id]
        );
        const matches = await findOpenRequestsByPhone(command.phone);
        assert.deepEqual(
          matches.slice(0, 3).map(({ id }) => id),
          [alternativeFormats[1].id, alternativeFormats[0].id, created.id]
        );
        const separate = await executeOfficeCommand(actor, {
          ...command,
          key: randomUUID(),
        });
        assert.notEqual(separate.id, created.id);
        await executeOfficeCommand(actor, {
          operation: 'close',
          requestId: created.id,
          closeReason: 'declined',
          summary: 'Клиент отказался',
        });
        assert.ok(
          !(await findOpenRequestsByPhone(command.phone)).some(
            ({ id }) => id === created.id
          )
        );
        for (const total of [5, 7]) {
          await sql(
            `insert into requests (name, phone, topic_id, locality, consent_document_id, next_contact_at)
             select 'Клиент', $1, 2, 'Истра', $2, now() from generate_series(1, 2)`,
            [command.phone, consent.id]
          );
          const preview = await findOpenRequestsByPhone(command.phone);
          const queue = await requestList(
            { exactPhone: command.phone, status: 'open' },
            3
          );
          assert.equal(preview.length, 5);
          assert.ok(preview[0].nextContactAt);
          assert.equal(preview[0].total, total);
          assert.equal(queue.total, total);
          assert.deepEqual(
            preview.map((row) => row.id),
            queue.rows.slice(0, 5).map((row) => row.request.id)
          );
        }
      }
    );

    await t.test(
      'account suggestions distinguish a local number from an international number',
      async () => {
        await sql(`insert into users(name, email, phone, password_hash, role_id)
        select 'Клиент', contact.email, contact.phone, 'test', roles.id
        from roles cross join (values
          ('local-phone@example.test', '8 (658) 123-45-67'),
          ('international-phone@example.test', '(+65) 8123 4567')
        ) as contact(email, phone)
        where roles.name = 'user'`);
        assert.deepEqual(
          (await clientAccountsByPhone('+76581234567')).map(
            ({ email }) => email
          ),
          ['local-phone@example.test']
        );
        assert.deepEqual(
          (await clientAccountsByPhone('+65 8123 4567')).map(
            ({ email }) => email
          ),
          ['international-phone@example.test']
        );
      }
    );

    await t.test(
      'role revocation returns open assignments to the queue atomically',
      async () => {
        const {
          rows: [open, closed, closedWithActiveAssignee],
        } = await sql(`
        INSERT INTO requests (name, phone, topic_id, locality, consent_document_id, status, assignee_id)
        VALUES ('Клиент для передачи', '+79991234561', 1, 'Истра', 1, 'new', 3),
               ('Закрыто до передачи', '+79991234561', 1, 'Истра', 1, 'cancelled', 3),
               ('Закрыто администратором', '+79991234561', 1, 'Истра', 1, 'cancelled', 4)
        RETURNING id
      `);
        for (const [expectedRole, role] of [
          ['manager', 'admin'],
          ['admin', 'manager'],
        ]) {
          const promotion = await executeOfficeCommand(adminToken, {
            operation: 'role',
            userId: 3,
            expectedRole,
            role,
          });
          assert.equal(promotion.affectedAssignments, undefined);
          assert.equal(await openAssignmentCount(3), 1);
        }
        const change = {
          operation: 'role',
          userId: 3,
          expectedRole: 'manager',
          role: 'user',
        };
        const result = await executeOfficeCommand(adminToken, change);
        assert.equal(result.affectedAssignments, 1);
        assert.equal(
          (await requestOverview(open.id))?.request.assigneeId,
          null
        );
        await assert.rejects(requireRole(actor, ['manager']), {
          code: 'forbidden',
        });
        assert.equal((await requestOverview(closed.id))?.request.assigneeId, 3);

        for (const { id } of [closed, closedWithActiveAssignee]) {
          await executeOfficeCommand(adminToken, {
            operation: 'reopen',
            requestId: id,
            reason: 'Клиент снова обратился',
          });
        }
        const reopened = await requestList(
          { view: 'unassigned', q: `№${closed.id}` },
          4
        );
        assert.equal(reopened.rows[0]?.request.status, 'in_progress');
        assert.equal(reopened.rows[0]?.request.assigneeId, null);
        assert.equal(
          (await requestOverview(closedWithActiveAssignee.id))?.request
            .assigneeId,
          4
        );

        const { auditRows } = await import('../infra/office/audit.queries');
        const audit = await auditRows({
          auditEntity: 'request',
          objectId: String(open.id),
        });
        assert.equal(audit.total, 1);
        assert.deepEqual(audit.rows[0].entry.change, {
          from: 3,
          to: null,
          reason: 'Отзыв роли',
        });
        const direct = await auditRows({
          eventId: String(audit.rows[0].entry.id),
        });
        assert.equal(direct.total, 1);
        assert.equal(direct.rows[0].entry.id, audit.rows[0].entry.id);
      }
    );

    await t.test(
      'access after closure exposes only the intended outcome, including after corrections',
      async () => {
        const {
          rows: [guest],
        } = await sql(`
          insert into requests(name, phone, topic_id, locality, consent_document_id, status)
          values ('Вера', '+79991234561', 2, 'Истра', 1, 'in_progress') returning id
        `);
        const requestId = guest.id;
        const command = (fields: Record<string, unknown>) =>
          executeOfficeCommand(adminToken, { requestId, ...fields });
        await command({
          operation: 'estimate',
          equipment: '89000,00',
          installation: '24000.00',
          extras: '5500',
        });
        const visible = async () =>
          (await getClientRequests(1)).find(({ id }) => id === requestId);
        await command({ operation: 'contact', summary: 'Служебное: попытка' });
        await command({ operation: 'note', summary: 'Служебное: заметка' });
        await command({
          operation: 'close',
          closeReason: 'other',
          summary: 'Служебное: закрытие',
          clientClosureNote: 'Пояснение',
        });
        assert.equal(await visible(), undefined);
        const closed = await requestOverview(requestId);
        assert.ok(closed);
        await command({
          operation: 'linkAccount',
          userId: 1,
          revision: closed.request.revision,
          key: randomUUID(),
        });
        assert.equal((await visible())?.outcome, 'Пояснение');
        const correction = {
          operation: 'correct',
          summary: 'Служебное: уточнение',
          reason: 'Служебное: причина',
        };
        await command({
          ...correction,
          clientClosureNote: 'Обновлённое пояснение',
        });
        assert.equal((await visible())?.outcome, 'Обновлённое пояснение');
        await command({ ...correction, clientClosureNote: '' });
        assert.equal((await visible())?.outcome, null);
        assert.equal(
          (await requestOverview(requestId))?.request.outcome,
          correction.summary
        );
        await command({
          operation: 'reopen',
          reason: 'Служебное: возобновление',
        });
        await command({
          operation: 'finish',
          outcome: 'Работы выполнены',
          productId: 1,
          key: randomUUID(),
        });
        assert.equal((await visible())?.outcome, 'Работы выполнены');
        await command({ ...correction, summary: 'Оборудование установлено' });
        await command({
          operation: 'contact',
          summary: 'Служебное: после завершения',
        });
        const result = await visible();
        assert.equal(result?.status, 'completed');
        assert.equal(result?.outcome, 'Оборудование установлено');
        assert.doesNotMatch(JSON.stringify(result), /Служебное/);
        const saved = (await requestOverview(requestId))?.request;
        assert.ok(saved);
        assert.equal(saved.nextContactAt, null);
        const { calculateEstimate } =
          await import('../domain/request-estimate');
        assert.equal(
          calculateEstimate({
            equipment: saved.estimateEquipment,
            installation: saved.estimateInstallation,
            extras: saved.estimateExtras,
          }).total,
          11850000
        );
      }
    );

    await t.test(
      'the client sees recent active requests and only explicitly shared closure text',
      async () => {
        const {
          rows: [client],
        } = await sql(`
          insert into users(name, email, phone, password_hash, role_id)
          select 'Клиент', 'account-summary@example.test', '+79991234563', 'test', id
          from roles where name = 'user' returning id
        `);
        const {
          rows: [latest, earliest, middle, second, legacy],
        } = await sql(
          `insert into requests
            (user_id, name, phone, topic_id, locality, consent_document_id, product_id, status, created_at, outcome)
           values
            ($1,'Клиент','+79991234563',1,'Истра',1,1,'in_progress','2026-04-04',null),
            ($1,'Клиент','+79991234563',1,'Истра',1,null,'new','2026-04-01',null),
            ($1,'Клиент','+79991234563',1,'Истра',1,null,'new','2026-04-02',null),
            ($1,'Клиент','+79991234563',1,'Истра',1,null,'new','2026-04-03',null),
            ($1,'Клиент','+79991234563',1,'Истра',1,null,'cancelled','2026-04-05','Внутренний комментарий')
           returning id`,
          [client.id]
        );
        const summary = await getClientRequestSummary(client.id);
        assert.deepEqual(
          summary.map(({ id }) => id),
          [latest.id, second.id, middle.id]
        );
        assert.equal(summary[0].groupCount, 4);
        const active = await getClientRequests(client.id, 'active');
        assert.deepEqual(
          active.map(({ id }) => id),
          [latest.id, second.id, middle.id, earliest.id]
        );
        assert.equal(active[0].model, 'ТАНОС 5');

        await executeOfficeCommand(adminToken, {
          operation: 'close',
          requestId: latest.id,
          closeReason: 'unreachable',
          summary: 'Внутренняя запись звонка',
          clientClosureNote: 'Не удалось дозвониться по указанному телефону.',
        });
        const closed = await getClientRequests(client.id, 'closed');
        assert.deepEqual(
          closed.map(({ id, outcome }) => [id, outcome]),
          [
            [latest.id, 'Не удалось дозвониться по указанному телефону.'],
            [legacy.id, null],
          ]
        );
        assert.ok(
          !(await getClientRequests(1)).some(({ id }) => id === latest.id)
        );

        await executeOfficeCommand(adminToken, {
          operation: 'reopen',
          requestId: latest.id,
          reason: 'Клиент снова обратился',
        });
        assert.equal(
          (await requestOverview(latest.id))?.request.clientClosureNote,
          null
        );
      }
    );

    await t.test(
      'knowledge sync supports renames and identical files at different paths',
      async (t) => {
        const { embeddingService } =
          await import('@/modules/ai/infra/embedding-provider');
        const embed = t.mock.method(
          embeddingService,
          'embedChunks',
          async (chunks: string[]) =>
            chunks.map(() => [1, ...Array<number>(383).fill(0)])
        );
        const { syncKnowledge } =
          await import('@/modules/ai/application/knowledge/sync-knowledge');
        const markdown =
          '---\ntitle: Обслуживание\n---\n\n# Инструкция\nТекст инструкции.';
        await syncKnowledge([{ path: 'old.md', markdown }]);
        const {
          rows: [original],
        } = await sql(
          "select id from knowledge_documents where path = 'old.md'"
        );
        await syncKnowledge([
          { path: 'renamed.md', markdown },
          { path: 'copy.md', markdown },
        ]);
        const {
          rows: [result],
        } = await sql(`
        select array_agg(distinct d.path order by d.path) as paths,
          count(distinct d.content_hash)::int as hashes,
          count(distinct d.id) filter (where c.id is not null)::int as indexed
        from knowledge_documents d left join knowledge_chunks c on c.document_id = d.id
      `);
        assert.deepEqual(result.paths, ['copy.md', 'renamed.md']);
        assert.equal(result.hashes, 1);
        assert.equal(result.indexed, 2);
        assert.equal(
          (
            await sql(
              'select id from knowledge_chunks where document_id = $1',
              [original.id]
            )
          ).rowCount,
          0
        );

        const snapshot = [
          { path: 'renamed.md', markdown },
          { path: 'copy.md', markdown },
        ];
        const calls = embed.mock.callCount();
        assert.equal((await syncKnowledge(snapshot)).skipped, 2);
        assert.equal(embed.mock.callCount(), calls);
        await assert.rejects(syncKnowledge([]), /Empty knowledge directory/);
        await assert.rejects(
          syncKnowledge([{ path: 'invalid.md', markdown: 'invalid' }]),
          /invalid.md/
        );

        const changed = [{ path: 'new.md', markdown }, ...snapshot];
        embed.mock.mockImplementationOnce(async () => {
          throw new Error('inference failed');
        });
        await assert.rejects(syncKnowledge(changed), /inference failed/);
        assert.equal((await syncKnowledge(snapshot)).skipped, 2);
        const parallel = await Promise.all([
          syncKnowledge(changed),
          syncKnowledge(changed),
        ]);
        assert.equal(
          parallel.reduce((sum, stats) => sum + stats.added, 0),
          1
        );
        assert.equal(
          parallel.reduce((sum, stats) => sum + stats.skipped, 0),
          5
        );
      }
    );

    await t.test(
      'reassigning a request hides its link from the review author',
      async () => {
        const request = await requestOverview(1);
        assert.ok(request);
        await executeOfficeCommand(adminToken, {
          operation: 'relinkAccount',
          requestId: request.request.id,
          revision: request.request.revision,
          userId: 2,
          reason: 'Исправление привязки',
          key: randomUUID(),
        });

        const existingReview = (await getClientReviews(1)).find(
          ({ id }) => id === purchaseReview.id
        );
        assert.ok(existingReview);
        assert.equal(existingReview.requestId, null);
        assert.equal(existingReview.requestTopic, null);
        assert.deepEqual(await getClientReviews(2), []);
      }
    );

    await t.test(
      'an invite waiting for a review to commit is not issued',
      async () => {
        const {
          rows: [{ id }],
        } = await sql(`
          insert into requests(name, phone, topic_id, locality, consent_document_id, status)
          values ('Клиент', '+79991234567', 1, 'Истра', 1, 'completed') returning id
        `);
        const writer = await db.$client.connect();
        try {
          await writer.query('begin');
          await writer.query(
            'select id from requests where id = $1 for update',
            [id]
          );
          await writer.query(
            'insert into reviews(request_id, avatar_path) values ($1, $2)',
            [id, randomUUID()]
          );
          // Commit only after the invite query has taken its statement snapshot.
          async function commitWhenBlocked() {
            const deadline = Date.now() + 5000;
            while (Date.now() < deadline) {
              const blocked = await writer.query(`
                select 1 from pg_locks
                where not granted and pg_backend_pid() = any(pg_blocking_pids(pid))
              `);
              if (blocked.rowCount) return writer.query('commit');
            }
            assert.fail('Invite did not wait for the review');
          }
          const [invite] = await Promise.all([
            db.transaction((tx) =>
              reviewRepository.createForCompletedRequest(tx, id, 0)
            ),
            commitWhenBlocked(),
          ]);
          assert.equal(invite, null);
          const issued = await sql(
            'select id from review_invites where request_id = $1',
            [id]
          );
          assert.equal(issued.rowCount, 0);
        } finally {
          writer.release(true);
        }
      }
    );

    await t.test(
      'reloading products preserves recommendations selected by an admin',
      async () => {
        const { seedProducts } =
          await import('../../../../scripts/seed/tasks/seed-products');
        const load = () =>
          db.transaction((tx) => seedProducts(tx, async () => randomUUID()));
        const selection = async () => {
          const result = await sql(
            'select slug from products where recommended order by slug'
          );
          return result.rows.map(({ slug }) => slug);
        };
        await load();
        assert.ok((await selection()).includes('tanos-3'));
        await sql(`
          update products set recommended = (slug = 'test-model')
          where slug in ('test-model', 'tanos-3')
        `);
        const chosen = await selection();
        await load();
        assert.deepEqual(await selection(), chosen);
      }
    );
  }
);
