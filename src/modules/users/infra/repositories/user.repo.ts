import { db, type DbClient } from '@/shared/infra/db/db';
import { usersEmailLowerIndexName, usersTable } from '@/shared/infra/db/schema';
import { and, DrizzleQueryError, eq, sql } from 'drizzle-orm';
import { DatabaseError } from 'pg';
import {
  type CreateUserDto,
  type FindUserOptions,
  type UpdateUserDto,
  createUserSchema,
  updateUserSchema,
  userColumns,
} from '../models/user';

const userSelection = {
  columns: userColumns,
  with: { role: true },
} as const;

function emailEquals(email: string) {
  return {
    RAW: (table: typeof usersTable) =>
      sql`lower(${table.email}) = lower(${email.trim()})`,
  };
}

function matchAuthVersion(id: number, authVersion: number) {
  return and(eq(usersTable.id, id), eq(usersTable.authVersion, authVersion));
}

export function isUserEmailConflict(error: unknown) {
  const cause = error instanceof DrizzleQueryError ? error.cause : error;
  return (
    cause instanceof DatabaseError &&
    cause.code === '23505' &&
    cause.constraint === usersEmailLowerIndexName
  );
}

export class UserRepository {
  constructor(private readonly db: DbClient) {}

  async create(input: CreateUserDto) {
    return this.db
      .insert(usersTable)
      .values(createUserSchema.parse(input))
      .returning({ id: usersTable.id });
  }

  async findAll({
    filters,
    pagination,
    sort = { field: 'createdAt', direction: 'desc' },
  }: FindUserOptions = {}) {
    const search = filters?.search?.trim().replace(/[\\%_]/g, '\\$&');
    const match = { ilike: `%${search}%` };

    return this.db.query.users.findMany({
      ...userSelection,
      where: {
        ...(filters?.roleId !== undefined && { roleId: filters.roleId }),
        ...(search && {
          OR: [
            { name: match },
            { surname: match },
            { patronymic: match },
            { email: match },
          ],
        }),
      },
      orderBy: { [sort.field]: sort.direction, id: sort.direction },
      ...pagination,
    });
  }

  async findById(id: number) {
    return this.db.query.users.findFirst({
      ...userSelection,
      where: { id },
    });
  }

  async findByEmail(email: string) {
    return this.db.query.users.findFirst({
      ...userSelection,
      where: emailEquals(email),
    });
  }

  async findCredentialsByEmail(email: string) {
    return this.db.query.users.findFirst({
      columns: {
        id: true,
        passwordHash: true,
        authVersion: true,
        emailVerifiedAt: true,
      },
      with: { role: true },
      where: emailEquals(email),
    });
  }

  async update(id: number, input: UpdateUserDto) {
    const parsed = updateUserSchema.parse(input);
    return this.db
      .update(usersTable)
      .set({
        ...parsed,
        ...((parsed.passwordHash || parsed.email) && {
          authVersion: sql`${usersTable.authVersion} + 1`,
        }),
        ...(parsed.email && { emailVerifiedAt: null }),
      })
      .where(eq(usersTable.id, id))
      .returning({ id: usersTable.id });
  }

  async resetPassword(id: number, authVersion: number, passwordHash: string) {
    return this.db
      .update(usersTable)
      .set({
        passwordHash,
        authVersion: sql`${usersTable.authVersion} + 1`,
        emailVerifiedAt: new Date(),
      })
      .where(matchAuthVersion(id, authVersion))
      .returning({ id: usersTable.id });
  }

  async updateProfile(
    id: number,
    authVersion: number,
    input: { name: string; surname: string | null; patronymic: string | null }
  ) {
    return this.db
      .update(usersTable)
      .set(input)
      .where(matchAuthVersion(id, authVersion))
      .returning({ id: usersTable.id });
  }

  async replaceAvatar(id: number, authVersion: number, avatarPath: string) {
    return this.db.transaction(async (tx) => {
      const account = matchAuthVersion(id, authVersion);
      const [previous] = await tx
        .select({ avatarPath: usersTable.avatarPath })
        .from(usersTable)
        .where(account)
        .for('update');
      if (!previous) return null;

      await tx.update(usersTable).set({ avatarPath }).where(account);
      return previous;
    });
  }

  async updateConfirmedAccount(
    id: number,
    authVersion: number,
    change: { email?: string; phone?: string; passwordHash?: string }
  ) {
    return this.db
      .update(usersTable)
      .set({
        ...change,
        authVersion: sql`${usersTable.authVersion} + 1`,
        ...(change.email && { emailVerifiedAt: new Date() }),
      })
      .where(matchAuthVersion(id, authVersion))
      .returning({ authVersion: usersTable.authVersion });
  }

  async delete(id: number) {
    return this.db
      .delete(usersTable)
      .where(eq(usersTable.id, id))
      .returning({ id: usersTable.id });
  }
}

export const userRepository = new UserRepository(db);
