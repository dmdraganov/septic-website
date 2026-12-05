import { readFileSync } from 'node:fs';
import { sql } from 'drizzle-orm';
import { registrationSchema } from '@/modules/auth/domain/credentials';
import { hashPassword } from '@/modules/auth/infra/password';
import { loadProjectEnv } from '@/shared/config/env-config';

async function main() {
  const [email, phone, name] = process.argv.slice(2);
  if (process.argv.length !== 5) {
    throw new Error(
      'Укажите почту, телефон и имя. Передайте пароль отдельной строкой через stdin.'
    );
  }
  const password = readFileSync(0, 'utf8').replace(/\r?\n$/, '');
  const input = registrationSchema
    .omit({ consent: true, consentVersionId: true })
    .safeParse({ email, phone, name, password });
  if (!input.success) {
    throw new Error(
      'Проверьте почту, телефон, имя и длину пароля от 8 до 128 символов.'
    );
  }

  loadProjectEnv(true);
  const { db } = await import('@/shared/infra/db/db');
  try {
    const [{ RoleRepository }, { UserRepository }] = await Promise.all([
      import('@/modules/users/infra/repositories/role.repo'),
      import('@/modules/users/infra/repositories/user.repo'),
    ]);
    const { password, ...user } = input.data;
    const passwordHash = await hashPassword(password);
    await db.transaction(async (tx) => {
      await tx.execute(sql`lock table users in share row exclusive mode`);
      const role = await new RoleRepository(tx).findByName('admin');
      if (!role) throw new Error('Сначала загрузите начальные роли.');
      const existing = await tx.query.users.findFirst({
        columns: { id: true },
        where: { roleId: role.id },
      });
      if (existing) throw new Error('Администратор уже создан.');

      const users = new UserRepository(tx);
      if (await users.findByEmail(user.email))
        throw new Error('Аккаунт с этой почтой уже существует.');
      await users.create({
        ...user,
        surname: null,
        patronymic: null,
        passwordHash,
        roleId: role.id,
        emailVerifiedAt: new Date(),
      });
    });
    console.log('Первый администратор создан.');
  } finally {
    await db.$client.end();
  }
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error && !error.cause
      ? error.message
      : 'Не удалось создать администратора.'
  );
  process.exitCode = 1;
});
