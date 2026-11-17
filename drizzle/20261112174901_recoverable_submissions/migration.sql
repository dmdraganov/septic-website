DROP INDEX "auth_email_challenges_email_purpose_idx";--> statement-breakpoint
ALTER TABLE "auth_email_challenges" ADD COLUMN "replaced_by" uuid;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "submission_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "auth_email_challenges_active_email_purpose_idx" ON "auth_email_challenges" ("email","purpose") WHERE ("replaced_by" is null);--> statement-breakpoint
CREATE INDEX "auth_email_challenges_replaced_by_idx" ON "auth_email_challenges" ("replaced_by") WHERE ("replaced_by" is not null);