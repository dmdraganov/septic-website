import { createHash } from 'node:crypto';
import { assert, expect, test, vi } from 'vitest';
import type { SendMailOptions } from 'nodemailer';
import { prepareTestDatabase } from '@/shared/infra/testing/test-database';
import { workflowStep } from '@/shared/infra/testing/workflow-step';

const createRedisClient = vi.hoisted(() => vi.fn());
vi.mock('redis', () => ({ createClient: createRedisClient }));
const createTransport = vi.hoisted(() => vi.fn());
vi.mock('nodemailer', () => ({ default: { createTransport } }));

// A separate database URL is required so the regular suite needs no services.
const testDb = process.env.AUTH_TEST_DB_URL || process.env.TEST_DB_URL;

test(
  'email registration and password recovery with PostgreSQL',
  { skip: !testDb, timeout: 60_000 },
  async (t) => {
    assert.ok(testDb);
    vi.stubEnv(
      'AUTH_CODE_SECRET',
      'test-only-secret-with-at-least-32-characters'
    );

    vi.stubEnv('SMTP_HOST', 'smtp.example.test');
    vi.stubEnv('SMTP_PORT', '587');
    vi.stubEnv('SMTP_FROM_EMAIL', 'test@example.test');
    vi.stubEnv('SMTP_USER', '');
    vi.stubEnv('SMTP_PASSWORD', '');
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
    createRedisClient.mockReturnValue(fakeRedis);
    const messages = new Map<string, string>();
    let mailUnavailable = false;
    let checkPersistedCode: ((id: string) => Promise<void>) | undefined;
    const send = vi.fn(async ({ to, messageId, text }: SendMailOptions) => {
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
      else expect(String(text)).toMatch(/У вас уже есть аккаунт/);
      return { accepted: [to.address] };
    });
    createTransport.mockReturnValue({ sendMail: send });
    const db = await prepareTestDatabase(testDb);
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
      expect(result.status).toBe('registered');
      if (result.status !== 'registered') throw new Error('Missing session');
      counters.clear();
      return result.session.token;
    }

    async function step(name: string, run: () => Promise<void>) {
      counters.clear();
      try {
        await workflowStep(t, name, run);
      } finally {
        checkPersistedCode = undefined;
        mailUnavailable = false;
      }
    }

    await step(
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
        expect(await getCurrentUser(legacyToken)).toBe(null);
        assert.ok(await getCurrentUser(token));
      }
    );

    await step(
      'registration requires a valid phone and creates no user before email confirmation',
      async () => {
        await expect(
          register({ ...input('phone@example.test'), phone: 'abc' })
        ).rejects.toThrow();
        const challenge = await register(input(' Pending@EXAMPLE.test '));
        expect(challenge.email).toBe('pending@example.test');
        expect(await userRepository.findByEmail(challenge.email)).toBe(
          undefined
        );
        const stored = await db.$client.query(
          'SELECT payload, code_hash FROM auth_email_challenges WHERE id=$1',
          [challenge.id]
        );
        expect(stored.rows[0].payload.password).toBe(undefined);
        expect(stored.rows[0].payload.passwordHash).toMatch(/^\$argon2id\$/);
        expect(stored.rows[0].code_hash.length).toBe(64);
        expect(stored.rows[0].code_hash).not.toBe(messages.get(challenge.id));
        const result = await confirmRegistration(codeInput(challenge.id));
        expect(result.status).toBe('registered');
        const user = await userRepository.findByEmail(challenge.email);
        expect(user?.phone).toBe('+7 (999) 123-45-67');
        assert.ok(user?.emailVerifiedAt);
        await expect(
          confirmRegistration(codeInput(challenge.id))
        ).rejects.toSatisfy(errorCode('invalid_code'));
        clock += 61_000;
        const existing = await register(input('PENDING@example.test'));
        expect(Object.keys(existing)).toStrictEqual(Object.keys(challenge));
        expect(existing.email).toBe(challenge.email);
        expect(messages.has(existing.id)).toBe(false);
        await expect(
          confirmRegistration({ id: existing.id, code: '000000' })
        ).rejects.toSatisfy(errorCode('code_incorrect'));
        clock += 61_000;
        const resent = await resendRegistrationCode(existing.id);
        expect(resent.email).toBe(existing.email);
        expect(messages.has(resent.id)).toBe(false);
      }
    );

    await step(
      'delivery enforces cooldown and hourly limits without replacing a valid code',
      async () => {
        let challenge = await register(input('limited@example.test'));
        await expect(resendRegistrationCode(challenge.id)).rejects.toSatisfy(
          errorCode('rate_limited')
        );
        for (let attempt = 0; attempt < 4; attempt++) {
          clock += 61_000;
          challenge = await resendRegistrationCode(challenge.id);
        }
        clock += 61_000;
        await expect(resendRegistrationCode(challenge.id)).rejects.toSatisfy(
          errorCode('rate_limited')
        );
        expect(
          (await confirmRegistration(codeInput(challenge.id))).status
        ).toBe('registered');
      }
    );

    await step(
      'password sign-in limits attempts before running further password checks',
      async () => {
        for (let attempt = 0; attempt < 15; attempt++) {
          await expect(
            login({ email: 'absent@example.test', password: 'incorrect' })
          ).rejects.toSatisfy(errorCode('invalid_credentials'));
        }
        await expect(
          login({ email: 'absent@example.test', password: 'incorrect' })
        ).rejects.toSatisfy(errorCode('rate_limited'));
      }
    );

    await step('the sign-in throttle isolates trusted sources', async () => {
      const account = input('pending@example.test');
      const invalid = { email: account.email, password: 'incorrect' };
      for (let attempt = 0; attempt < 15; attempt++) {
        await expect(login(invalid, 'source-a')).rejects.toSatisfy(
          errorCode('invalid_credentials')
        );
      }
      await expect(login(invalid, 'source-a')).rejects.toSatisfy(
        errorCode('rate_limited')
      );
      const signedIn = await login(
        { email: account.email, password: account.password },
        'source-b'
      );
      expect(signedIn.user.email).toBe(account.email);
    });

    await step(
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
        expect(
          guesses
            .map((guess) => {
              assert.ok(guess.status === 'rejected');
              assert.ok(guess.reason instanceof AuthError);
              return guess.reason.code;
            })
            .sort()
        ).toStrictEqual([
          'code_attempts_exhausted',
          ...Array(4).fill('code_incorrect'),
        ]);
        const stored = await db.$client.query(
          'SELECT attempts FROM auth_email_challenges WHERE id=$1',
          [challenge.id]
        );
        expect(stored.rows[0].attempts).toBe(5);
        await expect(
          confirmRegistration(codeInput(challenge.id))
        ).rejects.toSatisfy(errorCode('code_attempts_exhausted'));
        clock += 61_000;
        const fresh = await resendRegistrationCode(challenge.id);
        await expect(
          confirmRegistration(codeInput(challenge.id))
        ).rejects.toSatisfy(errorCode('invalid_code'));
        expect((await confirmRegistration(codeInput(fresh.id))).status).toBe(
          'registered'
        );
      }
    );

    await step(
      'concurrent confirmation creates exactly one account',
      async () => {
        const challenge = await register(input('concurrent@example.test'));
        const results = await Promise.allSettled([
          confirmRegistration(codeInput(challenge.id)),
          confirmRegistration(codeInput(challenge.id)),
        ]);
        expect(
          results.filter((result) => result.status === 'fulfilled').length
        ).toBe(1);
        expect(
          (
            await db.$client.query('SELECT id FROM users WHERE email=$1', [
              challenge.email,
            ])
          ).rowCount
        ).toBe(1);
      }
    );

    await step(
      'expired codes and changed consent cannot create an account',
      async () => {
        const challenge = await register(input('expired@example.test'));
        await db.$client.query(
          "UPDATE auth_email_challenges SET expires_at=now()-interval '1 minute' WHERE id=$1",
          [challenge.id]
        );
        await expect(
          confirmRegistration(codeInput(challenge.id))
        ).rejects.toSatisfy(errorCode('code_expired'));
        const stale = await register(input('consent@example.test'));
        const published = await db.$client.query(
          "INSERT INTO consent_documents(text,published_at) VALUES ('Consent v2',now()+interval '1 second') RETURNING id"
        );
        consentVersionId = published.rows[0].id;
        await expect(
          confirmRegistration(codeInput(stale.id))
        ).rejects.toSatisfy(errorCode('consent_changed'));
        expect(await userRepository.findByEmail(stale.email)).toBe(undefined);
      }
    );

    await step('a code is committed before the SMTP send starts', async () => {
      let checked = false;
      checkPersistedCode = async (id) => {
        const { rows } = await db.$client.query(
          'SELECT code_hash FROM auth_email_challenges WHERE id = $1 AND replaced_by IS NULL',
          [id]
        );
        expect(rows[0]?.code_hash ?? '').toMatch(/^[a-f0-9]{64}$/);
        checked = true;
      };
      await register(input('persisted-before-email@example.test'));
      expect(checked).toBe(true);
    });

    await step(
      'delivery failure leaves no account and can be retried',
      async () => {
        mailUnavailable = true;
        await expect(
          register(input('delivery@example.test'))
        ).rejects.toSatisfy(errorCode('email_unavailable'));
        expect(await userRepository.findByEmail('delivery@example.test')).toBe(
          undefined
        );
      }
    );
    await step(
      'failed resend keeps the previously delivered registration code usable',
      async () => {
        const challenge = await register(input('resend-failure@example.test'));
        clock += 61_000;
        mailUnavailable = true;
        await expect(resendRegistrationCode(challenge.id)).rejects.toSatisfy(
          errorCode('email_unavailable')
        );
        expect(
          (await confirmRegistration(codeInput(challenge.id))).status
        ).toBe('registered');
      }
    );

    await step(
      'a registration can be completed after delivery recovers',
      async () => {
        const challenge = await register(input('delivery@example.test'));
        expect(
          (await confirmRegistration(codeInput(challenge.id))).status
        ).toBe('registered');
      }
    );

    await step(
      'unknown recovery email has the same code errors without sending mail',
      async () => {
        const count = send.mock.calls.length;
        const result = await requestPasswordReset({
          email: 'missing@example.test',
        });
        expect(result.email).toBe('missing@example.test');
        expect(typeof result.id).toBe('string');
        expect(send).toHaveBeenCalledTimes(count);
        assert.ok(counters.size > 0);
        expect(counters.has('auth:email-limit:global-hour')).toBe(false);
        for (let i = 1; i <= 5; i++) {
          await expect(
            resetPassword({
              id: result.id,
              code: '000000',
              password: 'replacement-password',
            })
          ).rejects.toSatisfy(
            errorCode(i === 5 ? 'code_attempts_exhausted' : 'code_incorrect')
          );
        }
        await db.$client.query(
          "UPDATE auth_email_challenges SET expires_at=now()-interval '1 minute' WHERE id=$1",
          [result.id]
        );
        await expect(
          resetPassword({
            id: result.id,
            code: '000000',
            password: 'replacement-password',
          })
        ).rejects.toSatisfy(errorCode('code_expired'));
      }
    );

    await step(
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
        await expect(
          confirmRegistration(codeInput(challenge.id))
        ).rejects.toSatisfy(errorCode('invalid_code'));
        const reset = {
          ...codeInput(challenge.id),
          password: 'replacement-password',
        };
        const results = await Promise.allSettled([
          resetPassword(reset),
          resetPassword(reset),
        ]);
        expect(
          results.filter((result) => result.status === 'fulfilled').length
        ).toBe(1);
        expect(await getCurrentUser(old.session.token)).toBe(null);
        await expect(
          login({ email: challenge.email, password: 'initial-password' })
        ).rejects.toSatisfy(errorCode('invalid_credentials'));
        const current = await login({
          email: challenge.email,
          password: reset.password,
        });
        assert.ok(await getCurrentUser(current.session.token));
        await expect(resetPassword(reset)).rejects.toSatisfy(
          errorCode('invalid_code')
        );
      }
    );

    await step(
      'changing the account email invalidates recovery codes issued to the old address',
      async () => {
        const email = 'recovery-email-change@example.test';
        await account(email);
        const challenge = await requestPasswordReset({ email });
        const user = await userRepository.findByEmail(challenge.email);
        await userRepository.update(user!.id, {
          email: 'new-address@example.test',
        });
        await expect(
          resetPassword({
            ...codeInput(challenge.id),
            password: 'stale-reset-password',
          })
        ).rejects.toSatisfy(errorCode('invalid_code'));
      }
    );

    await step(
      'a session store failure after confirmation still reports the created account',
      async () => {
        const challenge = await register(input('no-session@example.test'));
        using cacheWrite = vi
          .spyOn(fakeRedis, 'set')
          .mockImplementation(async () => {
            throw new Error('Redis offline');
          });
        expect(
          (await confirmRegistration(codeInput(challenge.id))).status
        ).toBe('registered_without_session');
        expect(cacheWrite).toHaveBeenCalled();
        assert.ok(await userRepository.findByEmail(challenge.email));
      }
    );

    await step(
      'profile updates only personal names and rejects unauthenticated or privileged input',
      async () => {
        const token = await account('profile@example.test');
        const data = { name: ' Анна ', surname: ' Иванова ', patronymic: '' };
        await expect(updateProfile(undefined, data)).rejects.toSatisfy(
          errorCode('unauthenticated')
        );
        await expect(
          updateProfile(token, { ...data, roleId: 2 })
        ).rejects.toThrow();
        await expect(
          updateProfile(token, { ...data, email: 'bypass@example.test' })
        ).rejects.toThrow();
        await expect(
          updateProfile(token, { ...data, name: 'x'.repeat(26) })
        ).rejects.toThrow();
        await updateProfile(token, data);
        const user = await getCurrentUser(token);
        expect(user?.name).toBe('Анна');
        expect(user?.surname).toBe('Иванова');
        expect(user?.patronymic).toBe(null);
        expect(user?.email).toBe('profile@example.test');
      }
    );

    await step(
      'phone changes wait for email confirmation, renew the current session and revoke previous sessions',
      async () => {
        const token = await account('phone-change@example.test');
        const change = await requestAccountChange(token, {
          field: 'phone',
          value: '+7 (999) 222-33-44',
        });
        expect(change.email).toBe('phone-change@example.test');
        expect((await getCurrentUser(token))?.phone).toBe(input('').phone);
        const result = await confirmAccountChange(token, codeInput(change.id));
        expect(result.status).toBe('updated');
        if (result.status !== 'updated') throw new Error('Missing session');
        expect(await getCurrentUser(token)).toBe(null);
        expect((await getCurrentUser(result.session.token))?.phone).toBe(
          '+7 (999) 222-33-44'
        );
        await expect(
          confirmAccountChange(result.session.token, codeInput(change.id))
        ).rejects.toSatisfy(errorCode('invalid_code'));
        counters.clear();
        const restore = await requestAccountChange(result.session.token, {
          field: 'phone',
          value: input('').phone,
        });
        const restored = await confirmAccountChange(
          result.session.token,
          codeInput(restore.id)
        );
        expect(restored.status).toBe('updated');
        if (restored.status !== 'updated') throw new Error('Missing session');
        expect((await getCurrentUser(restored.session.token))?.phone).toBe(
          input('').phone
        );
        expect(await getCurrentUser(result.session.token)).toBe(null);
        expect(await getCurrentUser(token)).toBe(null);
      }
    );

    await step(
      'account challenges are bound to their owner and cannot confirm password recovery',
      async () => {
        const token = await account('owner@example.test');
        const other = await account('other-owner@example.test');
        const change = await requestAccountChange(token, {
          field: 'phone',
          value: '+79993334455',
        });
        await expect(
          confirmAccountChange(other, codeInput(change.id))
        ).rejects.toSatisfy(errorCode('invalid_code'));
        await expect(resendAccountChange(other, change.id)).rejects.toSatisfy(
          errorCode('invalid_code')
        );
        await expect(
          resetPassword({
            ...codeInput(change.id),
            password: 'unauthorized-password',
          })
        ).rejects.toSatisfy(errorCode('invalid_code'));
        expect(
          (await confirmAccountChange(token, codeInput(change.id))).status
        ).toBe('updated');
      }
    );

    await step(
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
        expect(stored.rows[0].payload.change.value).toBe(undefined);
        expect(stored.rows[0].payload.change.passwordHash).toMatch(
          /^\$argon2id\$/
        );
        await login({ email: change.email, password: 'initial-password' });
        const result = await confirmAccountChange(token, codeInput(change.id));
        expect(result.status).toBe('updated');
        await expect(
          login({ email: change.email, password: 'initial-password' })
        ).rejects.toSatisfy(errorCode('invalid_credentials'));
        await login({
          email: change.email,
          password: 'new-confirmed-password',
        });
        await expect(
          resetPassword({ ...codeInput(reset.id), password: 'stale-password' })
        ).rejects.toSatisfy(errorCode('invalid_code'));
      }
    );

    await step(
      'email changes require the old and new addresses, keep the account unchanged between steps and remain single-use',
      async () => {
        const token = await account('old-email@example.test');
        const change = await requestAccountChange(token, {
          field: 'email',
          value: ' NEW-EMAIL@EXAMPLE.test ',
        });
        expect(change.email).toBe('old-email@example.test');
        const next = await confirmAccountChange(token, codeInput(change.id));
        expect(next.status).toBe('new_email');
        if (next.status !== 'new_email')
          throw new Error('Missing new email challenge');
        expect(next.email).toBe('new-email@example.test');
        expect((await getCurrentUser(token))?.email).toBe(
          'old-email@example.test'
        );
        await expect(
          confirmAccountChange(token, codeInput(change.id))
        ).rejects.toSatisfy(errorCode('invalid_code'));
        clock += 61_000;
        const resent = await resendAccountChange(token, next.id);
        expect(resent.email).toBe(next.email);
        await expect(
          confirmAccountChange(token, codeInput(next.id))
        ).rejects.toSatisfy(errorCode('invalid_code'));
        const result = await confirmAccountChange(token, codeInput(resent.id));
        expect(result.status).toBe('updated');
        if (result.status !== 'updated') throw new Error('Missing session');
        expect(await getCurrentUser(token)).toBe(null);
        const current = await getCurrentUser(result.session.token);
        expect(current?.email).toBe('new-email@example.test');
        assert.ok(current?.emailVerifiedAt);
        await login({ email: next.email, password: 'initial-password' });
      }
    );

    await step(
      'concurrent changes cannot overwrite an already confirmed change or claim an occupied email',
      async () => {
        const token = await account('concurrent-change@example.test');
        await expect(
          requestAccountChange(token, {
            field: 'email',
            value: 'profile@example.test',
          })
        ).rejects.toSatisfy(errorCode('email_taken'));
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
        await expect(
          confirmAccountChange(token, codeInput(next.id))
        ).rejects.toSatisfy(errorCode('email_taken'));
        expect((await getCurrentUser(token))?.email).toBe(change.email);
        clock += 61_000;
        const phone = await requestAccountChange(token, {
          field: 'phone',
          value: '+79992221100',
        });
        const results = await Promise.allSettled([
          confirmAccountChange(token, codeInput(phone.id)),
          confirmAccountChange(token, codeInput(phone.id)),
        ]);
        expect(results.filter((r) => r.status === 'fulfilled').length).toBe(1);
      }
    );

    await step(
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
          await expect(
            confirmAccountChange(token, { id: change.id, code: wrong })
          ).rejects.toSatisfy(
            errorCode(i === 4 ? 'code_attempts_exhausted' : 'code_incorrect')
          );
        await expect(
          confirmAccountChange(token, codeInput(change.id))
        ).rejects.toSatisfy(errorCode('code_attempts_exhausted'));
        clock += 61_000;
        const resent = await resendAccountChange(token, change.id);
        await expect(
          confirmAccountChange(token, codeInput(change.id))
        ).rejects.toSatisfy(errorCode('invalid_code'));
        await db.$client.query(
          "UPDATE auth_email_challenges SET expires_at=now()-interval '1 minute' WHERE id=$1",
          [resent.id]
        );
        await expect(
          confirmAccountChange(token, codeInput(resent.id))
        ).rejects.toSatisfy(errorCode('code_expired'));
        expect((await getCurrentUser(token))?.phone).toBe(input('').phone);
      }
    );

    await step(
      'failed delivery to a new email preserves the first confirmation step for retry',
      async () => {
        const token = await account('email-retry@example.test');
        const change = await requestAccountChange(token, {
          field: 'email',
          value: 'retry-target@example.test',
        });
        mailUnavailable = true;
        await expect(
          confirmAccountChange(token, codeInput(change.id))
        ).rejects.toSatisfy(errorCode('email_unavailable'));
        expect((await getCurrentUser(token))?.email).toBe(change.email);
        const rows = await db.$client.query(
          'SELECT id FROM auth_email_challenges WHERE id=$1',
          [change.id]
        );
        expect(rows.rowCount).toBe(1);
        clock += 61_000;
        mailUnavailable = false;
        const next = await confirmAccountChange(token, codeInput(change.id));
        expect(next.status).toBe('new_email');
      }
    );

    await step(
      'committed account changes report success requiring sign-in when Redis session renewal fails',
      async () => {
        const token = await account('account-redis@example.test');
        const change = await requestAccountChange(token, {
          field: 'phone',
          value: '+79994445566',
        });
        using cacheWrite = vi
          .spyOn(fakeRedis, 'set')
          .mockImplementation(async () => {
            throw new Error('Redis offline');
          });
        expect(
          (await confirmAccountChange(token, codeInput(change.id))).status
        ).toBe('reauthenticate');
        expect(cacheWrite).toHaveBeenCalled();
        expect((await userRepository.findByEmail(change.email))?.phone).toBe(
          '+79994445566'
        );
        expect(await getCurrentUser(token)).toBe(null);
      }
    );
  }
);
