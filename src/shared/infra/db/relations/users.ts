import { defineRelations } from 'drizzle-orm';
import { rolesTable, usersTable } from '../schema';

export const usersRelations = defineRelations(
  { users: usersTable, roles: rolesTable },
  (r) => ({
    users: {
      role: r.one.roles({
        from: r.users.roleId,
        to: r.roles.id,
      }),
    },
  })
);
