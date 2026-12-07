CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;--> statement-breakpoint
DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'service_visits'::regclass
      AND conname = 'service_visits_crew_no_overlap'
  ) THEN
    ALTER TABLE "service_visits" ADD CONSTRAINT "service_visits_crew_no_overlap"
      EXCLUDE USING gist (
        "crew_id" WITH =,
        tstzrange("starts_at", "ends_at", '[)') WITH &&
      )
      WHERE (
        "status" IN ('scheduled', 'confirmed')
        AND "crew_id" IS NOT NULL
        AND "ends_at" IS NOT NULL
      );
  END IF;
END;
$migration$;
