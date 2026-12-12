ALTER TABLE "requests" DROP CONSTRAINT "requests_equipment_id_equipment_id_fkey";--> statement-breakpoint
ALTER TABLE "service_records" DROP CONSTRAINT "service_records_equipment_id_equipment_id_fkey";--> statement-breakpoint
ALTER TABLE "reminders" DROP CONSTRAINT "reminders_equipment_id_equipment_id_fkey";--> statement-breakpoint
ALTER TABLE "reminders" DROP CONSTRAINT "reminders_visit_request_fk";--> statement-breakpoint
ALTER TABLE "service_manual_contacts" DROP CONSTRAINT "service_manual_contacts_equipment_id_equipment_id_fkey";--> statement-breakpoint
ALTER TABLE "service_manual_contacts" DROP CONSTRAINT "service_manual_contacts_visit_request_fk";--> statement-breakpoint
DROP TABLE "equipment";--> statement-breakpoint
DROP TABLE "service_records";--> statement-breakpoint
DROP TABLE "reminder_preferences";--> statement-breakpoint
DROP TABLE "reminders";--> statement-breakpoint
DROP TABLE "service_manual_contacts";--> statement-breakpoint
DROP TABLE "service_worker";--> statement-breakpoint
DROP TABLE "service_visits";--> statement-breakpoint
DROP INDEX "requests_equipment_id_idx";--> statement-breakpoint
ALTER TABLE "requests" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "requests" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "request_status_history" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "request_status";--> statement-breakpoint
CREATE TYPE "request_status" AS ENUM('new', 'in_progress', 'completed', 'cancelled');--> statement-breakpoint
ALTER TABLE "requests" ALTER COLUMN "status" SET DATA TYPE "request_status" USING (CASE "status" WHEN 'scheduled' THEN 'in_progress' ELSE "status" END)::"request_status";--> statement-breakpoint
ALTER TABLE "requests" ALTER COLUMN "status" SET DEFAULT 'new'::"request_status";--> statement-breakpoint
ALTER TABLE "request_status_history" ALTER COLUMN "status" SET DATA TYPE "request_status" USING (CASE "status" WHEN 'scheduled' THEN 'in_progress' ELSE "status" END)::"request_status";--> statement-breakpoint
ALTER TABLE "requests" DROP COLUMN "equipment_id";--> statement-breakpoint
ALTER TABLE "requests" DROP COLUMN "scheduled_at";--> statement-breakpoint
ALTER TABLE "request_status_history" DROP COLUMN "scheduled_at";--> statement-breakpoint
DROP TYPE "reminder_channel";--> statement-breakpoint
DROP TYPE "reminder_kind";--> statement-breakpoint
DROP TYPE "visit_status";
