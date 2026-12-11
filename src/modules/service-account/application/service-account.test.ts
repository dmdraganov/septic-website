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
  'customer workflow, review ownership, and delivery with PostgreSQL',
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
    const { getClientDashboard, getClientRequests } =
      await import('../infra/client-account.queries');
    const { moscowDate } = await import('../domain/service-account');
    const { busyVisitIntervals, visitRows } =
      await import('../infra/office/visits.queries');
    const { officeDashboard } =
      await import('../infra/office/dashboard.queries');
    const { requestOverview, requestEquipment, requestList } =
      await import('../infra/office/requests.queries');
    const { executeOfficeCommand } = await import('./office-commands');
    const { issueReviewInvite, manageReview } =
      await import('@/modules/reviews/application/review-publication');
    const { createRepeatRequest, getRepeatRequestSubmission } =
      await import('./repeat-request');
    const { deliverReminders } = await import('./deliver-reminders');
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
      address: 'Лесная, 10',
      performedOn: moscowDate(),
    } as const;
    await assert.rejects(executeOfficeCommand(customer, purchase), {
      code: 'forbidden',
    });
    const confirmation = await executeOfficeCommand(actor, purchase);
    assert.equal(confirmation.equipmentId, 1);
    assert.equal((await executeOfficeCommand(actor, purchase)).equipmentId, 1);
    assert.deepEqual((await getClientDashboard(2)).equipment, []);
    assert.equal(await reviewRepository.canReview(3, 1), false);

    const input = {
      equipmentId: 1,
      name: 'Клиент',
      phone: '+7 999 123 45 67',
      locality: 'Истра',
      address: 'Лесная, 12',
      text: 'Нужна диагностика',
      consent: true as const,
      consentVersionId: 1,
      submissionId: randomUUID(),
    };
    assert.equal((await createRepeatRequest(2, input)).ok, false);
    const [submitted, retry] = await Promise.all([
      createRepeatRequest(1, input),
      createRepeatRequest(1, input),
    ]);
    assert.ok(submitted.ok && retry.ok);
    const requestId = submitted.id;
    assert.equal(retry.id, requestId);
    assert.equal(
      await getRepeatRequestSubmission(1, input.submissionId),
      requestId
    );
    assert.equal(await getRepeatRequestSubmission(2, input.submissionId), null);
    const changedRequest = await createRepeatRequest(1, {
      ...input,
      address: 'Исправленный адрес',
    });
    assert.equal(changedRequest.ok, false);
    assert.equal(
      'existingId' in changedRequest && changedRequest.existingId,
      requestId
    );
    const [submission] = (
      await sql('SELECT submission_hash FROM requests WHERE id = $1', [
        requestId,
      ])
    ).rows;
    assert.match(submission.submission_hash, /^[a-f0-9]{64}$/);
    await sql('UPDATE requests SET submission_hash = NULL WHERE id = $1', [
      requestId,
    ]);
    try {
      const legacy = await createRepeatRequest(1, input);
      assert.equal(legacy.ok, false);
      assert.equal('existingId' in legacy && legacy.existingId, requestId);
    } finally {
      await sql('UPDATE requests SET submission_hash = $1 WHERE id = $2', [
        submission.submission_hash,
        requestId,
      ]);
    }
    assert.equal(
      (await sql('SELECT address FROM equipment WHERE id = 1')).rows[0].address,
      'Лесная, 10'
    );
    assert.equal(
      (await sql('SELECT address FROM requests WHERE id = $1', [requestId]))
        .rows[0].address,
      'Лесная, 12'
    );

    const day = 86_400_000;
    const scheduledAt = new Date(Date.now() + 3 * day);
    const moscowLocal = (date: Date) =>
      new Date(date.getTime() + 3 * 3600000).toISOString().slice(0, 16);
    await sql(
      "UPDATE requests SET status = 'scheduled', scheduled_at = $1 WHERE id = $2",
      [scheduledAt, requestId]
    );
    assert.deepEqual(
      (await getClientRequests(1)).find(({ id }) => id === requestId)
        ?.scheduledAt,
      scheduledAt
    );
    await sql(
      "UPDATE requests SET status = 'new', scheduled_at = NULL WHERE id = $1",
      [requestId]
    );
    await sql(
      'INSERT INTO reminder_preferences (user_id, account, email) VALUES (1, true, true)'
    );
    const schedule = {
      operation: 'scheduleVisit',
      requestId,
      key: randomUUID(),
      startsAt: moscowLocal(new Date(scheduledAt.getTime() - day)),
      endsAt: moscowLocal(new Date(scheduledAt.getTime() - day + 3600000)),
      address: 'Лесная, 12',
      contact: 'Клиент',
    };
    const overlaps = await Promise.allSettled([
      executeOfficeCommand(actor, schedule),
      executeOfficeCommand(actor, {
        ...schedule,
        requestId: 2,
        key: randomUUID(),
      }),
    ]);
    assert.equal(
      overlaps.filter((item) => item.status === 'fulfilled').length,
      1
    );
    const rejected = overlaps.find((item) => item.status === 'rejected');
    assert.match(rejected?.reason.message ?? '', /В календаре уже есть выезд/);
    const [original] = (
      await sql('SELECT id, request_id, version FROM service_visits')
    ).rows;
    if (original.request_id === 2) {
      await executeOfficeCommand(actor, {
        operation: 'visitStatus',
        requestId: 2,
        visitId: original.id,
        version: original.version,
        status: 'cancelled',
        reason: 'Тест',
      });
      await executeOfficeCommand(actor, schedule);
    }
    const [visit] = (
      await sql(
        'SELECT id, version FROM service_visits WHERE request_id = $1',
        [requestId]
      )
    ).rows;
    const moved = {
      ...schedule,
      key: randomUUID(),
      visitId: visit.id,
      version: visit.version,
      reason: 'Клиент попросил перенести',
      startsAt: moscowLocal(scheduledAt),
      endsAt: moscowLocal(new Date(scheduledAt.getTime() + 3600000)),
    };
    await executeOfficeCommand(actor, moved);
    await executeOfficeCommand(actor, moved);
    await assert.rejects(
      executeOfficeCommand(actor, { ...moved, key: randomUUID() }),
      /уже изменён/
    );
    const visitStart = new Date(moved.startsAt + '+03:00');
    await sql('UPDATE requests SET scheduled_at = $1 WHERE id = $2', [
      new Date(visitStart.getTime() - day),
      requestId,
    ]);
    assert.deepEqual(
      (await getClientRequests(1)).find(({ id }) => id === requestId)
        ?.scheduledAt,
      visitStart
    );
    await sql('UPDATE requests SET scheduled_at = $1 WHERE id = $2', [
      visitStart,
      requestId,
    ]);
    const visitDay = moscowDate(scheduledAt);
    assert.deepEqual(
      (await busyVisitIntervals(visitDay, visitDay)).map(({ id }) => id),
      [visit.id]
    );
    assert.deepEqual(
      await busyVisitIntervals(visitDay, visitDay, visit.id),
      []
    );
    assert.equal(await reviewRepository.canReview(requestId, 1), false);
    assert.equal(
      (
        await sql(
          'SELECT count(*)::int AS count FROM reminders WHERE cancelled_at IS NOT NULL'
        )
      ).rows[0].count,
      4
    );
    assert.equal(
      (await getClientDashboard(1)).requestHistory.filter(
        (entry) => entry.requestId === requestId
      ).length,
      2
    );
    assert.ok(
      (await getClientDashboard(1)).reminders.some(
        (item) => item.kind === 'visit_changed'
      )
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

    const messageKeys: string[] = [];
    const now = new Date();
    const delivery = { accountUrl: 'https://example.test/account' };
    const first = await deliverReminders({
      ...delivery,
      now,
      send: async ({ html, messageKey, text }) => {
        assert.ok(text.endsWith(delivery.accountUrl));
        assert.ok(html.includes(`href="${delivery.accountUrl}"`));
        assert.match(html, /Открыть личный кабинет/);
        messageKeys.push(messageKey);
        throw Object.assign(new Error('Mailbox temporarily unavailable'), {
          responseCode: 450,
          permanent: false,
        });
      },
    });
    assert.equal(first.retried, 1);
    assert.equal(first.sent, 1);
    const second = await deliverReminders({
      ...delivery,
      now: new Date(now.getTime() + 6 * 60_000),
      send: async ({ messageKey }) => {
        messageKeys.push(messageKey);
        throw Object.assign(new Error('Mailbox unavailable'), {
          responseCode: 550,
          permanent: true,
        });
      },
    });
    assert.equal(second.failed, 1);
    assert.equal(second.retried, 0);
    assert.equal(messageKeys.length, 2);
    assert.equal(messageKeys[0], messageKeys[1]);
    assert.equal(
      (
        await sql(
          'SELECT count(*)::int AS count FROM service_manual_contacts WHERE request_id = $1 AND resolved_at IS NULL',
          [requestId]
        )
      ).rows[0].count,
      1
    );

    const [task] = (
      await sql(
        'SELECT id FROM service_manual_contacts WHERE request_id = $1 AND resolved_at IS NULL',
        [requestId]
      )
    ).rows;
    const [beforeDetails] = (
      await sql('SELECT * FROM service_visits WHERE id = $1', [visit.id])
    ).rows;
    const [beforeAttempt] = (
      await sql('SELECT next_contact_at FROM requests WHERE id = $1', [
        requestId,
      ])
    ).rows;
    const contactAttempt = {
      operation: 'contact',
      requestId,
      summary: 'Не дозвонились',
      manualId: task.id,
    };
    await assert.rejects(
      executeOfficeCommand(actor, { ...contactAttempt, manualAction: 'retry' }),
      /Выберите, что сделать с просроченным сроком/
    );
    await assert.rejects(
      executeOfficeCommand(actor, {
        ...contactAttempt,
        nextContactAction: 'keep',
      }),
      /Выберите, нужна ли ещё одна попытка/
    );
    const [manualRetry] = (
      await sql(
        `select to_char((now() + interval '1 hour') at time zone 'Europe/Moscow', 'YYYY-MM-DD"T"HH24:MI') as due`
      )
    ).rows;
    const scheduledAttempt = {
      ...contactAttempt,
      manualAction: 'retry',
      nextContactAction: 'keep',
      manualRetryAt: manualRetry.due,
      manualAssigneeId: 4,
      key: randomUUID(),
    };
    await assert.rejects(
      executeOfficeCommand(actor, { ...scheduledAttempt, manualAssigneeId: 1 }),
      /Выберите действующего сотрудника/
    );
    const attempt = await executeOfficeCommand(actor, scheduledAttempt);
    assert.ok(attempt.manualRetryAt);
    assert.deepEqual(await executeOfficeCommand(actor, scheduledAttempt), {
      ...attempt,
      replayed: true,
    });
    const [afterAttempt] = (
      await sql(
        'SELECT next_contact_at, resolved_at, retry_at, retry_assignee_id FROM requests JOIN service_manual_contacts ON request_id = requests.id WHERE service_manual_contacts.id = $1',
        [task.id]
      )
    ).rows;
    assert.equal(afterAttempt.resolved_at, null);
    assert.equal(afterAttempt.retry_assignee_id, 4);
    assert.equal(afterAttempt.retry_at.toISOString(), attempt.manualRetryAt);
    assert.deepEqual(
      afterAttempt.next_contact_at,
      beforeAttempt.next_contact_at
    );
    const { notificationContacts, notificationDeliveries } =
      await import('../infra/office/notifications.queries');
    const contactRow = (await notificationContacts({})).rows.find(
      ({ id }) => id === task.id
    );
    assert.equal(contactRow?.dueAt?.toISOString(), attempt.manualRetryAt);
    assert.equal(contactRow?.retryAssignee, 'Администратор');
    const deliveryRow = (
      await notificationDeliveries({ delivery: 'failed' }, now)
    ).rows.find(({ requestId: id }) => id === requestId);
    assert.equal(deliveryRow?.contactTask?.id, task.id);

    const editDetails = {
      operation: 'editVisitDetails',
      requestId,
      visitId: visit.id,
      version: beforeDetails.version,
      contact: 'Другой контакт',
      address: 'Лесная, 14',
    };
    await executeOfficeCommand(actor, editDetails);
    await assert.rejects(
      executeOfficeCommand(actor, editDetails),
      /Выезд уже изменён/
    );
    const [afterDetails] = (
      await sql('SELECT * FROM service_visits WHERE id = $1', [visit.id])
    ).rows;
    assert.equal(afterDetails.address, editDetails.address);
    assert.equal(afterDetails.contact, editDetails.contact);
    assert.equal(afterDetails.version, beforeDetails.version + 1);
    assert.equal(afterDetails.status, beforeDetails.status);
    assert.deepEqual(afterDetails.starts_at, beforeDetails.starts_at);
    assert.deepEqual(afterDetails.ends_at, beforeDetails.ends_at);
    const [afterTask] = (
      await sql(
        'SELECT visit_version, resolved_at FROM service_manual_contacts WHERE id = $1',
        [task.id]
      )
    ).rows;
    assert.deepEqual(afterTask, {
      visit_version: afterDetails.version,
      resolved_at: null,
    });

    const nextServiceOn = moscowDate(new Date(now.getTime() + 10 * day));
    const finish = {
      operation: 'finish',
      key: randomUUID(),
      requestId,
      equipmentId: 1,
      visitId: visit.id,
      version: afterDetails.version,
      visitOutcome: 'completed',
      performedOn: moscowDate(),
      outcome: 'Проверили оборудование',
      nextServiceOn,
    };
    await assert.rejects(
      executeOfficeCommand(actor, {
        ...finish,
        visitOutcome: undefined,
      }),
      /Выберите, как завершить выезд/
    );
    await assert.rejects(
      executeOfficeCommand(actor, finish),
      /выполненный выезд/
    );
    await sql(
      "update service_visits set starts_at = now() - interval '2 minutes', ends_at = now() - interval '1 minute' where id = $1",
      [visit.id]
    );
    finish.performedOn = moscowDate(new Date(Date.now() - 120_000));
    await Promise.all([
      executeOfficeCommand(actor, finish),
      executeOfficeCommand(actor, finish),
    ]);
    assert.equal(
      (
        await sql(
          'SELECT count(*)::int AS count FROM service_records WHERE request_id = $1',
          [requestId]
        )
      ).rows[0].count,
      1
    );
    const guest = await executeOfficeCommand(actor, {
      ...purchase,
      requestId: 2,
      key: randomUUID(),
    });
    assert.ok(guest.equipmentId);
    const guestDetail = await requestOverview(2);
    assert.ok(guestDetail);
    assert.equal(guestDetail.account, null);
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
    assert.equal((await getClientDashboard(2)).equipment.length, 1);
    const unlink = {
      operation: 'unlink',
      requestId: 2,
      reason: 'Проверка исправления привязки',
    };
    await assert.rejects(executeOfficeCommand(actor, unlink), {
      code: 'forbidden',
    });
    await executeOfficeCommand(adminToken, unlink);
    assert.equal((await getClientDashboard(2)).equipment.length, 0);
    const dashboard = await getClientDashboard(1);
    assert.equal(dashboard.equipment[0].nextServiceOn, nextServiceOn);
    assert.equal(dashboard.records[0].summary, 'Проверили оборудование');
    assert.equal(dashboard.reminders.length, 0);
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
      (await getClientDashboard(1)).reviews.some(
        (item) =>
          item.id === purchaseReview.id &&
          item.status === 'accepted' &&
          !item.published
      )
    );
    assert.deepEqual((await getClientDashboard(2)).reviews, []);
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
      [['role', { from: 'manager', to: 'user' }, 'admin@example.test']]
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

    await sql(
      'UPDATE reminder_preferences SET email = false WHERE user_id = 1'
    );
    const serviceDelivery = await deliverReminders({
      ...delivery,
      now: new Date(now.getTime() + 4 * day),
      send: async () => {
        assert.fail('Disabled email should not send');
      },
    });
    assert.equal(serviceDelivery.sent, 1);
    assert.equal(serviceDelivery.cancelled, 1);
    assert.ok(
      (await getClientDashboard(1)).reminders.some(
        (item) => item.kind === 'service_due'
      )
    );
    assert.ok(
      (
        await sql(
          'SELECT count(*)::int AS count FROM service_audit WHERE actor_id = 3'
        )
      ).rows[0].count >= 5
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
          /Загрузите актуальную версию/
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
        await publishOfficeProduct(
          adminActor,
          1,
          final.version,
          productPreviewSignature(final)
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
          (await getClientDashboard(1)).reviews.some(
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
              (await getClientDashboard(1)).reviews.some(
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
            currentId: restored.id,
            restoredFromId: 1,
          }
        );
        const revisions = await listOfficeDocumentRevisions('consent');
        assert.equal(revisions[0]?.document.id, restored.id);
        assert.equal('text' in revisions[0].document, false);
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
      }
    );
    await t.test(
      'closing a request preserves cancellation messages and guest contact',
      async () => {
        for (const owner of [null, 1]) {
          const [{ id: requestId }] = (
            await sql(
              `insert into requests (user_id, name, phone, topic_id, locality, consent_document_id)
           values ($1, 'Клиент', '+79991234567', 2, 'Истра', 1) returning id`,
              [owner]
            )
          ).rows;
          const start = new Date(Date.now() + (owner === null ? 7 : 9) * day);
          await executeOfficeCommand(adminToken, {
            operation: 'scheduleVisit',
            key: randomUUID(),
            requestId,
            startsAt: moscowLocal(start),
            endsAt: moscowLocal(new Date(start.getTime() + 3600000)),
            address: 'Лесная, 10',
            contact: '+79991234567',
          });
          const [{ id: visitId, version }] = (
            await sql(
              'select id, version from service_visits where request_id = $1',
              [requestId]
            )
          ).rows;
          await executeOfficeCommand(adminToken, {
            operation: 'visitStatus',
            requestId,
            visitId,
            version,
            status: 'cancelled',
            reason: 'Клиент отменил выезд',
          });
          await executeOfficeCommand(adminToken, {
            operation: 'close',
            requestId,
            closeReason: 'declined',
            summary: 'Отказ клиента',
          });
          const pending =
            owner === null
              ? await sql(
                  'select id from service_manual_contacts where visit_id = $1 and resolved_at is null',
                  [visitId]
                )
              : await sql(
                  "select id from reminders where visit_id = $1 and kind = 'visit_cancelled' and cancelled_at is null",
                  [visitId]
                );
          assert.ok(pending.rowCount);
        }
      }
    );

    await t.test(
      'enabling a channel restores a still-relevant job',
      async () => {
        const { reenableReminderChannels } =
          await import('../infra/reminder-queue');
        const [job] = (
          await sql(
            "select id from reminders where equipment_id = 1 and channel = 'email' and cancel_reason = 'Канал недоступен'"
          )
        ).rows;
        assert.ok(job);
        await db.transaction((tx) =>
          reenableReminderChannels(tx, 1, ['email'])
        );
        assert.equal(
          (
            await sql('select cancelled_at from reminders where id = $1', [
              job.id,
            ])
          ).rows[0].cancelled_at,
          null
        );
      }
    );

    await t.test(
      'relinking a purchase revokes related access and requires linking each work request',
      async () => {
        const [{ id: related }] = (
          await sql(
            `insert into requests (user_id, name, phone, topic_id, locality, consent_document_id, equipment_id, product_id)
         values (1, 'Клиент', '+79991234567', 2, 'Истра', 1, 1, 1) returning id`
          )
        ).rows;
        await executeOfficeCommand(adminToken, {
          operation: 'unlink',
          requestId: 1,
          reason: 'Исправление аккаунта',
        });
        assert.equal(
          (await sql('select user_id from requests where id = $1', [related]))
            .rows[0].user_id,
          null
        );
        const [purchaseDetail, workDetail] = await Promise.all([
          requestOverview(1),
          requestOverview(related),
        ]);
        assert.ok(purchaseDetail && workDetail);
        const workLink = {
          operation: 'linkAccount',
          requestId: related,
          revision: workDetail.request.revision,
          userId: 2,
          key: randomUUID(),
        };
        await assert.rejects(
          executeOfficeCommand(adminToken, workLink),
          /Сначала привяжите к этому аккаунту заявку на покупку №1/
        );
        const purchaseLink = {
          operation: 'linkAccount',
          requestId: 1,
          revision: purchaseDetail.request.revision,
          userId: 2,
          key: randomUUID(),
        };
        await assert.rejects(
          executeOfficeCommand(adminToken, {
            ...purchaseLink,
            revision: purchaseLink.revision - 1,
          }),
          /Запись изменена/
        );
        await executeOfficeCommand(adminToken, purchaseLink);
        assert.equal(
          (await sql('select user_id from equipment where id = 1')).rows[0]
            .user_id,
          2
        );
        assert.equal(
          (await sql('select user_id from requests where id = $1', [related]))
            .rows[0].user_id,
          null
        );
        await executeOfficeCommand(adminToken, workLink);
        assert.equal((await requestOverview(related))?.account?.id, 2);

        const change = {
          operation: 'relinkAccount',
          requestId: 1,
          revision: (await requestOverview(1))?.request.revision,
          userId: 1,
          reason: 'Исправлен кабинет покупки',
          expectedEquipmentId: 1,
          expectedRelatedIds: '',
          key: randomUUID(),
        };
        await assert.rejects(
          executeOfficeCommand(adminToken, change),
          /Связанные записи изменились/
        );
        assert.equal((await requestOverview(1))?.account?.id, 2);
        await executeOfficeCommand(adminToken, {
          ...change,
          expectedRelatedIds: String(related),
        });
        assert.equal((await requestOverview(1))?.account?.id, 1);
        assert.equal((await requestOverview(related))?.account, null);
        assert.equal(
          (await sql('select user_id from equipment where id = 1')).rows[0]
            .user_id,
          1
        );

        await executeOfficeCommand(adminToken, {
          ...change,
          revision: (await requestOverview(1))?.request.revision,
          userId: 2,
          key: randomUUID(),
        });
        await executeOfficeCommand(adminToken, {
          ...workLink,
          revision: (await requestOverview(related))?.request.revision,
          key: randomUUID(),
        });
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
          (
            await sql(
              'select summary from service_records where request_id = $1',
              [requestId]
            )
          ).rows[0].summary,
          'Уточнённый результат работ'
        );
        assert.equal(
          (await sql('select outcome from requests where id = $1', [requestId]))
            .rows[0].outcome,
          'Уточнённый результат работ'
        );
      }
    );

    await t.test(
      'standalone installation contact, reassignment and reminder lifecycle',
      async () => {
        const result = await executeOfficeCommand(adminToken, {
          operation: 'editEquipment',
          key: randomUUID(),
          externalModel: 'Сторонняя модель',
          customerName: 'Клиент без аккаунта',
          contactPhone: '+79991234567',
          locality: 'Истра',
          address: 'Полевая, 1',
          serialNumber: '',
        });
        assert(typeof result.id === 'number');
        const next = moscowDate(new Date(Date.now() + day));
        await executeOfficeCommand(adminToken, {
          operation: 'setService',
          equipmentId: result.id,
          nextServiceOn: next,
        });
        const [task] = (
          await sql(
            'select id, service_on::text from service_manual_contacts where equipment_id = $1 and resolved_at is null',
            [result.id]
          )
        ).rows;
        assert.equal(task.service_on, next);
        await assert.rejects(
          executeOfficeCommand(adminToken, {
            operation: 'resolveServiceContact',
            equipmentId: result.id,
            manualId: task.id,
            summary: 'Не дозвонились',
          })
        );
        await executeOfficeCommand(adminToken, {
          operation: 'resolveServiceContact',
          equipmentId: result.id,
          manualId: task.id,
          manualAction: 'retry',
          summary: 'Не дозвонились',
          key: randomUUID(),
        });
        assert.equal(
          (
            await sql(
              'select resolved_at from service_manual_contacts where id = $1',
              [task.id]
            )
          ).rows[0].resolved_at,
          null
        );
        await executeOfficeCommand(adminToken, {
          operation: 'resolveServiceContact',
          equipmentId: result.id,
          manualId: task.id,
          manualAction: 'resolve',
          summary: 'Дату подтвердили',
          key: randomUUID(),
        });
        assert.ok(
          (
            await sql(
              'select resolved_at from service_manual_contacts where id = $1',
              [task.id]
            )
          ).rows[0].resolved_at
        );
        const { equipmentDetail } =
          await import('../infra/office/equipment.queries');
        const { notificationDeliveries } =
          await import('../infra/office/notifications.queries');
        const data = await equipmentDetail(result.id);
        assert.deepEqual(
          data?.history.map(({ summary, actor: author }) => [summary, author]),
          [
            ['Дату подтвердили', 'Администратор'],
            ['Не дозвонились', 'Администратор'],
          ]
        );
        assert.deepEqual(
          data?.candidates.map(({ id }) => id),
          [1]
        );
        const link = {
          operation: 'linkEquipmentAccount',
          equipmentId: result.id,
          revision: data?.equipment.revision,
        };
        await assert.rejects(
          executeOfficeCommand(adminToken, { ...link, userId: 2 }),
          /Выберите аккаунт клиента/
        );
        await executeOfficeCommand(adminToken, { ...link, userId: 1 });
        const [sameCustomerRequest] = (
          await sql(`
            insert into requests(user_id, name, phone, topic_id, locality, consent_document_id)
            values (1, 'Клиент', '+79991234567', 2, 'Истра', 1)
            returning id
          `)
        ).rows;
        const relatedRequest = await requestOverview(sameCustomerRequest.id);
        assert.ok(relatedRequest);
        const matchingEquipment = await requestEquipment(
          relatedRequest.request
        );
        assert.ok(matchingEquipment.some(({ id }) => id === result.id));
        const [newAccount] = (
          await sql(`
          insert into users(name, email, phone, password_hash, role_id)
          select 'Клиент', 'another-cabinet@example.test', '+79991234567', 'test', id from roles where name = 'user'
          returning id
        `)
        ).rows;
        await assert.rejects(
          executeOfficeCommand(adminToken, {
            ...link,
            userId: newAccount.id,
          }),
          /Загрузите актуальные данные/
        );
        await executeOfficeCommand(adminToken, {
          ...link,
          revision: data!.equipment.revision + 1,
          userId: newAccount.id,
        });
        assert.deepEqual(
          (
            await sql(
              'select distinct user_id from reminders where equipment_id = $1 and cancelled_at is null',
              [result.id]
            )
          ).rows.map((row) => row.user_id),
          [newAccount.id]
        );
        await sql(
          "update reminders set available_at = now() - interval '20 minutes' where equipment_id = $1",
          [result.id]
        );
        const deliveries = await notificationDeliveries(
          { delivery: 'overdue' },
          new Date()
        );
        assert.ok(deliveries.rows.some((row) => row.equipmentId === result.id));
        assert.ok(
          deliveries.rows.every((row) => row.isOverdue && !row.cancelledAt)
        );
        await executeOfficeCommand(adminToken, {
          operation: 'clearService',
          equipmentId: result.id,
          revision: data!.equipment.revision + 2,
        });
        assert.equal(
          (await equipmentDetail(result.id))?.equipment.nextServiceOn,
          null
        );
        assert.ok(
          !(
            await notificationDeliveries({ delivery: 'overdue' }, new Date())
          ).rows.some((row) => row.equipmentId === result.id)
        );
      }
    );
    async function scheduleEmailTestVisit(daysAhead: number) {
      const [{ id: requestId }] = (
        await sql(
          `insert into requests(user_id, name, phone, topic_id, locality, consent_document_id)
           values (1, 'Клиент', '+79991234567', 2, 'Истра', 1) returning id`
        )
      ).rows;
      await sql(
        'update reminder_preferences set account = false, email = true where user_id = 1'
      );
      const start = new Date(Date.now() + daysAhead * day);
      const command = {
        operation: 'scheduleVisit',
        requestId,
        address: 'Полевая, 1',
        contact: '+79991234567',
      };
      await executeOfficeCommand(adminToken, {
        ...command,
        key: randomUUID(),
        startsAt: moscowLocal(start),
        endsAt: moscowLocal(new Date(start.getTime() + 3600000)),
      });
      await sql(
        "update reminders set available_at = now() + interval '2 days' where request_id is distinct from $1 or channel <> 'email'",
        [requestId]
      );
      const [visit] = (
        await sql(
          'select id, version, starts_at from service_visits where request_id = $1',
          [requestId]
        )
      ).rows;
      const [email] = (
        await sql(
          "select id from reminders where request_id = $1 and channel = 'email' and kind = 'visit_scheduled'",
          [requestId]
        )
      ).rows;
      return { command, requestId, start, visit, email };
    }

    await t.test(
      'an in-flight email allows rescheduling and unlinking without a second send',
      async () => {
        const { sql: dbSql } = await import('drizzle-orm');
        const { requestId, command, start, visit, email } =
          await scheduleEmailTestVisit(29);
        const sending = Promise.withResolvers<void>();
        const response = Promise.withResolvers<void>();
        const dispatch = deliverReminders({
          ...delivery,
          limit: 1,
          send: async () => {
            sending.resolve();
            return response.promise;
          },
        });
        try {
          await Promise.race([
            sending.promise,
            dispatch.then(() => assert.fail('Письмо не дошло до отправки')),
          ]);
          await db.execute(
            dbSql`select id from requests where id = ${requestId} for update nowait`
          );
          await executeOfficeCommand(adminToken, {
            operation: 'editVisitDetails',
            requestId,
            visitId: visit.id,
            version: visit.version,
            address: 'Полевая, 2',
            contact: command.contact,
          });
          let competingSends = 0;
          await deliverReminders({
            ...delivery,
            send: async () => {
              competingSends++;
            },
          });
          assert.equal(competingSends, 0);

          await executeOfficeCommand(adminToken, {
            ...command,
            key: randomUUID(),
            visitId: visit.id,
            version: visit.version + 1,
            startsAt: moscowLocal(new Date(start.getTime() + day)),
            endsAt: moscowLocal(new Date(start.getTime() + day + 3600000)),
            reason: 'Перенос по просьбе клиента',
          });
          await executeOfficeCommand(adminToken, {
            operation: 'unlink',
            requestId,
            reason: 'Исправление привязки',
          });
          const [cancelled] = (
            await sql(
              'select cancelled_at, sent_at from reminders where id = $1',
              [email.id]
            )
          ).rows;
          assert.ok(cancelled.cancelled_at);
          assert.equal(cancelled.sent_at, null);
        } finally {
          response.resolve();
          await dispatch;
        }

        const [accepted] = (
          await sql(
            'select cancelled_at, sent_at, lease_until from reminders where id = $1',
            [email.id]
          )
        ).rows;
        assert.ok(accepted.cancelled_at);
        assert.ok(accepted.sent_at);
        assert.equal(accepted.lease_until, null);
        assert.equal(
          (
            await sql(
              'select id from reminders where request_id = $1 and sent_at is null and cancelled_at is null',
              [requestId]
            )
          ).rowCount,
          0
        );
      }
    );

    await t.test(
      'an SMTP acceptance can be retried with the same message key if saving it fails',
      async (subtest) => {
        const { email } = await scheduleEmailTestVisit(32);
        const sentKeys: string[] = [];
        const send = async ({ messageKey }: { messageKey: string }) => {
          sentKeys.push(messageKey);
        };
        const log = subtest.mock.method(console, 'error', () => {});
        await sql(`
          create function reject_test_acceptance() returns trigger language plpgsql as $$
          begin
            if new.id = ${Number(email.id)} and new.sent_at is not null then
              raise exception 'Simulated acceptance write failure';
            end if;
            return new;
          end;
          $$;
          create trigger reject_test_acceptance before update on reminders
          for each row execute function reject_test_acceptance();
        `);
        const now = new Date();
        try {
          await assert.rejects(
            deliverReminders({ ...delivery, send, now, limit: 1 })
          );
        } finally {
          await sql(
            'drop trigger reject_test_acceptance on reminders; drop function reject_test_acceptance()'
          );
        }
        assert.equal(log.mock.callCount(), 1);
        const [leased] = (
          await sql(
            'select sent_at, lease_until from reminders where id = $1',
            [email.id]
          )
        ).rows;
        assert.equal(leased.sent_at, null);
        assert.ok(leased.lease_until);
        await deliverReminders({
          ...delivery,
          send,
          now: new Date(now.getTime() + 61_000),
          limit: 1,
        });
        assert.deepEqual(sentKeys, [
          `reminder-${email.id}`,
          `reminder-${email.id}`,
        ]);
        const [accepted] = (
          await sql(
            'select sent_at, lease_until from reminders where id = $1',
            [email.id]
          )
        ).rows;
        assert.ok(accepted.sent_at);
        assert.equal(accepted.lease_until, null);
      }
    );

    await t.test(
      'restoration and delivery use the same visit status and version policy',
      async () => {
        const { reenableReminderChannels } =
          await import('../infra/reminder-queue');
        const { requestId, visit } = await scheduleEmailTestVisit(34);
        await sql('delete from reminders where request_id = $1', [requestId]);
        const jobs = (
          await sql(
            `insert into reminders (user_id, request_id, visit_id, visit_version, kind, channel, event_at, available_at, cancelled_at, cancel_reason)
             values
               (1, $1, $2, $3, 'visit_cancelled', 'email', $4, now(), now(), 'Канал недоступен'),
               (1, $1, $2, $3, 'visit_due', 'email', $4, now(), now(), 'Канал недоступен'),
               (1, $1, $2, $3 + 1, 'visit_scheduled', 'email', $4, now(), null, null)
             returning id`,
            [requestId, visit.id, visit.version, visit.starts_at]
          )
        ).rows;
        const [cancellation, active, stale] = jobs.map(({ id }) => id);
        const restore = () =>
          db.transaction((tx) => reenableReminderChannels(tx, 1, ['email']));
        const rows = async () =>
          (
            await sql(
              'select id, cancelled_at, sent_at from reminders where request_id = $1 order by id',
              [requestId]
            )
          ).rows;
        await restore();
        const [unrestored, restored] = await rows();
        assert.ok(unrestored.cancelled_at);
        assert.equal(restored.cancelled_at, null);
        const sentKeys: string[] = [];
        const send = async ({ messageKey }: { messageKey: string }) => {
          sentKeys.push(messageKey);
        };
        await deliverReminders({ ...delivery, send });
        assert.deepEqual(sentKeys, [`reminder-${active}`]);
        const afterActive = await rows();
        assert.ok(afterActive.find(({ id }) => id === stale)?.cancelled_at);

        await sql(
          "update service_visits set status = 'cancelled' where id = $1",
          [visit.id]
        );
        await restore();
        await deliverReminders({ ...delivery, send });
        assert.deepEqual(sentKeys, [
          `reminder-${active}`,
          `reminder-${cancellation}`,
        ]);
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
          await assert.rejects(
            db.execute(
              dbSql`select id from products where id = 1 for update nowait`
            ),
            (error) =>
              error instanceof Error &&
              (error.cause as { code?: string } | undefined)?.code === '55P03'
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
      'visits and their notifications respect database constraints',
      async () => {
        const { rows: requests } = await sql(`
        insert into requests (name, phone, topic_id, locality, consent_document_id)
        select 'Проверка выезда', '0', 1, 'Истра', 1 from generate_series(1, 3)
        returning id
      `);
        const [first, second, third] = requests.map(({ id }) => id);
        const insertVisit = `
        insert into service_visits (request_id, starts_at, ends_at, status)
        values ($1, $2, $3, $4) returning id
      `;
        const {
          rows: [visit],
        } = await sql(insertVisit, [
          first,
          '2100-01-01T10:00Z',
          '2100-01-01T12:00Z',
          'confirmed',
        ]);
        await assert.rejects(
          executeOfficeCommand(adminToken, {
            ...schedule,
            key: randomUUID(),
            requestId: third,
            startsAt: '2100-01-01T14:00',
            endsAt: '2100-01-01T16:00',
          }),
          /В календаре уже есть выезд/
        );
        const overlap = [second, '2100-01-01T11:00Z', '2100-01-01T13:00Z'];
        await assert.rejects(sql(insertVisit, [...overlap, 'scheduled']), {
          code: '23P01',
          constraint: 'service_visits_calendar_no_overlap',
        });
        await sql(insertVisit, [...overlap, 'cancelled']);
        await sql(insertVisit, [
          second,
          '2100-01-01T12:00Z',
          '2100-01-01T14:00Z',
          'scheduled',
        ]);
        await sql(insertVisit, [third, '2100-01-01T11:00Z', null, 'scheduled']);
        const workloadDay = '2100-01-01';
        const workload = await visitRows(workloadDay, workloadDay, 'workload');
        assert.deepEqual(
          workload.map(({ visit: item }) => item.requestId),
          [first, second]
        );
        const dashboard = await officeDashboard(
          {},
          3,
          new Date('2100-01-01T08:00Z')
        );
        assert.deepEqual(
          dashboard.loadVisits?.map(({ visit: item }) => item.requestId),
          [first, second]
        );

        const insertReminder = `
        insert into reminders
          (user_id, request_id, equipment_id, visit_id, visit_version, kind, channel, event_at, available_at)
        values (1, $1, $2, $3, $4, $5, 'account', '2100-01-01T10:00Z', '2099-12-31T10:00Z')
      `;
        await assert.rejects(
          sql(insertReminder, [second, null, visit.id, 1, 'visit_due']),
          { code: '23503', constraint: 'reminders_visit_request_fk' }
        );
        for (const [request, equipment, id, version] of [
          [first, null, visit.id, null],
          [first, null, null, 1],
          [null, 1, visit.id, 1],
        ]) {
          await assert.rejects(
            sql(insertReminder, [request, equipment, id, version, 'visit_due']),
            { code: '23514', constraint: 'reminders_visit_source' }
          );
        }
        await sql(insertReminder, [first, null, null, null, 'visit_due']);
        await sql(insertReminder, [null, 1, null, null, 'service_due']);
        await sql('update service_visits set version = 2 where id = $1', [
          visit.id,
        ]);
        await sql(insertReminder, [first, null, visit.id, 1, 'visit_due']);
        const insertContact = `
        insert into service_manual_contacts (request_id, visit_id, visit_version, reason)
        values ($1, $2, 1, 'Проверка ограничений')
      `;
        await assert.rejects(sql(insertContact, [second, visit.id]), {
          code: '23503',
          constraint: 'service_manual_contacts_visit_request_fk',
        });
        await sql(insertContact, [first, visit.id]);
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
          rows: [equipment],
        } = await sql(
          `
        insert into equipment (user_id, product_id, locality, address, contact_phone)
        select user_id, $1, locality, 'Другая установка', phone
        from requests where id = $2 returning id
      `,
          [product.id, requestId]
        );
        assert.ok(equipment);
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
          equipmentId: equipment.id,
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
      'a maintenance request uses the installation contact and can clear a follow-up',
      async () => {
        const {
          rows: [installation],
        } =
          await sql(`insert into equipment (user_id, external_model, locality, address)
        values (1, 'Старая установка', 'Клин', 'Лесная, 2') returning id`);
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
          equipmentId: installation.id,
          locality: 'Клин',
          address: 'Лесная, 2',
          text: '',
          source: 'phone',
          evidence: 'Подтверждено по телефону',
          consentVersionId: consent.id,
          consentAt: consent.consent_at,
        });
        const created = await requestOverview(Number(id));
        assert.equal(created?.request.equipmentId, installation.id);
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
      'staff can create manual requests and concurrent matching submissions produce one request',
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
          phone: '+79991234567',
          topicId: 2,
          locality: 'Посёлок для проверки дублей',
          address: 'Лесная, 2',
          text: '',
          source: 'phone',
          evidence: 'Подтверждено по телефону',
          consentVersionId: consent.id,
          consentAt: consent.consent_at,
        };
        const attempts = await Promise.allSettled([
          executeOfficeCommand(actor, command),
          executeOfficeCommand(adminToken, {
            ...command,
            key: randomUUID(),
            phone: '8 (999) 123-45-67',
            locality: 'поселок для проверки дублей',
            address: 'лесная 2',
          }),
        ]);
        const created = attempts.find(
          (result) => result.status === 'fulfilled'
        );
        const blocked = attempts.find((result) => result.status === 'rejected');
        assert.ok(created && blocked);
        assert.equal(blocked.reason.requestId, created.value.id);
        await sql('update requests set source = $1 where id = $2', [
          'site',
          created.value.id,
        ]);
        const draftKey = randomUUID();
        await assert.rejects(
          executeOfficeCommand(actor, {
            ...command,
            key: draftKey,
            address: '',
          }),
          { requestId: created.value.id }
        );
        const otherAddress = await executeOfficeCommand(actor, {
          ...command,
          key: draftKey,
          address: 'Лесная, 3',
        });
        assert.notEqual(otherAddress.id, created.value.id);
        await executeOfficeCommand(actor, {
          operation: 'close',
          requestId: created.value.id,
          closeReason: 'declined',
          summary: 'Клиент отказался',
        });
        const reopenedInquiry = await executeOfficeCommand(actor, {
          ...command,
          key: randomUUID(),
        });
        assert.notEqual(reopenedInquiry.id, created.value.id);
      }
    );

    await t.test(
      'role revocation transfers the reviewed open assignments atomically',
      async () => {
        const { previewStaffAssignments } =
          await import('../infra/office/staff-assignments');
        const previous = await previewStaffAssignments(3);
        const {
          rows: [open, closed],
        } = await sql(`
        INSERT INTO requests (name, phone, topic_id, locality, consent_document_id, status, assignee_id)
        VALUES ('Клиент для передачи', '+79991234561', 1, 'Истра', 1, 'new', 3),
               ('Закрыто до передачи', '+79991234561', 1, 'Истра', 1, 'cancelled', 3)
        RETURNING id
      `);
        const change = {
          operation: 'role',
          userId: 3,
          expectedRole: 'manager',
          role: 'user',
          assignmentDestination: 4,
        };
        await assert.rejects(
          executeOfficeCommand(adminToken, {
            ...change,
            expectedAssignments: previous.signature,
          }),
          /Список открытых заявок изменился/
        );
        assert.equal((await requestOverview(open.id))?.request.assigneeId, 3);

        const reviewed = await previewStaffAssignments(3);
        await assert.rejects(
          executeOfficeCommand(adminToken, {
            ...change,
            expectedAssignments: reviewed.signature,
            assignmentDestination: 1,
          }),
          /с доступом к заявкам/
        );
        const result = await executeOfficeCommand(adminToken, {
          ...change,
          expectedAssignments: reviewed.signature,
        });
        assert.equal(result.affectedAssignments, reviewed.count);
        assert.equal((await previewStaffAssignments(3)).count, 0);
        assert.equal((await requestOverview(open.id))?.request.assigneeId, 4);
        assert.equal((await requestOverview(closed.id))?.request.assigneeId, 3);

        const { auditRows } = await import('../infra/office/audit.queries');
        const audit = await auditRows({
          auditEntity: 'request',
          objectId: String(open.id),
        });
        assert.equal(audit.total, 1);
        assert.deepEqual(audit.rows[0].entry.change, {
          from: 3,
          to: 4,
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
  }
);
