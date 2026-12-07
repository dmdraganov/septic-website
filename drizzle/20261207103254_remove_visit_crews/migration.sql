-- Install the calendar constraint before dropping any data.
ALTER TABLE "service_visits" ADD CONSTRAINT "service_visits_calendar_no_overlap"
  EXCLUDE USING gist (tstzrange("starts_at", "ends_at", '[)') WITH &&)
  WHERE ("status" IN ('scheduled', 'confirmed') AND "ends_at" IS NOT NULL);--> statement-breakpoint

ALTER TABLE "service_visits" DROP COLUMN "crew_id";--> statement-breakpoint
DROP TABLE "service_crews";--> statement-breakpoint

DELETE FROM "service_audit" WHERE "operation" = 'crew';--> statement-breakpoint
UPDATE "service_audit"
SET "change" = "change" #- '{from,crewId}' #- '{to,crewId}'
WHERE "operation" IN ('scheduleVisit', 'editVisitDetails', 'visitStatus')
  AND (
    "change" #> '{from,crewId}' IS NOT NULL
    OR "change" #> '{to,crewId}' IS NOT NULL
  );--> statement-breakpoint

UPDATE "request_office_events"
SET "details" = "details" #- '{from,crewId}' #- '{to,crewId}',
    "text" = CASE "text"
      WHEN 'Назначен выезд бригады.' THEN 'Выезд назначен.'
      ELSE "text"
    END
WHERE "kind" = 'visit'
  AND (
    "details" #> '{from,crewId}' IS NOT NULL
    OR "details" #> '{to,crewId}' IS NOT NULL
    OR "text" = 'Назначен выезд бригады.'
  );
