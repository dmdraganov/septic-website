import { defineRelationsPart } from 'drizzle-orm';
import { requestsTable, requestTopicsTable } from '../schema';

export const requestsRelations = defineRelationsPart(
  { requests: requestsTable, requestTopics: requestTopicsTable },
  (r) => ({
    requests: {
      topic: r.one.requestTopics({
        from: r.requests.topicId,
        to: r.requestTopics.id,
      }),
    },
    requestTopics: {},
  })
);
