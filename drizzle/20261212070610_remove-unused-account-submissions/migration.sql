DROP INDEX "requests_user_submission_idx";--> statement-breakpoint
ALTER TABLE "requests" DROP COLUMN "submission_id";--> statement-breakpoint
ALTER TABLE "requests" DROP COLUMN "submission_hash";