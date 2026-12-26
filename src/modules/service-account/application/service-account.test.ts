import { randomUUID } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assert, expect, test, vi } from 'vitest';
import { NextRequest } from 'next/server';
import sharp from 'sharp';
import { prepareTestDatabase } from '@/shared/infra/testing/test-database';
import { workflowStep } from '@/shared/infra/testing/workflow-step';

vi.mock('redis', () => ({
  createClient: () => ({
    isReady: true,
    on: () => {},
    eval: async () => 0,
  }),
}));

const testDb = process.env.SERVICE_TEST_DB_URL || process.env.TEST_DB_URL;

test(
  'request workflow and review ownership with PostgreSQL',
  { skip: !testDb, timeout: 60_000 },
  async (t) => {
    assert.ok(testDb);
    const step = workflowStep.bind(null, t);
    const db = await prepareTestDatabase(testDb);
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
    await step(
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
        expect(snapshot.currentId).toBe(null);
        expect(await getOfficeDocumentSource('privacy')).toStrictEqual({
          id: null,
          text: '',
        });
        const summaries = await listOfficeDocumentSummaries();
        expect(summaries.length).toBe(3);
        expect(summaries.find((row) => row.kind === 'privacy')).toStrictEqual({
          kind: 'privacy',
          current: undefined,
          drafts: [second.id, first.id],
        });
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
        await expect(publish({ id: 3, authVersion: 0 })).rejects.toMatchObject({
          code: 'forbidden',
        });
        const [published, replay] = await Promise.all([publish(), publish()]);
        expect(published.id).toBe(first.id);
        expect(published).toStrictEqual(replay);
        await expect(
          publishOfficeDocument(
            actor,
            'privacy',
            second.id,
            second.text,
            false,
            randomUUID(),
            null
          )
        ).rejects.toMatchObject({ reload: true });
        expect((await documents.find(second.id)).publishedAt).toBe(null);
        expect(await getOfficeDocumentSource('privacy')).toStrictEqual({
          id: first.id,
          text: first.text,
        });
        const current = (await listOfficeDocumentSummaries()).find(
          (row) => row.kind === 'privacy'
        )?.current;
        expect(current).toStrictEqual({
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
    await step('legal seed leaves one unpublished draft', async () => {
      await db.transaction((tx) => seedLegalDocuments(tx));
      expect(await getCurrentReviewPublicationDocument()).toBeFalsy();
      const { LegalDocumentRepository } =
        await import('@/modules/legal-documents/infra/repositories/legal-document.repo');
      const documents = new LegalDocumentRepository(db, 'review-publication');
      expect(await documents.listRevisionOptions()).toEqual([
        { id: 1, publishedAt: null },
      ]);
      await documents.publishDraft(1, 4);
    });
    const initialPublicationDocument =
      await getCurrentReviewPublicationDocument();
    expect(initialPublicationDocument?.id).toBe(1);
    expect(initialPublicationDocument?.text ?? '').toMatch(
      /Что будет опубликовано/
    );
    const actor = 'a'.repeat(43);
    const customer = 'c'.repeat(43);
    const adminToken = 'd'.repeat(43);
    vi.spyOn(sessionRepository, 'findIdentity').mockImplementation(
      async (token: string) => {
        if (token === actor) return { userId: 3, authVersion: 0 };
        if (token === adminToken) return { userId: 4, authVersion: 0 };
        if (token === customer) return { userId: 1, authVersion: 0 };
        return null;
      }
    );
    const { requireRole } =
      await import('@/modules/auth/application/require-role');
    const adminActor = await requireRole(adminToken, ['admin']);

    await step('manual intake loads only client name and phone', async () => {
      expect(await manualRequestClient(1)).toStrictEqual({
        name: 'Клиент',
        phone: '+7 999 123 45 67',
      });
      expect(await manualRequestClient(3)).toBe(null);
      expect(await manualRequestClient(4)).toBe(null);
      expect(await manualRequestClient(99999)).toBe(null);
    });

    await expect(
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
      })
    ).rejects.toMatchObject({ code: 'forbidden' });

    const purchase = {
      operation: 'finish',
      key: randomUUID(),
      requestId: 1,
      productId: 1,
      outcome: 'Подтверждена покупка',
      performedOn: moscowDate(),
    } as const;
    await expect(
      executeOfficeCommand(customer, purchase)
    ).rejects.toMatchObject({
      code: 'forbidden',
    });
    expect(await executeOfficeCommand(actor, purchase)).toStrictEqual({
      id: 1,
    });
    expect(await executeOfficeCommand(actor, purchase)).toStrictEqual({
      id: 1,
      replayed: true,
    });
    expect(await getClientRequests(2)).toStrictEqual([]);
    expect(await reviewRepository.canReview(3, 1)).toBe(false);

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
    expect((await requestOverview(requestId))?.request.status).toBe(
      'in_progress'
    );
    const [dashboardBefore, unassigned] = await Promise.all([
      officeDashboard({}, 3),
      requestList({ view: 'unassigned' }, 3),
    ]);
    expect(dashboardBefore.counts?.unassigned).toBe(unassigned.total);
    await sql(
      `UPDATE requests SET next_contact_at = now() - interval '2 hours' WHERE id = 2`
    );
    await sql(
      `UPDATE requests SET next_contact_at = now() - interval '1 hour' WHERE id = $1`,
      [requestId]
    );
    const overdue = await requestList({ view: 'overdue', page: '2' }, 3);
    expect(overdue.page).toBe(1);
    expect(overdue.rows.map(({ request }) => request.id)).toStrictEqual([
      2,
      requestId,
    ]);
    const latestContactFirst = await requestList(
      { view: 'overdue', sort: 'contact-desc' },
      3
    );
    expect(
      latestContactFirst.rows.map(({ request }) => request.id)
    ).toStrictEqual([requestId, 2]);
    const allByLatestContact = await requestList({ sort: 'contact-desc' }, 3);
    expect(
      allByLatestContact.rows.slice(0, 2).map(({ request }) => request.id)
    ).toStrictEqual([requestId, 2]);
    const closedByLatest = await requestList(
      { status: 'closed', sort: 'closed-desc' },
      3
    );
    expect(closedByLatest.rows.map(({ request }) => request.id)).toStrictEqual([
      1, 3,
    ]);
    const {
      pagedClientList,
      clientList,
      clientDetailResources,
      openAssignmentCount,
    } = await import('../infra/office/clients.queries');
    expect(
      (await pagedClientList({}, true)).rows.map(({ id }) => id)
    ).toStrictEqual([4, 3]);
    expect((await pagedClientList({ accessRole: 'all' }, true)).total).toBe(4);
    expect((await pagedClientList({ accessRole: 'user' }, true)).total).toBe(2);
    expect(
      (await clientList({ accessRole: 'all' }, 12)).map(({ id }) => id)
    ).toStrictEqual([2, 1]);
    await sql('UPDATE requests SET assignee_id = 3 WHERE id = 2');
    expect(await openAssignmentCount(3)).toBe(2);
    expect(await (await clientDetailResources(3))?.requests).toStrictEqual([]);
    await sql('UPDATE requests SET assignee_id = NULL WHERE id = 2');
    const history = await (await clientDetailResources(1))?.requests;
    assert.ok(history);
    expect(
      history
        .filter(
          ({ status }) => status === 'completed' || status === 'cancelled'
        )
        .map(({ id, locality, outcome, closedAt }) => [
          id,
          locality,
          outcome,
          Boolean(closedAt),
        ])
    ).toStrictEqual([
      [1, 'Истра', purchase.outcome, true],
      [3, 'Истра', null, false],
    ]);
    const clientsWithOpenRequests = await pagedClientList({
      withOpenRequests: 'yes',
      sort: 'open-requests-desc',
    });
    expect(
      clientsWithOpenRequests.rows.map(({ id, openRequests }) => [
        id,
        openRequests,
      ])
    ).toStrictEqual([[1, 1]]);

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
    expect(await executeOfficeCommand(actor, finish)).toStrictEqual({
      id: requestId,
    });
    expect(await executeOfficeCommand(actor, finish)).toStrictEqual({
      id: requestId,
      replayed: true,
    });
    const completed = (await getClientRequests(1)).find(
      ({ id }) => id === requestId
    );
    expect(completed?.status).toBe('completed');
    expect(completed?.outcome).toBe('Проверили оборудование');
    expect(
      (await getClientRequestHistory(1))
        .filter((entry) => entry.requestId === requestId)
        .map(({ status }) => status)
    ).toStrictEqual(['completed', 'in_progress']);
    expect((await requestOverview(requestId))?.request.nextContactAt).toBe(
      null
    );
    const guest = await executeOfficeCommand(actor, {
      ...purchase,
      requestId: 2,
      key: randomUUID(),
    });
    expect(guest.id).toBe(2);
    const guestDetail = await requestOverview(2);
    assert.ok(guestDetail);
    expect(guestDetail.account).toBe(null);
    const { clientAccountsByPhone } =
      await import('../infra/office/clients.queries');
    expect(
      (await clientAccountsByPhone('8 (999) 123-45-67')).map(({ id }) => id)
    ).toStrictEqual([1]);
    expect(await clientAccountsByPhone('+19991234567')).toStrictEqual([]);
    expect(await clientAccountsByPhone('+79991234569')).toStrictEqual([]);
    await sql(`insert into users(name, email, phone, password_hash, role_id)
      select 'Другой владелец номера', 'same-phone@example.test', '89991234567', 'test', id
      from roles where name = 'user'`);
    expect(
      (await clientAccountsByPhone(guestDetail.request.phone)).length
    ).toBe(2);
    expect((await requestOverview(2))?.account).toBe(null);
    await sql("delete from users where email = 'same-phone@example.test'");
    const link = {
      operation: 'linkAccount',
      requestId: 2,
      revision: guestDetail.request.revision,
      userId: 2,
      key: randomUUID(),
    };
    await expect(executeOfficeCommand(customer, link)).rejects.toMatchObject({
      code: 'forbidden',
    });
    expect(await executeOfficeCommand(actor, link)).toStrictEqual({
      id: 2,
    });
    expect(await executeOfficeCommand(actor, link)).toStrictEqual({
      id: 2,
      replayed: true,
    });
    await expect(
      executeOfficeCommand(actor, {
        ...link,
        revision: link.revision + 1,
        key: randomUUID(),
        userId: 1,
      })
    ).rejects.toThrow(/Сначала отвяжите текущий аккаунт/);
    expect((await requestOverview(2))?.account?.id).toBe(2);
    expect(
      (
        await sql(
          "select actor_id, change from service_audit where operation = 'linkAccount' and target_id = '2'"
        )
      ).rows
    ).toStrictEqual([{ actor_id: 3, change: { from: null, to: 2 } }]);
    expect((await getClientRequests(2)).some(({ id }) => id === 2)).toBe(true);
    const unlink = {
      operation: 'unlink',
      requestId: 2,
      reason: 'Проверка исправления привязки',
    };
    await expect(executeOfficeCommand(actor, unlink)).rejects.toMatchObject({
      code: 'forbidden',
    });
    await executeOfficeCommand(adminToken, unlink);
    expect((await getClientRequests(2)).some(({ id }) => id === 2)).toBe(false);
    expect(await reviewRepository.canReview(requestId, 1)).toBe(true);
    expect(await reviewRepository.canReview(requestId, 2)).toBe(false);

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
    expect(
      initialInvites.filter(({ status }) => status === 'fulfilled').length
    ).toBe(1);
    const initial = initialInvites.find(({ status }) => status === 'fulfilled');
    assert.ok(initial?.status === 'fulfilled');
    const conflict = initialInvites.find(({ status }) => status === 'rejected');
    assert.ok(conflict?.status === 'rejected');
    expect(conflict.reason.message).toMatch(/Состояние приглашения изменилось/);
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
    expect(await getReviewInviteState(oldToken)).toBe('invalid');
    const token = reissued.path.split('/').at(-1)!;
    expect(await getReviewInviteState(token)).toBe('available');
    expect(
      (
        await sql('select revoked_at from review_invites where id = $1', [
          expired.id,
        ])
      ).rows[0].revoked_at
    ).toBe(null);
    const review = {
      name: 'Клиент',
      text: 'Спасибо!',
      consentDocumentId: 1,
      avatarPath: '/media/reviews/930fc816-8784-46be-911c-e535e1f68a7e.webp',
      submissionId: randomUUID(),
    };
    expect(
      await reviewRepository.createFromAccount(requestId, {
        ...review,
        userId: 2,
      })
    ).toBe(false);
    const attempts = await Promise.all([
      reviewRepository.createFromAccount(requestId, { ...review, userId: 1 }),
      reviewRepository.create(token, { ...review, userId: null }),
    ]);
    expect(attempts.filter(Boolean).length).toBe(1);
    expect(
      await reviewRepository.hasSubmission(review.submissionId, {
        requestId,
        userId: 1,
      })
    ).toBe(attempts[0]);
    expect(
      await reviewRepository.hasSubmission(review.submissionId, { token })
    ).toBe(attempts[1]);
    expect(
      await reviewRepository.hasSubmission(review.submissionId, {
        token: oldToken,
      })
    ).toBe(false);
    expect(await getReviewInviteState(token)).toBe('used');
    expect(await reviewRepository.create(token, review)).toBe(false);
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
    await expect(
      reviewRepository.createFromAccount(1, {
        ...purchaseReviewData,
        publicationConsentDocumentId: 2,
      })
    ).rejects.toMatchObject({ currentVersionId: 1 });
    expect(
      await reviewRepository.createFromAccount(1, purchaseReviewData)
    ).toBe(true);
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
    expect(await getClientReviews(2)).toStrictEqual([]);
    const { reviewRows } = await import('../infra/office/reviews.queries');
    const accepted = await reviewRows({
      moderation: 'accepted',
      publication: 'unpublished',
      q: '№1',
    });
    expect(accepted.rows.map(({ id }) => id)).toStrictEqual([
      purchaseReview.id,
    ]);
    const allReviews = await reviewRows({});
    const oldestFirst = await reviewRows({ sort: 'oldest' });
    expect(oldestFirst.rows.map(({ id }) => id)).toStrictEqual(
      allReviews.rows.map(({ id }) => id).reverse()
    );
    expect((await reviewRows({ q: 'Спасибо!' })).total).toBe(2);
    expect((await reviewRows({ publication: 'published' })).total).toBe(0);
    expect(
      (await reviewRows({ q: 'нет совпадений' }, purchaseReview.id)).rows[0]?.id
    ).toBe(purchaseReview.id);

    await expect(
      executeOfficeCommand(adminToken, {
        operation: 'role',
        userId: 4,
        expectedRole: 'admin',
        role: 'user',
      })
    ).rejects.toThrow(/остаться администратор/);
    await expect(
      executeOfficeCommand(adminToken, {
        operation: 'role',
        userId: 3,
        expectedRole: 'user',
        role: 'admin',
      })
    ).rejects.toThrow(/Роль уже изменили/);
    await executeOfficeCommand(adminToken, {
      operation: 'role',
      userId: 3,
      expectedRole: 'manager',
      role: 'user',
    });
    await expect(
      executeOfficeCommand(adminToken, {
        operation: 'role',
        userId: 3,
        expectedRole: 'manager',
        role: 'user',
      })
    ).rejects.toThrow(/Роль уже изменили/);
    const { auditRows } = await import('../infra/office/audit.queries');
    await step(
      'office filters use review presence and request numbers',
      async () => {
        expect(
          (await requestList({ q: '№1', reviewPresence: 'yes' }, 4)).total
        ).toBe(1);
        expect(
          (await requestList({ q: '№1', reviewPresence: 'no' }, 4)).total
        ).toBe(0);
        const withoutReviews = await requestList({ reviewPresence: 'no' }, 4);
        expect(withoutReviews.total).toBe((await requestList({}, 4)).total - 2);

        const reviewEvent = { auditEntity: 'review', operation: 'accept' };
        for (const filter of [
          { q: '№1' },
          { objectId: '1' },
          { objectId: purchaseReview.id },
        ]) {
          const audit = await auditRows({ ...reviewEvent, ...filter });
          expect(audit.rows.map(({ entry }) => entry.targetId)).toStrictEqual([
            purchaseReview.id,
          ]);
          expect(audit.reviewRequestIds.get(purchaseReview.id)).toBe(1);
        }
      }
    );
    const roleAudit = await auditRows({ auditEntity: 'account', q: '3' });
    expect(
      roleAudit.rows.map(({ entry, actor: author }) => [
        entry.operation,
        entry.change,
        author?.email,
      ])
    ).toStrictEqual([
      [
        'role',
        { from: 'manager', to: 'user', affectedAssignments: 0 },
        'admin@example.test',
      ],
    ]);
    expect(
      (await auditRows({ auditEntity: 'product', operation: 'role' })).total
    ).toBe(0);
    await expect(
      executeOfficeCommand(actor, {
        operation: 'assign',
        requestId,
        assigneeId: 3,
      })
    ).rejects.toMatchObject({ code: 'forbidden' });

    await step(
      'profile and catalog photos use local files and database bindings',
      async () => {
        const directory = await mkdtemp(join(tmpdir(), 'septic-media-'));
        const { getMediaConfig } = await import('@/shared/config/env-config');
        const env = getMediaConfig();
        const previousDirectory = env.MEDIA_STORAGE_DIR;
        env.MEDIA_STORAGE_DIR = directory;
        try {
          const { PUT } = await import('@/app/api/account/avatar/route');
          const { POST } =
            await import('@/app/api/admin/products/[productId]/images/route');
          const { GET } = await import('@/app/media/[kind]/[filename]/route');
          const { localMedia } =
            await import('@/shared/infra/media/local-media');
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
          expect((await PUT(uploadRequest(accountUrl, 'PUT'))).status).toBe(
            401
          );
          expect(
            (
              await PUT(
                uploadRequest(
                  accountUrl,
                  'PUT',
                  customer,
                  'https://elsewhere.test'
                )
              )
            ).status
          ).toBe(403);
          const initial = await PUT(uploadRequest(accountUrl, 'PUT', customer));
          expect(initial.status).toBe(200);
          const { avatarPath: oldPath } = await initial.json();
          expect((await userRepository.findById(1))?.avatarPath).toBe(oldPath);
          const initialPhoto = await getMedia(oldPath);
          expect(initialPhoto.headers.get('content-type')).toBe('image/webp');
          const webp = Buffer.from(await initialPhoto.arrayBuffer());

          const replacement = await PUT(
            uploadRequest(accountUrl, 'PUT', customer)
          );
          expect(replacement.status).toBe(200);
          const { avatarPath: newPath } = await replacement.json();
          expect(newPath).not.toBe(oldPath);
          expect((await getMedia(oldPath)).status).toBe(404);
          expect(await localMedia.read('avatars', oldPath)).toBe(null);
          expect((await getMedia(newPath)).status).toBe(200);
          expect(
            await localMedia.read('avatars', '/media/avatars/../../secret.webp')
          ).toBe(null);
          expect(
            (
              await GET(new Request('http://localhost'), {
                params: Promise.resolve({
                  kind: 'avatars',
                  filename: '../secret.webp',
                }),
              })
            ).status
          ).toBe(404);

          const productUrl = '/api/admin/products/1/images';
          const params = { params: Promise.resolve({ productId: '1' }) };
          expect(
            (await POST(uploadRequest(productUrl, 'POST'), params)).status
          ).toBe(401);
          expect(
            (await POST(uploadRequest(productUrl, 'POST', actor), params))
              .status
          ).toBe(403);
          await sql(`
        INSERT INTO product_images (path, product_id, sort_order) VALUES ('/cover.webp', 1, 4);
      `);
          const absentProduct = await POST(
            uploadRequest(productUrl, 'POST', adminToken),
            {
              params: Promise.resolve({ productId: '999' }),
            }
          );
          expect(absentProduct.status).toBe(404);
          expect(await readdir(join(directory, 'products'))).toStrictEqual([]);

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
            expect((await getMedia(path)).status).toBe(404);
          expect(
            (await productCatalogRepository.findBySlug('test-model'))?.images
              .length
          ).toBe(1);
          const preview = await officeProduct(1);
          assert.ok(preview?.draft);
          await expect(
            changeOfficeGallery(1, adminActor, {
              index: 2,
              operation: 'move',
              to: 3,
              version: preview.version,
            })
          ).rejects.toThrow(/Позиция недоступна/i);
          await changeOfficeGallery(1, adminActor, {
            index: 2,
            operation: 'move',
            to: 0,
            version: preview.version,
          });
          await expect(
            changeOfficeGallery(1, adminActor, {
              index: 0,
              operation: 'move',
              to: 1,
              version: preview.version,
            })
          ).rejects.toThrow(/Галерея изменилась/);
          await expect(
            publishOfficeProduct(
              adminActor,
              1,
              preview.version,
              productPreviewSignature(preview)
            )
          ).rejects.toThrow(/Версия изменилась/);
          const moved = await officeProduct(1);
          assert.ok(moved);
          await expect(
            changeOfficeGallery(1, adminActor, {
              index: 0,
              operation: 'editPhotoAlt',
              alt: 'Устаревшее описание',
              version: preview.version,
            })
          ).rejects.toThrow(/Галерея изменилась/);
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
          await step(
            'publication checks price, gallery and current admin role',
            async () => {
              for (const stale of [
                changed,
                { ...final, images: [...final.images].reverse() },
              ]) {
                await expect(
                  publishOfficeProduct(
                    adminActor,
                    1,
                    final.version,
                    productPreviewSignature(stale)
                  )
                ).rejects.toThrow(/Версия изменилась/);
              }
              await sql(
                "UPDATE users SET role_id = (SELECT id FROM roles WHERE name = 'manager') WHERE id = $1",
                [adminActor.id]
              );
              try {
                await expect(
                  publishOfficeProduct(
                    adminActor,
                    1,
                    final.version,
                    productPreviewSignature(final)
                  )
                ).rejects.toMatchObject({ code: 'forbidden' });
                expect(await officeProduct(1)).toStrictEqual(final);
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
          await expect(
            publishOfficeProduct(
              adminActor,
              1,
              final.version,
              productPreviewSignature(final)
            )
          ).rejects.toThrow(/Версия изменилась/);
          const gallery = (
            await productCatalogRepository.findBySlug('test-model')
          )?.images;
          expect(gallery?.map(({ path }) => path)).toStrictEqual([
            preview.images[2].path,
            '/cover.webp',
            preview.images[1].path,
          ]);
          expect(gallery?.[0]?.alt).toBe('Фотография обложки');
          for (const path of paths)
            expect((await getMedia(path)).status).toBe(200);
          expect(
            (await sql('SELECT estimate_equipment FROM requests WHERE id = 1'))
              .rows[0].estimate_equipment
          ).toBe('11000.00');

          await expect(
            saveOfficeProduct(adminActor, changed.data, 1, 0)
          ).rejects.toThrow(/Черновик изменился/);
          await setOfficeProductRecommendation(adminActor, 1, true);
          await archiveOfficeProduct(adminActor, 1, true);
          const archived = await officeProduct(1);
          assert.ok(archived);
          await saveOfficeProduct(
            adminActor,
            archived.data,
            1,
            archived.version
          );
          const archivedDraft = await officeProduct(1);
          assert.ok(archivedDraft);
          await publishOfficeProduct(
            adminActor,
            1,
            archivedDraft.version,
            productPreviewSignature(archivedDraft)
          );
          expect(await productCatalogRepository.findBySlug('test-model')).toBe(
            undefined
          );
          await archiveOfficeProduct(adminActor, 1, false);
          expect((await officeProduct(1))?.product.recommended).toBe(true);
          await setOfficeProductRecommendation(adminActor, 1, false);

          await step(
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
                expect(pages.map((row) => row.product.id)).toStrictEqual(
                  expected
                );
                expect(
                  pages.find((row) => row.product.id === ids[5])?.displayName
                ).toBe('Проверка ТАНОС 10');
              }
              await sql(
                'DELETE FROM product_drafts WHERE product_id = ANY($1)',
                [ids]
              );
              await sql('DELETE FROM products WHERE id = ANY($1)', [ids]);
            }
          );

          await step(
            'catalog upload aborts and removes its file when the role changes before writing',
            async () => {
              const before = await officeProduct(1);
              const files = await readdir(join(directory, 'products'));
              const audit = await sql('SELECT count(*) FROM service_audit');
              const write = localMedia.write.bind(localMedia);
              using writeSpy = vi
                .spyOn(localMedia, 'write')
                .mockImplementation(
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
                expect(result.status).toBe(403);
                expect(writeSpy).toHaveBeenCalled();
                expect(await officeProduct(1)).toStrictEqual(before);
                expect(
                  await readdir(join(directory, 'products'))
                ).toStrictEqual(files);
                expect(
                  (await sql('SELECT count(*) FROM service_audit')).rows
                ).toStrictEqual(audit.rows);
              } finally {
                await sql(
                  "UPDATE users SET role_id = (SELECT id FROM roles WHERE name = 'admin') WHERE id = $1",
                  [adminActor.id]
                );
              }
            }
          );

          await step('deleting a product draft', async () => {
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
            expect(await officeProduct(unpublished)).toBe(null);
            expect(await localMedia.read('products', unpublishedPhoto)).toBe(
              null
            );
            expect(
              (await saveOfficeProduct(adminActor, onlyDraft.data)) >
                unpublished
            ).toBe(true);

            const privatePhoto = await localMedia.write('products', webp);
            await changeOfficeGallery(1, adminActor, {
              append: { path: privatePhoto, alt: null },
            });
            const draft = await officeProduct(1);
            assert.ok(draft?.draft);
            await expect(
              deleteOfficeProductDraft(adminActor, 1, published.version)
            ).rejects.toThrow(/Черновик изменился/);
            await deleteOfficeProductDraft(adminActor, 1, draft.version);
            const restored = await officeProduct(1);
            assert.ok(restored);
            expect(restored.draft).toBe(null);
            expect(restored.data).toStrictEqual(published.data);
            expect(restored.images).toStrictEqual(published.images);
            expect(restored.product.publishedAt).toStrictEqual(
              published.product.publishedAt
            );
            expect(await localMedia.read('products', privatePhoto)).toBe(null);
            for (const path of paths)
              expect((await getMedia(path)).status).toBe(200);
            await expect(
              saveOfficeProduct(
                adminActor,
                draft.data,
                1,
                draft.version,
                undefined,
                productDataSignature(draft.data, draft.product.officeRevision)
              )
            ).rejects.toThrow(/Черновик изменился/);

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
            await deleteOfficeProductDraft(
              adminActor,
              1,
              archivedDraft.version
            );
            expect((await officeProduct(1))?.product.deletedAt).toStrictEqual(
              archived.product.deletedAt
            );
            expect(
              await productCatalogRepository.findBySlug('test-model')
            ).toBe(undefined);
            await archiveOfficeProduct(adminActor, 1, false);
          });

          const snapshot = await localMedia.write('reviews', webp);
          await sql('UPDATE reviews SET avatar_path = $1 WHERE id = $2', [
            snapshot,
            purchaseReview.id,
          ]);
          expect((await getMedia(snapshot)).status).toBe(404);
          const privateRequest = new NextRequest(
            'http://localhost/api/admin' + snapshot
          );
          privateRequest.cookies.set('session', adminToken);
          expect(
            (
              await getPrivate(privateRequest, {
                params: Promise.resolve({
                  kind: 'reviews',
                  filename: snapshot.split('/').at(-1)!,
                }),
              })
            ).status
          ).toBe(200);
          privateRequest.cookies.set('session', customer);
          expect(
            (
              await getPrivate(privateRequest, {
                params: Promise.resolve({
                  kind: 'reviews',
                  filename: snapshot.split('/').at(-1)!,
                }),
              })
            ).status
          ).toBe(404);
          const unconsentedReview = allReviews.rows.find(
            (review) => review.id !== purchaseReview.id
          );
          assert.ok(unconsentedReview);
          await manageReview(adminToken, unconsentedReview.id, 'accept');
          await expect(
            manageReview(adminToken, unconsentedReview.id, 'publish')
          ).rejects.toThrow(/действующее согласие/);
          await step(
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
                expect(rows[0]?.canPublish).toBe(false);
                const ready = await reviewRows({ publication: 'ready' });
                assert.ok(
                  !ready.rows.some(({ id }) => id === purchaseReview.id)
                );
                await expect(
                  manageReview(adminToken, purchaseReview.id, 'publish')
                ).rejects.toThrow(/действующее согласие/);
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
          expect(savedConsent.publication_consent_version).toBe(
            reviewConsentVersion
          );
          expect(savedConsent.publication_consent_at).toStrictEqual(
            publicationConsentAt
          );
          expect(savedConsent.publication_consent_document_id).toBe(1);
          await sql(
            'UPDATE reviews SET publication_consent_document_id = null WHERE id = $1',
            [purchaseReview.id]
          );
          await expect(
            manageReview(adminToken, purchaseReview.id, 'publish')
          ).rejects.toThrow(/действующее согласие/);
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
          expect((await getMedia(snapshot)).status).toBe(200);
          const [publicReview] = await publishedReviewRows('test-model');
          expect(publicReview?.id).toBe(purchaseReview.id);
          expect(publicReview?.author).toBe(review.name);
          expect(publicReview?.avatar).toBe(snapshot);
          expect(publicReview?.publicationConditions).toBe('');
          await step(
            'unpublishing a review hides its photo and keeps it for moderation',
            async () => {
              await manageReview(adminToken, purchaseReview.id, 'unpublish');
              expect((await getMedia(snapshot)).status).toBe(404);
              expect(await publishedReviewRows('test-model')).toStrictEqual([]);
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
              expect(await localMedia.read('reviews', snapshot)).toStrictEqual(
                webp
              );
            }
          );
          await step(
            'a previously recorded publication block still prevents republication',
            async () => {
              await sql(
                `UPDATE reviews
               SET publication_consent = publication_consent || '{"publicationHold":"Не показывать фото."}'::jsonb
               WHERE id = $1`,
                [purchaseReview.id]
              );
              expect((await getMedia(snapshot)).status).toBe(404);
              expect(await publishedReviewRows('test-model')).toStrictEqual([]);
              await expect(
                manageReview(adminToken, purchaseReview.id, 'publish')
              ).rejects.toThrow(/заблокирована/);
              await sql(
                "UPDATE reviews SET publication_consent = publication_consent - 'publicationHold' WHERE id = $1",
                [purchaseReview.id]
              );
            }
          );
          await step('recording withdrawal blocks republication', async () => {
            await manageReview(adminToken, purchaseReview.id, 'publish');
            await manageReview(adminToken, purchaseReview.id, 'revokeConsent');
            expect((await getMedia(snapshot)).status).toBe(404);
            expect(await publishedReviewRows('test-model')).toStrictEqual([]);
            const [entry] = (
              await sql(
                "SELECT change FROM service_audit WHERE operation = 'revokeReviewConsent' AND target_id = $1",
                [purchaseReview.id]
              )
            ).rows;
            assert.ok(entry?.change.to.revokedAt);
            await expect(
              manageReview(adminToken, purchaseReview.id, 'publish')
            ).rejects.toThrow(/действующее согласие/);
          });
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
          expect(draftAudit.rows[0]?.entry.change).toStrictEqual({
            kind: 'consent',
            fromLength: draft.text.length,
            toLength: 'Изменённый текст'.length,
          });
          await expect(
            publishOfficeDocument(
              adminActor,
              'consent',
              draft.id,
              draft.text,
              false
            )
          ).rejects.toMatchObject({
            message: /Загрузите актуальные данные/,
            reload: true,
          });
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
          expect(published.id).not.toBe(restored.id);
          expect(
            await getOfficeDocumentRevision('consent', restored.id, 1)
          ).toStrictEqual({
            id: restored.id,
            text: 'Test consent',
            publishedAt: restored.publishedAt,
            publisher: 'Администратор',
            currentId: restored.id,
            restoredFromId: 1,
          });
          const original = await getOfficeDocumentRevision('consent', 1);
          expect(original.text).toBe('Test consent');
          expect(original.publisher).toBe(null);
          assert.ok(
            original.publishedAt &&
              restored.publishedAt &&
              original.publishedAt < restored.publishedAt
          );
          expect(
            await compareOfficeDocumentRevisions('consent', restored.id, 1)
          ).toStrictEqual([]);
          expect(
            (
              await compareOfficeDocumentRevisions('consent', published.id, 1)
            )?.[0]?.added
          ).toBe('Test consent');
          const revisions = await listOfficeDocumentRevisions('consent', {});
          expect(revisions.rows[0]?.document.id).toBe(restored.id);
          expect('text' in revisions.rows[0].document).toBe(false);
          expect(
            (
              await compareOfficeDocumentRevisions('consent', 1, published.id)
            )?.[0]?.added
          ).toBe('Изменённый текст');
          await step(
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
                await expect(
                  deleteOfficeDocumentDraft(
                    adminActor,
                    'consent',
                    revision.id,
                    revision.text
                  )
                ).rejects.toMatchObject({ reload: true });
              }
              expect((await documents.find(draft.id))?.text).toBe(updatedText);

              const remove = () =>
                deleteOfficeDocumentDraft(
                  adminActor,
                  'consent',
                  draft.id,
                  updatedText
                );
              await Promise.all([remove(), remove()]);
              expect(await documents.find(draft.id)).toBe(undefined);
              expect((await documents.findCurrent())?.id).toBe(restored.id);
              expect((await documents.find(published.id))?.text).toBe(
                published.text
              );
              const audit = await auditRows({
                auditEntity: 'document',
                operation: 'deleteDocumentDraft',
                objectId: String(draft.id),
              });
              expect(audit.rows.map(({ entry }) => entry.change)).toStrictEqual(
                [{ kind: 'consent' }]
              );
            }
          );
          await step(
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
              expect(publishedIndex).not.toBe(-1);
              const staleIndex = 1 - publishedIndex;
              const rejected = results[staleIndex];
              assert.ok(rejected.status === 'rejected');
              expect(rejected.reason.message).toMatch(
                /Действующая редакция изменилась/
              );
              expect(rejected.reason.reload).toBe(true);

              const winner = drafts[publishedIndex];
              const stale = drafts[staleIndex];
              expect((await documents.findCurrent())?.id).toBe(winner.id);
              expect((await documents.find(stale.id))?.publishedAt).toBe(null);
              const retry = await publishOfficeDocument(
                adminActor,
                'consent',
                stale.id,
                stale.text,
                false,
                randomUUID(),
                winner.id
              );
              expect(retry.id).toBe(stale.id);
            }
          );
          for (const [kind, table] of [
            ['consent', 'consent_documents'],
            ['privacy', 'privacy_documents'],
            ['review-publication', 'review_publication_documents'],
          ] as const) {
            const draft = await new LegalDocumentRepository(
              db,
              kind
            ).createDraft('Проверка публикации');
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
            await expect(
              sql(`update ${table} set text = 'Изменение' where id = $1`, [
                draft.id,
              ])
            ).rejects.toMatchObject({ code: '23514' });
            await expect(
              sql(`update ${table} set published_at = null where id = $1`, [
                draft.id,
              ])
            ).rejects.toMatchObject({ code: '23514' });
          }
          await step(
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
              expect(archive.page).toBe(2);
              expect(archive.total).toBe(before.total + 16);
              expect(archive.currentId).toBe(before.currentId);
              expect(archive.published.length).toBe(
                before.published.length + 17
              );
              expect(archive.rows[0]?.document.publishedAt?.toISOString()).toBe(
                '2000-01-17T00:00:00.000Z'
              );
              const latest = await listOfficeDocumentRevisions('privacy', {
                sort: 'changed-desc',
              });
              expect(latest.rows[0]?.document.id).toBe(draft.id);
              expect(latest.rows[0]?.lastChange.toISOString()).toBe(lastChange);
            }
          );
          const currentPublication =
            await getCurrentReviewPublicationDocument();
          expect(currentPublication?.text).toBe('Исправленный черновик');
          await db.transaction((tx) => seedLegalDocuments(tx));
          expect((await getCurrentReviewPublicationDocument())?.id).toBe(
            currentPublication?.id
          );
          expect(
            (
              await sql(
                'SELECT text FROM review_publication_documents WHERE id = 1'
              )
            ).rows[0].text
          ).toBe(initialPublicationDocument?.text);
          expect(
            (await sql('SELECT consent_document_id FROM requests WHERE id = 1'))
              .rows[0].consent_document_id
          ).toBe(1);
          const { getRequestConsentDocument } =
            await import('@/modules/legal-documents/application/read-legal-documents');
          const accepted = await getRequestConsentDocument(1);
          expect(accepted?.id).toBe(1);
          expect(accepted?.text).toBe('Test consent');
        } finally {
          env.MEDIA_STORAGE_DIR = previousDirectory;
          await rm(directory, { recursive: true, force: true });
        }
      }
    );
    await step(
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
        await expect(
          executeOfficeCommand(adminToken, {
            operation: 'relinkAccount',
            requestId: 2,
            revision: linked.request.revision,
            userId: 1,
            reason: 'Повторный выбор текущего кабинета',
            key: randomUUID(),
          })
        ).rejects.toThrow(/другой кабинет/);
        await executeOfficeCommand(adminToken, {
          operation: 'relinkAccount',
          requestId: 2,
          revision: linked.request.revision,
          userId: 2,
          reason: 'Исправление привязки',
          key: randomUUID(),
        });
        expect((await getClientRequests(1)).some(({ id }) => id === 2)).toBe(
          false
        );
        expect((await getClientRequests(2)).some(({ id }) => id === 2)).toBe(
          true
        );
        expect(await getReviewInviteState(invite.path.split('/').at(-1)!)).toBe(
          'invalid'
        );
      }
    );

    await step(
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
        await expect(
          executeOfficeCommand(adminToken, {
            ...estimate,
            equipment: '500',
          })
        ).rejects.toThrow(/Запись изменена/);
        await executeOfficeCommand(adminToken, {
          operation: 'correct',
          requestId,
          summary: 'Уточнённый результат работ',
          reason: 'Уточнение записи',
        });
        expect(
          (await sql('select outcome from requests where id = $1', [requestId]))
            .rows[0].outcome
        ).toBe('Уточнённый результат работ');
      }
    );

    await step(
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
        expect(first.status).toBe(201);
        expect(retry.status).toBe(201);
        const created = await first.json();
        expect(await retry.json()).toStrictEqual(created);
        expect((await post({ ...input, text: 'Другие данные' })).status).toBe(
          409
        );
        expect(
          (
            await sql(
              'select count(*)::int as count from request_status_history where request_id = $1',
              [created.id]
            )
          ).rows[0].count
        ).toBe(1);
        await sql(
          "insert into consent_documents(text, published_at) values ('Updated consent', clock_timestamp())"
        );
        const afterPublication = await post(input);
        expect(afterPublication.status).toBe(201);
        expect(await afterPublication.json()).toStrictEqual(created);
      }
    );

    await step(
      'public requests and product archival follow the product row lock',
      async () => {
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
        const waitForLookup = vi
          .spyOn(productCatalogRepository, 'findForSubmission')
          .mockImplementation(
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
          expect((await posting).status).toBe(400);
        } finally {
          commitArchive.resolve();
          await markedArchived;
          waitForLookup.mockRestore();
          await archiveOfficeProduct(adminActor, 1, false);
        }

        const productLocked = Promise.withResolvers<void>();
        const commitRequest = Promise.withResolvers<void>();
        const holdProductLock = vi
          .spyOn(productCatalogRepository, 'findForSubmission')
          .mockImplementation(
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
          await expect(
            db.execute(
              dbSql`select id from products where id = 1 for update nowait`
            )
          ).rejects.toSatisfy(lockUnavailable);
          // A seed must not acquire consent and then wait on this product.
          await expect(
            db.transaction((tx) =>
              tx.execute(
                dbSql`lock table consent_documents in share row exclusive mode nowait`
              )
            )
          ).rejects.toSatisfy(lockUnavailable);
          archiving = archiveOfficeProduct(adminActor, 1, true);
          commitRequest.resolve();
          const response = await posting;
          expect(response.status).toBe(201);
          const created = await response.json();
          await archiving;
          const retry = await post(input);
          expect(retry.status).toBe(201);
          expect(await retry.json()).toStrictEqual(created);
          const [history] = (
            await sql(
              'select count(*)::int as count from request_status_history where request_id = $1',
              [created.id]
            )
          ).rows;
          expect(history.count).toBe(1);
        } finally {
          commitRequest.resolve();
          await posting;
          await archiving;
          holdProductLock.mockRestore();
          await archiveOfficeProduct(adminActor, 1, false);
        }
      }
    );

    await step(
      'client pagination returns the last remaining page when the current one disappears',
      async () => {
        const { pagedClientList } =
          await import('../infra/office/clients.queries');
        const {
          rows: [staffAccount],
        } = await sql(
          "select id from users where email = 'admin@example.test'"
        );
        expect(
          (await pagedClientList({ q: '№' + staffAccount.id })).total
        ).toBe(0);
        expect(
          (await pagedClientList({ q: '№' + staffAccount.id }, true)).rows[0]
            ?.id
        ).toBe(staffAccount.id);
        await sql(`
        insert into users(name, email, phone, password_hash, role_id)
        select 'Клиент', 'pagination-' || n || '@example.test',
          '+7 999 123 45 67', 'test', roles.id
        from generate_series(1, 31) n cross join roles where roles.name = 'user'
      `);
        const search = { q: 'pagination-', page: '2' };
        const before = await pagedClientList(search);
        expect(before.page).toBe(2);
        expect(before.rows.length).toBe(1);
        await sql(
          "delete from users where email = 'pagination-31@example.test'"
        );
        const after = await pagedClientList(search);
        expect(after.page).toBe(1);
        expect(after.total).toBe(30);
        expect(after.rows.length).toBe(30);
      }
    );

    await step(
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
          await expect(sql(insertProduct, input)).rejects.toMatchObject({
            code: '23514',
            constraint,
          });
        }
        const {
          rows: [draft],
        } = await sql(insertProduct, valid);
        expect(draft.published_at).toBe(null);
        const { productCatalogRepository } =
          await import('@/modules/products/infra/product-catalog.repo');
        expect(await productCatalogRepository.findBySlug('audit-draft')).toBe(
          undefined
        );
      }
    );

    await step(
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
        expect(
          (await publishedReviewRows('audit-draft')).map(({ id }) => id)
        ).toStrictEqual([review.id]);
      }
    );

    await step(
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
        expect(created?.request.userId).toBe(null);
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
        expect((await requestOverview(Number(id)))?.request.nextContactAt).toBe(
          null
        );
      }
    );

    await step(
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
        expect(await findOpenRequestsByPhone(command.phone)).toStrictEqual([]);
        const [created, retry] = await Promise.all([
          executeOfficeCommand(actor, command),
          executeOfficeCommand(actor, command),
        ]);
        const firstMatch = await findOpenRequestsByPhone(command.phone);
        expect(firstMatch[0].total).toBe(1);
        expect(
          (await requestOverview(Number(created.id)))?.request.userId
        ).toBe(null);
        expect(created.id).toBe(retry.id);
        expect(
          Number(Boolean(created.replayed)) + Number(Boolean(retry.replayed))
        ).toBe(1);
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
        assert.ok(firstPublicSubmission.kind === 'saved');
        expect(await createPublicRequest(publicRequest, 1)).toStrictEqual(
          firstPublicSubmission
        );
        expect(
          (await requestOverview(firstPublicSubmission.id))?.request.userId
        ).toBe(1);
        await sql(
          `insert into requests (name, phone, topic_id, locality, consent_document_id)
           select 'Клиент с другим номером', phone, 2, 'Истра', $1
           from (values ('+1 6581234567'), ('+8 6581234567')) as numbers(phone)
           cross join generate_series(1, 2)`,
          [consent.id]
        );
        const matches = await findOpenRequestsByPhone(command.phone);
        expect(matches.slice(0, 3).map(({ id }) => id)).toStrictEqual([
          alternativeFormats[1].id,
          alternativeFormats[0].id,
          created.id,
        ]);
        const separate = await executeOfficeCommand(actor, {
          ...command,
          key: randomUUID(),
        });
        expect(separate.id).not.toBe(created.id);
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
          expect(preview.length).toBe(5);
          assert.ok(preview[0].nextContactAt);
          expect(preview[0].total).toBe(total);
          expect(queue.total).toBe(total);
          expect(preview.map((row) => row.id)).toStrictEqual(
            queue.rows.slice(0, 5).map((row) => row.request.id)
          );
        }
      }
    );

    await step(
      'account suggestions distinguish a local number from an international number',
      async () => {
        await sql(`insert into users(name, email, phone, password_hash, role_id)
        select 'Клиент', contact.email, contact.phone, 'test', roles.id
        from roles cross join (values
          ('local-phone@example.test', '8 (658) 123-45-67'),
          ('international-phone@example.test', '(+65) 8123 4567')
        ) as contact(email, phone)
        where roles.name = 'user'`);
        expect(
          (await clientAccountsByPhone('+76581234567')).map(
            ({ email }) => email
          )
        ).toStrictEqual(['local-phone@example.test']);
        expect(
          (await clientAccountsByPhone('+65 8123 4567')).map(
            ({ email }) => email
          )
        ).toStrictEqual(['international-phone@example.test']);
      }
    );

    await step(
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
          expect(promotion.affectedAssignments).toBe(undefined);
          expect(await openAssignmentCount(3)).toBe(1);
        }
        const change = {
          operation: 'role',
          userId: 3,
          expectedRole: 'manager',
          role: 'user',
        };
        const result = await executeOfficeCommand(adminToken, change);
        expect(result.affectedAssignments).toBe(1);
        expect((await requestOverview(open.id))?.request.assigneeId).toBe(null);
        await expect(requireRole(actor, ['manager'])).rejects.toMatchObject({
          code: 'forbidden',
        });
        expect((await requestOverview(closed.id))?.request.assigneeId).toBe(3);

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
        expect(reopened.rows[0]?.request.status).toBe('in_progress');
        expect(reopened.rows[0]?.request.assigneeId).toBe(null);
        expect(
          (await requestOverview(closedWithActiveAssignee.id))?.request
            .assigneeId
        ).toBe(4);

        const { auditRows } = await import('../infra/office/audit.queries');
        const audit = await auditRows({
          auditEntity: 'request',
          objectId: String(open.id),
        });
        expect(audit.total).toBe(1);
        expect(audit.rows[0].entry.change).toStrictEqual({
          from: 3,
          to: null,
          reason: 'Отзыв роли',
        });
        const direct = await auditRows({
          eventId: String(audit.rows[0].entry.id),
        });
        expect(direct.total).toBe(1);
        expect(direct.rows[0].entry.id).toBe(audit.rows[0].entry.id);
      }
    );

    await step(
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
        expect(await visible()).toBe(undefined);
        const closed = await requestOverview(requestId);
        assert.ok(closed);
        await command({
          operation: 'linkAccount',
          userId: 1,
          revision: closed.request.revision,
          key: randomUUID(),
        });
        expect((await visible())?.outcome).toBe('Пояснение');
        const correction = {
          operation: 'correct',
          summary: 'Служебное: уточнение',
          reason: 'Служебное: причина',
        };
        await command({
          ...correction,
          clientClosureNote: 'Обновлённое пояснение',
        });
        expect((await visible())?.outcome).toBe('Обновлённое пояснение');
        await command({ ...correction, clientClosureNote: '' });
        expect((await visible())?.outcome).toBe(null);
        expect((await requestOverview(requestId))?.request.outcome).toBe(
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
        expect((await visible())?.outcome).toBe('Работы выполнены');
        await command({ ...correction, summary: 'Оборудование установлено' });
        await command({
          operation: 'contact',
          summary: 'Служебное: после завершения',
        });
        const result = await visible();
        expect(result?.status).toBe('completed');
        expect(result?.outcome).toBe('Оборудование установлено');
        expect(JSON.stringify(result)).not.toMatch(/Служебное/);
        const saved = (await requestOverview(requestId))?.request;
        assert.ok(saved);
        expect(saved.nextContactAt).toBe(null);
        const { calculateEstimate } =
          await import('../domain/request-estimate');
        expect(
          calculateEstimate({
            equipment: saved.estimateEquipment,
            installation: saved.estimateInstallation,
            extras: saved.estimateExtras,
          }).total
        ).toBe(11850000);
      }
    );

    await step(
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
        expect(summary.map(({ id }) => id)).toStrictEqual([
          latest.id,
          second.id,
          middle.id,
        ]);
        expect(summary[0].groupCount).toBe(4);
        const active = await getClientRequests(client.id, 'active');
        expect(active.map(({ id }) => id)).toStrictEqual([
          latest.id,
          second.id,
          middle.id,
          earliest.id,
        ]);
        expect(active[0].model).toBe('ТАНОС 5');

        await executeOfficeCommand(adminToken, {
          operation: 'close',
          requestId: latest.id,
          closeReason: 'unreachable',
          summary: 'Внутренняя запись звонка',
          clientClosureNote: 'Не удалось дозвониться по указанному телефону.',
        });
        const closed = await getClientRequests(client.id, 'closed');
        expect(closed.map(({ id, outcome }) => [id, outcome])).toStrictEqual([
          [latest.id, 'Не удалось дозвониться по указанному телефону.'],
          [legacy.id, null],
        ]);
        assert.ok(
          !(await getClientRequests(1)).some(({ id }) => id === latest.id)
        );

        await executeOfficeCommand(adminToken, {
          operation: 'reopen',
          requestId: latest.id,
          reason: 'Клиент снова обратился',
        });
        expect(
          (await requestOverview(latest.id))?.request.clientClosureNote
        ).toBe(null);
      }
    );

    await step(
      'knowledge sync supports renames and identical files at different paths',
      async () => {
        const { embeddingService } =
          await import('@/modules/ai/infra/embedding-provider');
        using embed = vi
          .spyOn(embeddingService, 'embedChunks')
          .mockImplementation(async (chunks: string[]) =>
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
        expect(result.paths).toStrictEqual(['copy.md', 'renamed.md']);
        expect(result.hashes).toBe(1);
        expect(result.indexed).toBe(2);
        expect(
          (
            await sql(
              'select id from knowledge_chunks where document_id = $1',
              [original.id]
            )
          ).rowCount
        ).toBe(0);

        const snapshot = [
          { path: 'renamed.md', markdown },
          { path: 'copy.md', markdown },
        ];
        const calls = embed.mock.calls.length;
        expect((await syncKnowledge(snapshot)).skipped).toBe(2);
        expect(embed).toHaveBeenCalledTimes(calls);
        await expect(syncKnowledge([])).rejects.toThrow(
          /Empty knowledge directory/
        );
        await expect(
          syncKnowledge([{ path: 'invalid.md', markdown: 'invalid' }])
        ).rejects.toThrow(/invalid.md/);

        const changed = [{ path: 'new.md', markdown }, ...snapshot];
        embed.mockImplementationOnce(async () => {
          throw new Error('inference failed');
        });
        await expect(syncKnowledge(changed)).rejects.toThrow(
          /inference failed/
        );
        expect((await syncKnowledge(snapshot)).skipped).toBe(2);
        const parallel = await Promise.all([
          syncKnowledge(changed),
          syncKnowledge(changed),
        ]);
        expect(parallel.reduce((sum, stats) => sum + stats.added, 0)).toBe(1);
        expect(parallel.reduce((sum, stats) => sum + stats.skipped, 0)).toBe(5);
      }
    );

    await step(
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
        expect(existingReview.requestId).toBe(null);
        expect(existingReview.requestTopic).toBe(null);
        expect(await getClientReviews(2)).toStrictEqual([]);
      }
    );

    await step(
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
          expect(invite).toBe(null);
          const issued = await sql(
            'select id from review_invites where request_id = $1',
            [id]
          );
          expect(issued.rowCount).toBe(0);
        } finally {
          writer.release(true);
        }
      }
    );

    await step(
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
        expect(await selection()).toContain('tanos-3');
        await sql(`
          update products set recommended = (slug = 'test-model')
          where slug in ('test-model', 'tanos-3')
        `);
        const chosen = await selection();
        await load();
        expect(await selection()).toStrictEqual(chosen);
      }
    );
  }
);
