ALTER TABLE "product_images" ADD COLUMN "sort_order" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
WITH ranked_images AS (
	SELECT "id", row_number() OVER (PARTITION BY "product_id" ORDER BY "id") - 1 AS position
	FROM "product_images"
)
UPDATE "product_images" AS image
SET "sort_order" = ranked_images.position
FROM ranked_images
WHERE image."id" = ranked_images."id";
