import { snakeCase } from "drizzle-orm/pg-core";
import { ids, nonNullableInt, timestamps } from "./columns";

export const reviewsTable = snakeCase.table('reviews',
  (t) => ({
    id: ids.uuid,
    text: t.varchar({ length: 400 }),
    createdAt: timestamps.createdAt,
    // userId: nonNullableInt.references(() => usersTable.id)
  }),
)