import { defineRelationsPart } from 'drizzle-orm';
import {
  consentDocumentsTable,
  privacyDocumentsTable,
  usersTable,
} from '../schema';

export const documentsRelations = defineRelationsPart(
  {
    consentDocuments: consentDocumentsTable,
    privacyDocuments: privacyDocumentsTable,
    users: usersTable,
  },
  (r) => ({
    consentDocuments: {
      publisher: r.one.users({
        from: r.consentDocuments.publisherId,
        to: r.users.id,
      }),
    },
    privacyDocuments: {
      publisher: r.one.users({
        from: r.privacyDocuments.publisherId,
        to: r.users.id,
      }),
    },
  })
);
