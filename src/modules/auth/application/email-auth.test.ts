import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import nodemailer, { type SendMailOptions } from 'nodemailer';
import { Client } from 'pg';

// A separate database URL is required so the regular suite needs no services.
test(
  'email registration and password recovery with PostgreSQL',
  {
    skip: !process.env.AUTH_TEST_DB_URL,
  },
  async (t) => {
    const schema = `auth_test_${randomUUID().replaceAll('-', '')}`;
    const url = new URL(process.env.AUTH_TEST_DB_URL!);
    const admin = new Client({ connectionString: url.toString() });
    await admin.connect();
    await admin.query(`CREATE SCHEMA "${schema}"`);
    url.searchParams.set('options', `-csearch_path=${schema},public`);
    process.env.DB_URL = url.toString();
    process.env.REDIS_HOST = 'localhost';
    process.env.REDIS_PORT = '6379';
    process.env.REDIS_PASSWORD = 'test-password';
    process.env.AI_API_KEY = 'test-key';
    process.env.AI_API_URL = 'https://provider.invalid/v1';
    process.env.AUTH_CODE_SECRET =
      'test-only-secret-with-at-least-32-characters';

    process.env.SMTP_HOST = 'smtp.example.test';
    process.env.SMTP_PORT = '587';
    process.env.SMTP_FROM_EMAIL = 'test@example.test';
    process.env.SMTP_USER = '';
    process.env.SMTP_PASSWORD = '';
    const redis = createRequire(import.meta.url)(
      'redis'
    ) as typeof import('redis');
    const counters = new Map<string, { value: number; expires: number }>();
    const cached = new Map<string, { value: string; expires: number }>();
    let clock = Date.now();
    const fakeRedis = {
      isReady: true,
      on: () => {},
      eval: async (
        _script: string,
        options: { keys: string[]; arguments: string[] }
      ) => {
        const limits = options.keys.map((key, index) => {
          const [max, windowMs, charge] = options.arguments.slice(index * 3);
          const existing = counters.get(key);
          const entry =
            existing && existing.expires > clock
              ? existing
              : { value: 0, expires: clock + Number(windowMs) };
          return { key, entry, max: Number(max), charge };
        });
        const retry = Math.max(
          0,
          ...limits.map(({ entry, max }) =>
            entry.value >= max ? entry.expires - clock : 0
          )
        );
        if (retry) return retry;
        for (const { key, entry, charge } of limits) {
          if (charge === '1') {
            entry.value++;
            counters.set(key, entry);
          }
        }
        return 0;
      },
      set: async (
        key: string,
        value: string,
        options: { expiration: { value: number } }
      ) => {
        if (cached.has(key)) return null;
        cached.set(key, { value, expires: options.expiration.value });
        return 'OK';
      },
      get: async (key: string) => cached.get(key)?.value ?? null,
      del: async (key: string) => cached.delete(key),
    };
    t.mock.method(
      redis,
      'createClient',
      () => fakeRedis as unknown as ReturnType<typeof redis.createClient>
    );
    const messages = new Map<string, string>();
    let mailUnavailable = false;
    let checkPersistedCode: ((id: string) => Promise<void>) | undefined;
    const send = t.mock.fn(async ({ to, messageId, text }: SendMailOptions) => {
      if (mailUnavailable)
        throw Object.assign(new Error('SMTP temporarily unavailable'), {
          code: 'ECONNECTION',
        });
      const id = /^<auth-([^@]+)@example\.test>$/.exec(messageId ?? '')?.[1];
      assert.ok(id);
      await checkPersistedCode?.(id);
      const code = /Ваш код: (\d{6})/.exec(String(text))?.[1];
      assert.ok(to && typeof to === 'object' && 'address' in to);
      if (code) messages.set(id, code);
      else assert.match(String(text), /У вас уже есть аккаунт/);
      return { accepted: [to.address] };
    });
    t.mock.method(nodemailer, 'createTransport', () => ({ sendMail: send }));
    t.beforeEach(() => counters.clear());
    const { db } = await import('@/shared/infra/db/db');
    t.after(async () => {
      await db.$client.end();
      await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
      await admin.end();
    });
    await migrate(db, {
      migrationsFolder: fileURLToPath(
        new URL('../../../../drizzle/', import.meta.url)
      ),
      migrationsSchema: schema,
    });
    const { seedRoles } =
      await import('../../../../scripts/seed/tasks/seed-roles');
    await seedRoles(db);
    await db.$client.query(
      "INSERT INTO consent_documents(text, published_at) VALUES ('Consent v1', now())"
    );

    const { register, resendRegistrationCode } = await import('./register');
    const { confirmRegistration } = await import('./confirm-registration');
    const { login } = await import('./login');
    const { getCurrentUser } = await import('./get-current-user');
    const { requestPasswordReset, resetPassword } =
      await import('./password-reset');
    const {
      updateProfile,
      requestAccountChange,
      confirmAccountChange,
      resendAccountChange,
    } = await import('./account');
    const { userRepository } =
      await import('@/modules/users/infra/repositories/user.repo');
    const { AuthError } = await import('../domain/auth-error');
    let consentVersionId = 1;
    const input = (email: string) => ({
      name: 'Анна',
      email,
      phone: '+7 (999) 123-45-67',
      password: 'initial-password',
      consent: true,
      consentVersionId,
    });
    const codeInput = (id: string) => ({ id, code: messages.get(id)! });
    const errorCode = (code: string) => (error: unknown) =>
      error instanceof AuthError && error.code === code;

    async function account(email: string) {
      const draft = await register(input(email));
      const result = await confirmRegistration(codeInput(draft.id));
      assert.equal(result.status, 'registered');
      if (result.status !== 'registered') throw new Error('Missing session');
      counters.clear();
      return result.session.token;
    }

    await t.test(
      'legacy session keys cannot authenticate after counters are restored',
      async () => {
        const token = await account('old-session@example.test');
        const user = await getCurrentUser(token);
        assert.ok(user);
        const legacyToken = 'a'.repeat(43);
        const digest = createHash('sha256').update(legacyToken).digest('hex');
        cached.set(`auth:session:${digest}`, {
          value: JSON.stringify({
            userId: user.id,
            authVersion: user.authVersion,
          }),
          expires: clock + 60_000,
        });
        assert.equal(await getCurrentUser(legacyToken), null);
        assert.ok(await getCurrentUser(token));
      }
    );

    await t.test(
      'registration requires a valid phone and creates no user before email confirmation',
      async () => {
        await assert.rejects(
          register({ ...input('phone@example.test'), phone: 'abc' })
        );
        const challenge = await register(input(' Pending@EXAMPLE.test '));
        assert.equal(challenge.email, 'pending@example.test');
        assert.equal(
          await userRepository.findByEmail(challenge.email),
          undefined
        );
        const stored = await db.$client.query(
          'SELECT payload, code_hash FROM auth_email_challenges WHERE id=$1',
          [challenge.id]
        );
        assert.equal(stored.rows[0].payload.password, undefined);
        assert.match(stored.rows[0].payload.passwordHash, /^\$argon2id\$/);
        assert.equal(stored.rows[0].code_hash.length, 64);
        assert.notEqual(stored.rows[0].code_hash, messages.get(challenge.id));
        const result = await confirmRegistration(codeInput(challenge.id));
        assert.equal(result.status, 'registered');
        const user = await userRepository.findByEmail(challenge.email);
        assert.equal(user?.phone, '+7 (999) 123-45-67');
        assert.ok(user?.emailVerifiedAt);
        await assert.rejects(
          confirmRegistration(codeInput(challenge.id)),
          errorCode('invalid_code')
        );
        clock += 61_000;
        const existing = await register(input('PENDING@example.test'));
        assert.deepEqual(Object.keys(existing), Object.keys(challenge));
        assert.equal(existing.email, challenge.email);
        assert.equal(messages.has(existing.id), false);
        await assert.rejects(
          confirmRegistration({ id: existing.id, code: '000000' }),
          errorCode('code_incorrect')
        );
        clock += 61_000;
        const resent = await resendRegistrationCode(existing.id);
        assert.equal(resent.email, existing.email);
        assert.equal(messages.has(resent.id), false);
      }
    );

    await t.test(
      'delivery enforces cooldown and hourly limits without replacing a valid code',
      async () => {
        let challenge = await register(input('limited@example.test'));
        await assert.rejects(
          resendRegistrationCode(challenge.id),
          errorCode('rate_limited')
        );
        for (let attempt = 0; attempt < 4; attempt++) {
          clock += 61_000;
          challenge = await resendRegistrationCode(challenge.id);
        }
        clock += 61_000;
        await assert.rejects(
          resendRegistrationCode(challenge.id),
          errorCode('rate_limited')
        );
        assert.equal(
          (await confirmRegistration(codeInput(challenge.id))).status,
          'registered'
        );
      }
    );

    await t.test(
      'password sign-in limits attempts before running further password checks',
      async () => {
        for (let attempt = 0; attempt < 15; attempt++) {
          await assert.rejects(
            login({ email: 'absent@example.test', password: 'incorrect' }),
            errorCode('invalid_credentials')
          );
        }
        await assert.rejects(
          login({ email: 'absent@example.test', password: 'incorrect' }),
          errorCode('rate_limited')
        );
      }
    );

    await t.test('the sign-in throttle isolates trusted sources', async () => {
      const account = input('pending@example.test');
      const invalid = { email: account.email, password: 'incorrect' };
      for (let attempt = 0; attempt < 15; attempt++) {
        await assert.rejects(
          login(invalid, 'source-a'),
          errorCode('invalid_credentials')
        );
      }
      await assert.rejects(
        login(invalid, 'source-a'),
        errorCode('rate_limited')
      );
      const signedIn = await login(
        { email: account.email, password: account.password },
        'source-b'
      );
      assert.equal(signedIn.user.email, account.email);
    });

    await t.test(
      'wrong guesses persist, lock after five attempts, and resend invalidates the prior challenge',
      async () => {
        const challenge = await register(input('attempts@example.test'));
        const wrongCode =
          messages.get(challenge.id) === '000000' ? '111111' : '000000';
        const guesses = await Promise.allSettled(
          Array.from({ length: 5 }, () =>
            confirmRegistration({ id: challenge.id, code: wrongCode })
          )
        );
        assert.deepEqual(
          guesses
            .map((guess) => {
              assert.equal(guess.status, 'rejected');
              assert.ok(guess.reason instanceof AuthError);
              return guess.reason.code;
            })
            .sort(),
          ['code_attempts_exhausted', ...Array(4).fill('code_incorrect')]
        );
        const stored = await db.$client.query(
          'SELECT attempts FROM auth_email_challenges WHERE id=$1',
          [challenge.id]
        );
        assert.equal(stored.rows[0].attempts, 5);
        await assert.rejects(
          confirmRegistration(codeInput(challenge.id)),
          errorCode('code_attempts_exhausted')
        );
        clock += 61_000;
        const fresh = await resendRegistrationCode(challenge.id);
        await assert.rejects(
          confirmRegistration(codeInput(challenge.id)),
          errorCode('invalid_code')
        );
        assert.equal(
          (await confirmRegistration(codeInput(fresh.id))).status,
          'registered'
        );
      }
    );

    await t.test(
      'concurrent confirmation creates exactly one account',
      async () => {
        const challenge = await register(input('concurrent@example.test'));
        const results = await Promise.allSettled([
          confirmRegistration(codeInput(challenge.id)),
          confirmRegistration(codeInput(challenge.id)),
        ]);
        assert.equal(
          results.filter((result) => result.status === 'fulfilled').length,
          1
        );
        assert.equal(
          (
            await db.$client.query('SELECT id FROM users WHERE email=$1', [
              challenge.email,
            ])
          ).rowCount,
          1
        );
      }
    );

    await t.test(
      'expired codes and changed consent cannot create an account',
      async () => {
        const challenge = await register(input('expired@example.test'));
        await db.$client.query(
          "UPDATE auth_email_challenges SET expires_at=now()-interval '1 minute' WHERE id=$1",
          [challenge.id]
        );
        await assert.rejects(
          confirmRegistration(codeInput(challenge.id)),
          errorCode('code_expired')
        );
        const stale = await register(input('consent@example.test'));
        const published = await db.$client.query(
          "INSERT INTO consent_documents(text,published_at) VALUES ('Consent v2',now()+interval '1 second') RETURNING id"
        );
        consentVersionId = published.rows[0].id;
        await assert.rejects(
          confirmRegistration(codeInput(stale.id)),
          errorCode('consent_changed')
        );
        assert.equal(await userRepository.findByEmail(stale.email), undefined);
      }
    );

    await t.test(
      'a code is committed before the SMTP send starts',
      async (child) => {
        let checked = false;
        checkPersistedCode = async (id) => {
          const { rows } = await db.$client.query(
            'SELECT code_hash FROM auth_email_challenges WHERE id = $1 AND replaced_by IS NULL',
            [id]
          );
          assert.match(rows[0]?.code_hash ?? '', /^[a-f0-9]{64}$/);
          checked = true;
        };
        child.after(() => {
          checkPersistedCode = undefined;
        });
        await register(input('persisted-before-email@example.test'));
        assert.equal(checked, true);
      }
    );

    await t.test(
      'delivery failure leaves no account and can be retried',
      async (child) => {
        mailUnavailable = true;
        child.after(() => {
          mailUnavailable = false;
        });
        await assert.rejects(
          register(input('delivery@example.test')),
          errorCode('email_unavailable')
        );
        assert.equal(
          await userRepository.findByEmail('delivery@example.test'),
          undefined
        );
      }
    );
    await t.test(
      'failed resend keeps the previously delivered registration code usable',
      async (child) => {
        const challenge = await register(input('resend-failure@example.test'));
        clock += 61_000;
        mailUnavailable = true;
        child.after(() => {
          mailUnavailable = false;
        });
        await assert.rejects(
          resendRegistrationCode(challenge.id),
          errorCode('email_unavailable')
        );
        assert.equal(
          (await confirmRegistration(codeInput(challenge.id))).status,
          'registered'
        );
      }
    );

    await t.test(
      'a registration can be completed after delivery recovers',
      async () => {
        const challenge = await register(input('delivery@example.test'));
        assert.equal(
          (await confirmRegistration(codeInput(challenge.id))).status,
          'registered'
        );
      }
    );

    await t.test(
      'unknown recovery email has the same code errors without sending mail',
      async () => {
        const count = send.mock.callCount();
        const result = await requestPasswordReset({
          email: 'missing@example.test',
        });
        assert.equal(result.email, 'missing@example.test');
        assert.equal(typeof result.id, 'string');
        assert.equal(send.mock.callCount(), count);
        assert.ok(counters.size > 0);
        assert.equal(counters.has('auth:email-limit:global-hour'), false);
        for (let i = 1; i <= 5; i++) {
          await assert.rejects(
            resetPassword({
              id: result.id,
              code: '000000',
              password: 'replacement-password',
            }),
            errorCode(i === 5 ? 'code_attempts_exhausted' : 'code_incorrect')
          );
        }
        await db.$client.query(
          "UPDATE auth_email_challenges SET expires_at=now()-interval '1 minute' WHERE id=$1",
          [result.id]
        );
        await assert.rejects(
          resetPassword({
            id: result.id,
            code: '000000',
            password: 'replacement-password',
          }),
          errorCode('code_expired')
        );
      }
    );

    await t.test(
      'password recovery is single-use and revokes previous sessions',
      async () => {
        const old = await login({
          email: 'pending@example.test',
          password: 'initial-password',
        });
        assert.ok(await getCurrentUser(old.session.token));
        const challenge = await requestPasswordReset({
          email: 'pending@example.test',
        });
        await assert.rejects(
          confirmRegistration(codeInput(challenge.id)),
          errorCode('invalid_code')
        );
        const reset = {
          ...codeInput(challenge.id),
          password: 'replacement-password',
        };
        const results = await Promise.allSettled([
          resetPassword(reset),
          resetPassword(reset),
        ]);
        assert.equal(
          results.filter((result) => result.status === 'fulfilled').length,
          1
        );
        assert.equal(await getCurrentUser(old.session.token), null);
        await assert.rejects(
          login({ email: challenge.email, password: 'initial-password' }),
          errorCode('invalid_credentials')
        );
        const current = await login({
          email: challenge.email,
          password: reset.password,
        });
        assert.ok(await getCurrentUser(current.session.token));
        await assert.rejects(resetPassword(reset), errorCode('invalid_code'));
      }
    );

    await t.test(
      'changing the account email invalidates recovery codes issued to the old address',
      async () => {
        const email = 'recovery-email-change@example.test';
        await account(email);
        const challenge = await requestPasswordReset({ email });
        const user = await userRepository.findByEmail(challenge.email);
        await userRepository.update(user!.id, {
          email: 'new-address@example.test',
        });
        await assert.rejects(
          resetPassword({
            ...codeInput(challenge.id),
            password: 'stale-reset-password',
          }),
          errorCode('invalid_code')
        );
      }
    );

    await t.test(
      'a session store failure after confirmation still reports the created account',
      async (child) => {
        const challenge = await register(input('no-session@example.test'));
        child.mock.method(fakeRedis, 'set', async () => {
          throw new Error('Redis offline');
        });
        assert.equal(
          (await confirmRegistration(codeInput(challenge.id))).status,
          'registered_without_session'
        );
        assert.ok(await userRepository.findByEmail(challenge.email));
      }
    );

    await t.test(
      'profile updates only personal names and rejects unauthenticated or privileged input',
      async () => {
        const token = await account('profile@example.test');
        const data = { name: ' Анна ', surname: ' Иванова ', patronymic: '' };
        await assert.rejects(
          updateProfile(undefined, data),
          errorCode('unauthenticated')
        );
        await assert.rejects(updateProfile(token, { ...data, roleId: 2 }));
        await assert.rejects(
          updateProfile(token, { ...data, email: 'bypass@example.test' })
        );
        await assert.rejects(
          updateProfile(token, { ...data, name: 'x'.repeat(26) })
        );
        await updateProfile(token, data);
        const user = await getCurrentUser(token);
        assert.equal(user?.name, 'Анна');
        assert.equal(user?.surname, 'Иванова');
        assert.equal(user?.patronymic, null);
        assert.equal(user?.email, 'profile@example.test');
      }
    );

    await t.test(
      'phone changes wait for email confirmation, renew the current session and revoke previous sessions',
      async () => {
        const token = await account('phone-change@example.test');
        const change = await requestAccountChange(token, {
          field: 'phone',
          value: '+7 (999) 222-33-44',
        });
        assert.equal(change.email, 'phone-change@example.test');
        assert.equal((await getCurrentUser(token))?.phone, input('').phone);
        const result = await confirmAccountChange(token, codeInput(change.id));
        assert.equal(result.status, 'updated');
        if (result.status !== 'updated') throw new Error('Missing session');
        assert.equal(await getCurrentUser(token), null);
        assert.equal(
          (await getCurrentUser(result.session.token))?.phone,
          '+7 (999) 222-33-44'
        );
        await assert.rejects(
          confirmAccountChange(result.session.token, codeInput(change.id)),
          errorCode('invalid_code')
        );
        counters.clear();
        const restore = await requestAccountChange(result.session.token, {
          field: 'phone',
          value: input('').phone,
        });
        const restored = await confirmAccountChange(
          result.session.token,
          codeInput(restore.id)
        );
        assert.equal(restored.status, 'updated');
        if (restored.status !== 'updated') throw new Error('Missing session');
        assert.equal(
          (await getCurrentUser(restored.session.token))?.phone,
          input('').phone
        );
        assert.equal(await getCurrentUser(result.session.token), null);
        assert.equal(await getCurrentUser(token), null);
      }
    );

    await t.test(
      'account challenges are bound to their owner and cannot confirm password recovery',
      async () => {
        const token = await account('owner@example.test');
        const other = await account('other-owner@example.test');
        const change = await requestAccountChange(token, {
          field: 'phone',
          value: '+79993334455',
        });
        await assert.rejects(
          confirmAccountChange(other, codeInput(change.id)),
          errorCode('invalid_code')
        );
        await assert.rejects(
          resendAccountChange(other, change.id),
          errorCode('invalid_code')
        );
        await assert.rejects(
          resetPassword({
            ...codeInput(change.id),
            password: 'unauthorized-password',
          }),
          errorCode('invalid_code')
        );
        assert.equal(
          (await confirmAccountChange(token, codeInput(change.id))).status,
          'updated'
        );
      }
    );

    await t.test(
      'password changes store only a hash before confirmation and invalidate old passwords and recovery codes',
      async () => {
        const token = await account('change-password@example.test');
        const reset = await requestPasswordReset({
          email: 'change-password@example.test',
        });
        clock += 61_000;
        const change = await requestAccountChange(token, {
          field: 'password',
          value: 'new-confirmed-password',
        });
        const stored = await db.$client.query(
          'SELECT payload FROM auth_email_challenges WHERE id=$1',
          [change.id]
        );
        assert.equal(stored.rows[0].payload.change.value, undefined);
        assert.match(
          stored.rows[0].payload.change.passwordHash,
          /^\$argon2id\$/
        );
        await login({ email: change.email, password: 'initial-password' });
        const result = await confirmAccountChange(token, codeInput(change.id));
        assert.equal(result.status, 'updated');
        await assert.rejects(
          login({ email: change.email, password: 'initial-password' }),
          errorCode('invalid_credentials')
        );
        await login({
          email: change.email,
          password: 'new-confirmed-password',
        });
        await assert.rejects(
          resetPassword({ ...codeInput(reset.id), password: 'stale-password' }),
          errorCode('invalid_code')
        );
      }
    );

    await t.test(
      'email changes require the old and new addresses, keep the account unchanged between steps and remain single-use',
      async () => {
        const token = await account('old-email@example.test');
        const change = await requestAccountChange(token, {
          field: 'email',
          value: ' NEW-EMAIL@EXAMPLE.test ',
        });
        assert.equal(change.email, 'old-email@example.test');
        const next = await confirmAccountChange(token, codeInput(change.id));
        assert.equal(next.status, 'new_email');
        if (next.status !== 'new_email')
          throw new Error('Missing new email challenge');
        assert.equal(next.email, 'new-email@example.test');
        assert.equal(
          (await getCurrentUser(token))?.email,
          'old-email@example.test'
        );
        await assert.rejects(
          confirmAccountChange(token, codeInput(change.id)),
          errorCode('invalid_code')
        );
        clock += 61_000;
        const resent = await resendAccountChange(token, next.id);
        assert.equal(resent.email, next.email);
        await assert.rejects(
          confirmAccountChange(token, codeInput(next.id)),
          errorCode('invalid_code')
        );
        const result = await confirmAccountChange(token, codeInput(resent.id));
        assert.equal(result.status, 'updated');
        if (result.status !== 'updated') throw new Error('Missing session');
        assert.equal(await getCurrentUser(token), null);
        const current = await getCurrentUser(result.session.token);
        assert.equal(current?.email, 'new-email@example.test');
        assert.ok(current?.emailVerifiedAt);
        await login({ email: next.email, password: 'initial-password' });
      }
    );

    await t.test(
      'concurrent changes cannot overwrite an already confirmed change or claim an occupied email',
      async () => {
        const token = await account('concurrent-change@example.test');
        await assert.rejects(
          requestAccountChange(token, {
            field: 'email',
            value: 'profile@example.test',
          }),
          errorCode('email_taken')
        );
        const change = await requestAccountChange(token, {
          field: 'email',
          value: 'claim@example.test',
        });
        const next = await confirmAccountChange(token, codeInput(change.id));
        if (next.status !== 'new_email')
          throw new Error('Missing new email challenge');
        await userRepository.update(
          (await userRepository.findByEmail('profile@example.test'))!.id,
          { email: next.email }
        );
        await assert.rejects(
          confirmAccountChange(token, codeInput(next.id)),
          errorCode('email_taken')
        );
        assert.equal((await getCurrentUser(token))?.email, change.email);
        clock += 61_000;
        const phone = await requestAccountChange(token, {
          field: 'phone',
          value: '+79992221100',
        });
        const results = await Promise.allSettled([
          confirmAccountChange(token, codeInput(phone.id)),
          confirmAccountChange(token, codeInput(phone.id)),
        ]);
        assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
      }
    );

    await t.test(
      'wrong, expired and replaced account codes cannot apply changes',
      async () => {
        const token = await account('invalid-change@example.test');
        const change = await requestAccountChange(token, {
          field: 'phone',
          value: '+79991112233',
        });
        const wrong =
          messages.get(change.id) === '000000' ? '111111' : '000000';
        for (let i = 0; i < 5; i++)
          await assert.rejects(
            confirmAccountChange(token, { id: change.id, code: wrong }),
            errorCode(i === 4 ? 'code_attempts_exhausted' : 'code_incorrect')
          );
        await assert.rejects(
          confirmAccountChange(token, codeInput(change.id)),
          errorCode('code_attempts_exhausted')
        );
        clock += 61_000;
        const resent = await resendAccountChange(token, change.id);
        await assert.rejects(
          confirmAccountChange(token, codeInput(change.id)),
          errorCode('invalid_code')
        );
        await db.$client.query(
          "UPDATE auth_email_challenges SET expires_at=now()-interval '1 minute' WHERE id=$1",
          [resent.id]
        );
        await assert.rejects(
          confirmAccountChange(token, codeInput(resent.id)),
          errorCode('code_expired')
        );
        assert.equal((await getCurrentUser(token))?.phone, input('').phone);
      }
    );

    await t.test(
      'failed delivery to a new email preserves the first confirmation step for retry',
      async (child) => {
        const token = await account('email-retry@example.test');
        const change = await requestAccountChange(token, {
          field: 'email',
          value: 'retry-target@example.test',
        });
        mailUnavailable = true;
        child.after(() => {
          mailUnavailable = false;
        });
        await assert.rejects(
          confirmAccountChange(token, codeInput(change.id)),
          errorCode('email_unavailable')
        );
        assert.equal((await getCurrentUser(token))?.email, change.email);
        const rows = await db.$client.query(
          'SELECT id FROM auth_email_challenges WHERE id=$1',
          [change.id]
        );
        assert.equal(rows.rowCount, 1);
        clock += 61_000;
        mailUnavailable = false;
        const next = await confirmAccountChange(token, codeInput(change.id));
        assert.equal(next.status, 'new_email');
      }
    );

    await t.test(
      'committed account changes report success requiring sign-in when Redis session renewal fails',
      async (child) => {
        const token = await account('account-redis@example.test');
        const change = await requestAccountChange(token, {
          field: 'phone',
          value: '+79994445566',
        });
        child.mock.method(fakeRedis, 'set', async () => {
          throw new Error('Redis offline');
        });
        assert.equal(
          (await confirmAccountChange(token, codeInput(change.id))).status,
          'reauthenticate'
        );
        assert.equal(
          (await userRepository.findByEmail(change.email))?.phone,
          '+79994445566'
        );
        assert.equal(await getCurrentUser(token), null);
      }
    );
  }
);
