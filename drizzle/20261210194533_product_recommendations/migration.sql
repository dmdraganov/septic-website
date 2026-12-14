ALTER TABLE "products" ADD COLUMN "recommended" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
UPDATE "products"
SET "recommended" = true
WHERE "id" IN (
  SELECT "id"
  FROM "products"
  WHERE "published_at" IS NOT NULL AND "deleted_at" IS NULL
  ORDER BY "performance_m_3_per_day" ASC, "id" ASC
  LIMIT 3
);
