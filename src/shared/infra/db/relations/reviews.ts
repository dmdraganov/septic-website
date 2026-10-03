import { defineRelationsPart } from 'drizzle-orm';
import { reviewsTable, usersTable } from '../schema';

export const reviewsRelations = defineRelationsPart(
  { reviews: reviewsTable, users: usersTable },
  (r) => ({
    reviews: {
      user: r.one.users({
        from: r.reviews.userId,
        to: r.users.id,
      }),
    },
  })
);
