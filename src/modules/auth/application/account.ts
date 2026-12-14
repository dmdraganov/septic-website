import { AuthError } from '../domain/auth-error';
import {
  accountChangeSchema,
  profileSchema,
  type AccountChangeDraft,
} from '../domain/account';
import { emailCodeSchema } from '../domain/credentials';
import {
  isUserEmailConflict,
  UserRepository,
  userRepository,
} from '@/modules/users/infra/repositories/user.repo';
import { hashPassword } from '../infra/password';
import { limitEmailDelivery } from '../infra/rate-limit';
import { emailChallengeRepository } from '../infra/repositories/email-challenge.repo';
import { requireUser } from './require-user';
import { issueEmailChallenge, prepareEmailChallenge } from './send-email-code';
import { createSession } from './session';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';

type AccountUser = Awaited<ReturnType<typeof requireUser>>;

function assertOwner(draft: AccountChangeDraft, user: AccountUser) {
  if (
    draft.userId !== user.id ||
    draft.authVersion !== user.authVersion ||
    draft.currentEmail !== user.email
  ) {
    throw new AuthError('invalid_code');
  }
}

async function assertEmailAvailable(email: string) {
  if (await userRepository.findByEmail(email))
    throw new AuthError('email_taken');
}

export async function updateProfile(token: string | undefined, input: unknown) {
  const user = await requireUser(token);
  const data = profileSchema.parse(input);
  const [updated] = await userRepository.updateProfile(
    user.id,
    user.authVersion,
    {
      ...data,
      surname: data.surname || null,
      patronymic: data.patronymic || null,
    }
  );
  if (!updated) throw new AuthError('unauthenticated');
}

export async function requestAccountChange(
  token: string | undefined,
  input: unknown
) {
  const user = await requireUser(token);
  const change = accountChangeSchema.parse(input);
  if (change.field === 'email') {
    if (change.value === user.email.toLowerCase())
      throw new AuthError('unchanged');
    await assertEmailAvailable(change.value);
  }
  if (change.field === 'phone' && change.value === user.phone)
    throw new AuthError('unchanged');
  await limitEmailDelivery(user.email);
  return issueEmailChallenge(user.email, {
    kind: 'account_change',
    userId: user.id,
    authVersion: user.authVersion,
    currentEmail: user.email,
    stage: 'current_email',
    change:
      change.field === 'password'
        ? { field: 'password', passwordHash: await hashPassword(change.value) }
        : change,
  });
}

export async function resendAccountChange(
  token: string | undefined,
  input: unknown
) {
  const user = await requireUser(token);
  const id = emailCodeSchema.shape.id.parse(input);
  const draft = await emailChallengeRepository.findAccountChange(id);
  assertOwner(draft, user);
  const email =
    draft.stage === 'new_email' && draft.change.field === 'email'
      ? draft.change.value
      : user.email;
  await limitEmailDelivery(email);
  return issueEmailChallenge(email, draft);
}

export async function confirmAccountChange(
  token: string | undefined,
  input: unknown
) {
  const user = await requireUser(token);
  const { id, code } = emailCodeSchema.parse(input);
  try {
    const result = await emailChallengeRepository.withVerifiedCode(
      id,
      'account_change',
      code,
      async (tx, payload) => {
        if (payload.kind !== 'account_change')
          throw new AuthError('invalid_code');
        assertOwner(payload, user);
        const { change } = payload;
        if (change.field === 'email' && payload.stage === 'current_email') {
          await assertEmailAvailable(change.value);
          await limitEmailDelivery(change.value);
          const challenge = await prepareEmailChallenge(
            change.value,
            {
              ...payload,
              stage: 'new_email',
            },
            { transaction: tx, verifiedId: id }
          );
          return { status: 'new_email', challenge } as const;
        }
        const [updated] = await new UserRepository(tx).updateConfirmedAccount(
          user.id,
          payload.authVersion,
          change.field === 'password'
            ? { passwordHash: change.passwordHash }
            : { [change.field]: change.value }
        );
        if (!updated) throw new AuthError('invalid_code');
        return { status: 'updated', authVersion: updated.authVersion } as const;
      }
    );
    if (result.status === 'new_email') {
      return {
        status: result.status,
        ...(await result.challenge.deliver()),
      } as const;
    }
    // The data is already committed. A Redis outage must not report it as unsaved.
    try {
      return {
        status: 'updated',
        session: await createSession(user.id, result.authVersion),
      } as const;
    } catch (error) {
      if (
        error instanceof AuthError &&
        error.code === 'session_store_unavailable'
      ) {
        logUnexpectedError('account.renew_session', error);
        return { status: 'reauthenticate' } as const;
      }
      throw error;
    }
  } catch (error) {
    if (isUserEmailConflict(error)) throw new AuthError('email_taken');
    throw error;
  }
}
