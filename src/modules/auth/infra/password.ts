import * as argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { AuthError } from '../domain/auth-error';

const saltLength = 16;
const keyLength = 32;
const argon2Options = {
  type: argon2.argon2id,
  version: 0x13,
  memoryCost: 2 ** 16,
  timeCost: 3,
  parallelism: 4,
  hashLength: keyLength,
} satisfies argon2.HashOptions;
const argon2Prefix =
  `$argon2id$v=${argon2Options.version}` +
  `$m=${argon2Options.memoryCost},t=${argon2Options.timeCost},p=${argon2Options.parallelism}$`;
const argon2Payload = /^[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/;
const dummyHash = `${argon2Prefix}${'A'.repeat(22)}$${'A'.repeat(43)}`;
const maxConcurrentPasswordOperations = 4;
let activePasswordOperations = 0;

async function withPasswordCapacity<T>(operation: () => Promise<T>) {
  if (activePasswordOperations >= maxConcurrentPasswordOperations)
    throw new AuthError('rate_limited');
  activePasswordOperations++;
  try {
    return await operation();
  } finally {
    activePasswordOperations--;
  }
}

export function hashPassword(password: string) {
  return withPasswordCapacity(() =>
    argon2.hash(password, {
      ...argon2Options,
      salt: randomBytes(saltLength),
    })
  );
}

export async function verifyPassword(password: string, hash = '') {
  const validHash =
    hash.startsWith(argon2Prefix) &&
    argon2Payload.test(hash.slice(argon2Prefix.length));
  const matches = await withPasswordCapacity(() =>
    argon2.verify(validHash ? hash : dummyHash, password)
  );
  return validHash && matches;
}
