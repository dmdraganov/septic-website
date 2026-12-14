import { defineRelationsPart } from 'drizzle-orm';
import { reviewInvitesTable, reviewsTable } from '../schema';

export const reviewsRelations = defineRelationsPart(
  { reviews: reviewsTable, invites: reviewInvitesTable },
  (r) => ({
    reviews: {
      invite: r.one.invites({
        from: r.reviews.inviteId,
        to: r.invites.id,
      }),
    },
  })
);
