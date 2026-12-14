import { getUserById } from '@/modules/users/application/get-user-by-id';
import { getUserCredentialsByEmail } from '@/modules/users/application/get-user-credentials-by-email';
import { AuthError } from '../domain/auth-error';
import { loginSchema } from '../domain/credentials';
import { verifyPassword } from '../infra/password';
import { limitLoginAttempts } from '../infra/rate-limit';
import { createSession } from './session';

export async function login(input: unknown, source?: string) {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) throw new AuthError('invalid_credentials');

  const { email, password } = parsed.data;
  await limitLoginAttempts(email, source);
  const credentials = await getUserCredentialsByEmail(email);
  const passwordMatches = await verifyPassword(
    password,
    credentials?.passwordHash
  );
  if (!credentials || !passwordMatches || !credentials.emailVerifiedAt) {
    throw new AuthError('invalid_credentials');
  }

  const user = await getUserById(credentials.id);
  if (!user || user.authVersion !== credentials.authVersion)
    throw new AuthError('invalid_credentials');

  const session = await createSession(user.id, credentials.authVersion);
  return { user, session };
}
