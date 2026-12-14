import { defineRelationsPart } from 'drizzle-orm';
import {
  consentDocumentsTable,
  privacyDocumentsTable,
  reviewPublicationDocumentsTable,
  usersTable,
} from '../schema';

export const documentsRelations = defineRelationsPart(
  {
    consentDocuments: consentDocumentsTable,
    privacyDocuments: privacyDocumentsTable,
    reviewPublicationDocuments: reviewPublicationDocumentsTable,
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
    reviewPublicationDocuments: {
      publisher: r.one.users({
        from: r.reviewPublicationDocuments.publisherId,
        to: r.users.id,
      }),
    },
  })
);
