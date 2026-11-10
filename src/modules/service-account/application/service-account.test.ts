import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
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

    const { db } = await import('@/shared/infra/db/db');
    const { sessionRepository } =
      await import('@/modules/auth/infra/repositories/session.repo');
    const { reviewRepository } =
      await import('@/modules/reviews/infra/repositories/review.repo');
    const { getReviewInviteState } =
      await import('@/modules/reviews/application/get-review-invite-state');
    const { getClientDashboard } = await import('../infra/client-data');
    const { moscowDate } = await import('../domain/service-account');
    const { crewBusyIntervals, officeDashboard, requestList } =
      await import('../infra/office-queries');
    const { redeemOfficeClaim } = await import('./office-commands');
    const { executeManagerServiceCommand } =
      await import('./manager-operations');
    const { createRepeatRequest } = await import('./repeat-request');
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
    INSERT INTO service_crews(name) VALUES ('Бригада 1');
    INSERT INTO consent_documents(text, published_at) VALUES ('Test consent', now());
    INSERT INTO request_topics(name, code) VALUES ('Покупка','purchase'), ('Обслуживание','maintenance');
    INSERT INTO products(name, price, slug, height_mm, width_mm, length_mm, users_min, users_max, weight_kg,
      performance_m_3_per_day, peak_flow_l, energy_consumption_kwt_per_day, depth_inflow_cm)
      VALUES ('Септима 5', 10000, 'test-model', 1, 1, 1, 1, 2, 1, 1, 1, 1, 1);
    INSERT INTO requests(user_id, name, phone, topic_id, locality, consent_document_id, status)
      VALUES (1,'Клиент','+7 999 123 45 67',1,'Истра',1,'new'),
        (NULL,'Гость','+7 999 123 45 67',1,'Истра',1,'new'),
        (1,'Клиент','+7 999 123 45 67',2,'Истра',1,'cancelled');
  `);
    const actor = 'a'.repeat(43);
    const customer = 'c'.repeat(43);
    const adminToken = 'd'.repeat(43);
    t.mock.method(sessionRepository, 'findIdentity', async (token: string) => {
      if (token === actor) return { userId: 3, authVersion: 0 };
      if (token === adminToken) return { userId: 4, authVersion: 0 };
      if (token === customer) return { userId: 1, authVersion: 0 };
      return null;
    });

    const purchase = {
      operation: 'finish',
      key: randomUUID(),
      requestId: 1,
      productId: 1,
      outcome: 'Подтверждена покупка',
      address: 'Лесная, 10',
      performedOn: moscowDate(),
    } as const;
    await assert.rejects(executeManagerServiceCommand(customer, purchase), {
      code: 'forbidden',
    });
    const confirmation = await executeManagerServiceCommand(actor, purchase);
    assert.equal(confirmation.equipmentId, 1);
    assert.equal(
      (await executeManagerServiceCommand(actor, purchase)).equipmentId,
      1
    );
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
      'INSERT INTO reminder_preferences (user_id, account, email) VALUES (1, true, true)'
    );
    const schedule = {
      operation: 'scheduleVisit',
      requestId,
      key: randomUUID(),
      crewId: 1,
      startsAt: moscowLocal(new Date(scheduledAt.getTime() - day)),
      endsAt: moscowLocal(new Date(scheduledAt.getTime() - day + 3600000)),
      address: 'Лесная, 12',
      contact: 'Клиент',
    };
    const overlaps = await Promise.allSettled([
      executeManagerServiceCommand(actor, schedule),
      executeManagerServiceCommand(actor, {
        ...schedule,
        requestId: 2,
        key: randomUUID(),
      }),
    ]);
    assert.equal(
      overlaps.filter((item) => item.status === 'fulfilled').length,
      1
    );
    const [original] = (
      await sql('SELECT id, request_id, version FROM service_visits')
    ).rows;
    if (original.request_id === 2) {
      await executeManagerServiceCommand(actor, {
        operation: 'visitStatus',
        requestId: 2,
        visitId: original.id,
        version: original.version,
        status: 'cancelled',
        reason: 'Тест',
      });
      await executeManagerServiceCommand(actor, schedule);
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
    await executeManagerServiceCommand(actor, moved);
    await executeManagerServiceCommand(actor, moved);
    await assert.rejects(
      executeManagerServiceCommand(actor, { ...moved, key: randomUUID() }),
      /уже изменён/
    );
    const visitDay = moscowDate(scheduledAt);
    assert.deepEqual(
      (await crewBusyIntervals(visitDay, 1)).map(({ id }) => id),
      [visit.id]
    );
    assert.deepEqual(await crewBusyIntervals(visitDay, 1, visit.id), []);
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

    const keys: string[] = [];
    const now = new Date();
    const delivery = { accountUrl: 'https://example.test/account' };
    const first = await deliverReminders({
      ...delivery,
      now,
      send: async ({ key }) => {
        keys.push(key);
        return new Response(null, { status: 503 });
      },
    });
    assert.equal(first.retried, 1);
    assert.equal(first.sent, 1);
    const second = await deliverReminders({
      ...delivery,
      now: new Date(now.getTime() + 6 * 60_000),
      send: async ({ key }) => {
        keys.push(key);
        return new Response(null, { status: 200 });
      },
    });
    assert.equal(second.sent, 1);
    assert.equal(keys[0], keys[1]);
    const { POST: receiveReceipt } =
      await import('@/app/api/reminders/resend/route');
    const { getEnvConfig } = await import('@/shared/config/env-config');
    const config = getEnvConfig();
    const signingKey = Buffer.from('test-only-signing-key');
    config.RESEND_WEBHOOK_SECRET = 'whsec_' + signingKey.toString('base64');
    const id = Number(keys[1].split('/')[1]);
    const payload = JSON.stringify({
      type: 'email.bounced',
      created_at: now.toISOString(),
      data: { tags: { reminder_id: String(id) } },
    });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = createHmac('sha256', signingKey)
      .update('receipt.' + timestamp + '.' + payload)
      .digest('base64');
    function receipt(signed: string) {
      return new Request('http://localhost/api/reminders/resend', {
        method: 'POST',
        body: payload,
        headers: {
          'svix-id': 'receipt',
          'svix-timestamp': timestamp,
          'svix-signature': 'v1,' + signed,
        },
      });
    }
    assert.equal((await receiveReceipt(receipt('invalid'))).status, 401);
    assert.equal((await receiveReceipt(receipt(signature))).status, 204);
    assert.equal((await receiveReceipt(receipt(signature))).status, 204);
    assert.equal(
      (
        await sql(
          'SELECT count(*)::int AS count FROM service_manual_contacts WHERE request_id = $1 AND resolved_at IS NULL',
          [requestId]
        )
      ).rows[0].count,
      1
    );

    const nextServiceOn = moscowDate(new Date(now.getTime() + 10 * day));
    const finish = {
      operation: 'finish',
      key: randomUUID(),
      requestId,
      equipmentId: 1,
      visitId: visit.id,
      version: visit.version + 1,
      completedVisit: true,
      performedOn: moscowDate(),
      outcome: 'Проверили оборудование',
      nextServiceOn,
    };
    await assert.rejects(
      executeManagerServiceCommand(actor, finish),
      /выполненный выезд/
    );
    await sql(
      "update service_visits set starts_at = now() - interval '2 minutes', ends_at = now() - interval '1 minute' where id = $1",
      [visit.id]
    );
    finish.performedOn = moscowDate(new Date(Date.now() - 120_000));
    await Promise.all([
      executeManagerServiceCommand(actor, finish),
      executeManagerServiceCommand(actor, finish),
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
    const guest = await executeManagerServiceCommand(actor, {
      ...purchase,
      requestId: 2,
      key: randomUUID(),
    });
    assert.ok(guest.equipmentId);
    const claim = await executeManagerServiceCommand(actor, {
      operation: 'issueClaim',
      requestId: 2,
      userId: 2,
    });
    assert.ok(claim.code);
    assert.equal(await redeemOfficeClaim(1, 2, claim.code), false);
    assert.equal(await redeemOfficeClaim(2, 2, claim.code), true);
    assert.equal(await redeemOfficeClaim(2, 2, claim.code), false);
    assert.equal((await getClientDashboard(2)).equipment.length, 1);
    await executeManagerServiceCommand(adminToken, {
      operation: 'unlink',
      requestId: 2,
      reason: 'Проверка исправления привязки',
    });
    assert.equal((await getClientDashboard(2)).equipment.length, 0);
    const dashboard = await getClientDashboard(1);
    assert.equal(dashboard.equipment[0].nextServiceOn, nextServiceOn);
    assert.equal(dashboard.records[0].summary, 'Проверили оборудование');
    assert.equal(dashboard.reminders.length, 0);
    assert.equal(await reviewRepository.canReview(requestId, 1), true);
    assert.equal(await reviewRepository.canReview(requestId, 2), false);

    const issued = await executeManagerServiceCommand(actor, {
      operation: 'issueReviewInvite',
      requestId,
    });
    assert.ok(issued.path);
    const oldToken = issued.path.split('/').at(-1)!;
    const reissued = await executeManagerServiceCommand(actor, {
      operation: 'issueReviewInvite',
      requestId,
    });
    assert.ok(reissued.path);
    assert.equal(await getReviewInviteState(oldToken), 'invalid');
    const token = reissued.path.split('/').at(-1)!;
    assert.equal(await getReviewInviteState(token), 'available');
    const review = {
      name: 'Клиент',
      text: 'Спасибо!',
      consentDocumentId: 1,
      avatarPath: '/media/reviews/930fc816-8784-46be-911c-e535e1f68a7e.webp',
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
    assert.equal(await getReviewInviteState(token), 'used');
    assert.equal(await reviewRepository.create(token, review), false);
    assert.equal(
      await reviewRepository.createFromAccount(1, {
        ...review,
        userId: 1,
        avatarPath: '/media/reviews/930fc816-8784-46be-911c-e535e1f68a7f.webp',
      }),
      true
    );
    const [purchaseReview] = (
      await sql('SELECT id FROM reviews WHERE request_id = 1')
    ).rows;
    await executeManagerServiceCommand(actor, {
      operation: 'moderateReview',
      reviewId: purchaseReview.id,
      status: 'accepted',
    });
    assert.ok(
      (await getClientDashboard(1)).reviews.some(
        (item) => item.id === purchaseReview.id && item.status === 'accepted'
      )
    );
    assert.deepEqual((await getClientDashboard(2)).reviews, []);
    await assert.rejects(
      executeManagerServiceCommand(adminToken, {
        operation: 'role',
        userId: 4,
        role: 'user',
      }),
      /остаться администратор/
    );
    await executeManagerServiceCommand(adminToken, {
      operation: 'role',
      userId: 3,
      role: 'user',
    });
    await assert.rejects(
      executeManagerServiceCommand(actor, {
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
        const { getEnvConfig } = await import('@/shared/config/env-config');
        const env = getEnvConfig();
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
          officeProduct,
          publishOfficeProduct,
          productPreviewSignature,
          saveOfficeProduct,
        } =
          await import('@/modules/products/application/management/office-catalog');
        const { manageReview, updateReviewConsent, publishedReviewRows } =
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
              await changeOfficeGallery(1, 4, { append: { path, alt } });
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
        await changeOfficeGallery(1, 4, {
          index: 2,
          operation: 'up',
          version: preview.version,
        });
        await assert.rejects(
          publishOfficeProduct(
            4,
            1,
            preview.version,
            productPreviewSignature(preview)
          ),
          /Снова откройте/
        );
        const changed = await officeProduct(1);
        assert.ok(changed);
        await executeManagerServiceCommand(adminToken, {
          operation: 'estimate',
          requestId: 1,
          equipment: '11000',
          installation: '5000',
          extras: '800',
        });
        await saveOfficeProduct(
          4,
          { ...changed.data, price: '14000' },
          1,
          changed.version
        );
        const final = await officeProduct(1);
        assert.ok(final);
        await publishOfficeProduct(
          4,
          1,
          final.version,
          productPreviewSignature(final)
        );
        const gallery = (
          await productCatalogRepository.findBySlug('test-model')
        )?.images;
        assert.equal(gallery?.[0].path, '/cover.webp');
        assert.equal(gallery?.[1].path, preview.images[2].path);
        for (const path of paths)
          assert.equal((await getMedia(path)).status, 200);
        assert.equal(
          (await sql('SELECT estimate_equipment FROM requests WHERE id = 1'))
            .rows[0].estimate_equipment,
          '11000.00'
        );

        await assert.rejects(
          saveOfficeProduct(4, changed.data, 1, 0),
          /Черновик изменился/
        );
        await archiveOfficeProduct(4, 1, true);
        const archived = await officeProduct(1);
        assert.ok(archived);
        await saveOfficeProduct(4, archived.data, 1, archived.version);
        const archivedDraft = await officeProduct(1);
        assert.ok(archivedDraft);
        await publishOfficeProduct(
          4,
          1,
          archivedDraft.version,
          productPreviewSignature(archivedDraft)
        );
        assert.equal(
          await productCatalogRepository.findBySlug('test-model'),
          undefined
        );
        await archiveOfficeProduct(4, 1, false);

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
        await assert.rejects(
          manageReview(adminToken, purchaseReview.id, 'publish'),
          /действующее согласие/
        );
        assert.ok(
          await updateReviewConsent(
            { userId: 1, reviewId: purchaseReview.id },
            true,
            '1'
          )
        );
        await manageReview(adminToken, purchaseReview.id, 'publish');
        assert.equal((await getMedia(snapshot)).status, 200);
        assert.equal(
          (await publishedReviewRows('test-model'))[0]?.id,
          purchaseReview.id
        );
        await updateReviewConsent(
          { userId: 1, reviewId: purchaseReview.id },
          false,
          '1'
        );
        assert.equal((await getMedia(snapshot)).status, 404);
        assert.deepEqual(await publishedReviewRows('test-model'), []);
        const { saveOfficeDocument, publishOfficeDocument } =
          await import('@/modules/legal-documents/application/office-documents');
        const draft = await saveOfficeDocument('consent', 'Текст черновика');
        await saveOfficeDocument(
          'consent',
          'Изменённый текст',
          draft.id,
          draft.text
        );
        await assert.rejects(
          publishOfficeDocument(4, 'consent', draft.id, draft.text, false),
          /Снова откройте/
        );
        const published = await publishOfficeDocument(
          4,
          'consent',
          draft.id,
          'Изменённый текст',
          false
        );
        const restored = await publishOfficeDocument(
          4,
          'consent',
          1,
          'Test consent',
          true
        );
        assert.notEqual(published.id, restored.id);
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
          await executeManagerServiceCommand(adminToken, {
            operation: 'scheduleVisit',
            key: randomUUID(),
            requestId,
            crewId: 1,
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
          await executeManagerServiceCommand(adminToken, {
            operation: 'visitStatus',
            requestId,
            visitId,
            version,
            status: 'cancelled',
            reason: 'Клиент отменил выезд',
          });
          await executeManagerServiceCommand(adminToken, {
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
      'relinking a purchase revokes related access and requires a separate work claim',
      async () => {
        const [{ id: related }] = (
          await sql(
            `insert into requests (user_id, name, phone, topic_id, locality, consent_document_id, equipment_id, product_id)
         values (1, 'Клиент', '+79991234567', 2, 'Истра', 1, 1, 1) returning id`
          )
        ).rows;
        await executeManagerServiceCommand(adminToken, {
          operation: 'unlink',
          requestId: 1,
          reason: 'Исправление аккаунта',
        });
        assert.equal(
          (await sql('select user_id from requests where id = $1', [related]))
            .rows[0].user_id,
          null
        );
        const key = randomUUID();
        const issued = await executeManagerServiceCommand(adminToken, {
          operation: 'issueClaim',
          requestId: 1,
          userId: 2,
          key,
        });
        assert.ok(issued.code);
        assert.deepEqual(
          await executeManagerServiceCommand(adminToken, {
            operation: 'issueClaim',
            requestId: 1,
            userId: 2,
            key,
          }),
          { id: 1, replayed: true }
        );
        assert.equal(await redeemOfficeClaim(2, 1, issued.code), true);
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
        const workClaim = await executeManagerServiceCommand(adminToken, {
          operation: 'issueClaim',
          requestId: related,
          userId: 2,
        });
        assert.ok(workClaim.code);
        assert.equal(await redeemOfficeClaim(2, related, workClaim.code), true);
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
        await executeManagerServiceCommand(adminToken, estimate);
        await assert.rejects(
          executeManagerServiceCommand(adminToken, {
            ...estimate,
            equipment: '500',
          }),
          /Запись изменена/
        );
        await executeManagerServiceCommand(adminToken, {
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
      'a standalone installation creates a manual service contact',
      async () => {
        const result = await executeManagerServiceCommand(adminToken, {
          operation: 'editEquipment',
          key: randomUUID(),
          externalModel: 'Сторонняя модель',
          customerName: 'Клиент без аккаунта',
          contactPhone: '+79991234569',
          locality: 'Истра',
          address: 'Полевая, 1',
          serialNumber: '',
        });
        const next = moscowDate(new Date(Date.now() + day));
        await executeManagerServiceCommand(adminToken, {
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
        await executeManagerServiceCommand(adminToken, {
          operation: 'resolveServiceContact',
          equipmentId: result.id,
          manualId: task.id,
          summary: 'Дату подтвердили',
        });
        assert.ok(
          (
            await sql(
              'select resolved_at from service_manual_contacts where id = $1',
              [task.id]
            )
          ).rows[0].resolved_at
        );
      }
    );
    await t.test(
      'a delivery holds the source lock until the provider responds',
      async () => {
        const { sql: dbSql } = await import('drizzle-orm');
        const [{ id: sendingRequest }] = (
          await sql(
            `insert into requests(user_id, name, phone, topic_id, locality, consent_document_id)
         values (1, 'Клиент', '+79991234567', 2, 'Истра', 1) returning id`
          )
        ).rows;
        await sql(
          'update reminder_preferences set account = false, email = true where user_id = 1'
        );
        const start = new Date(Date.now() + 14 * day);
        await executeManagerServiceCommand(adminToken, {
          operation: 'scheduleVisit',
          key: randomUUID(),
          requestId: sendingRequest,
          crewId: 1,
          startsAt: moscowLocal(start),
          endsAt: moscowLocal(new Date(start.getTime() + 3600000)),
          address: 'Полевая, 1',
          contact: '+79991234567',
        });
        await sql(
          "update reminders set available_at = now() + interval '1 day' where request_id is distinct from $1",
          [sendingRequest]
        );

        const sending = Promise.withResolvers<void>();
        const response = Promise.withResolvers<Response>();
        const dispatch = deliverReminders({
          ...delivery,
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
          await assert.rejects(
            db.execute(
              dbSql`select id from requests where id = ${sendingRequest} for update nowait`
            ),
            (error) =>
              error instanceof Error &&
              (error.cause as { code?: string } | undefined)?.code === '55P03'
          );
        } finally {
          response.resolve(new Response(null, { status: 200 }));
          await dispatch;
        }
        await executeManagerServiceCommand(adminToken, {
          operation: 'unlink',
          requestId: sendingRequest,
          reason: 'Исправление привязки',
        });
        const [job] = (
          await sql(
            "select sent_at from reminders where request_id = $1 and channel = 'email' and kind = 'visit_scheduled'",
            [sendingRequest]
          )
        ).rows;
        assert.ok(job.sent_at);
        assert.equal(
          (
            await sql(
              'select id from reminders where request_id = $1 and sent_at is null and cancelled_at is null',
              [sendingRequest]
            )
          ).rowCount,
          0
        );
      }
    );
  }
);
