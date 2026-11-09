import { defineRelations } from 'drizzle-orm';
import { consentDocumentsTable, rolesTable, usersTable } from '../schema';

export const usersRelations = defineRelations(
  {
    users: usersTable,
    roles: rolesTable,
    consentDocuments: consentDocumentsTable,
  },
  (r) => ({
    users: {
      role: r.one.roles({
        from: r.users.roleId,
        to: r.roles.id,
        optional: false,
      }),
      consentDocument: r.one.consentDocuments({
        from: r.users.consentDocumentId,
        to: r.consentDocuments.id,
      }),
    },
  })
);
