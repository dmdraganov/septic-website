ALTER TABLE "requests" ADD COLUMN "public_submission_id" uuid;--> statement-breakpoint
ALTER TABLE "requests" ADD COLUMN "public_submission_hash" varchar(64);--> statement-breakpoint
CREATE UNIQUE INDEX "requests_public_submission_idx" ON "requests" ("public_submission_id");