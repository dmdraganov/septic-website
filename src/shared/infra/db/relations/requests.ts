import { defineRelationsPart } from 'drizzle-orm';
import {
  consentDocumentsTable,
  requestsTable,
  requestTopicsTable,
} from '../schema';

export const requestsRelations = defineRelationsPart(
  {
    requests: requestsTable,
    requestTopics: requestTopicsTable,
    consentDocuments: consentDocumentsTable,
  },
  (r) => ({
    requests: {
      topic: r.one.requestTopics({
        from: r.requests.topicId,
        to: r.requestTopics.id,
      }),
      consentDocument: r.one.consentDocuments({
        from: r.requests.consentDocumentId,
        to: r.consentDocuments.id,
        optional: false,
      }),
    },
    requestTopics: {},
  })
);
