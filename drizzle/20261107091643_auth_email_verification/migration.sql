CREATE TABLE "auth_email_challenges" (
	"id" uuid PRIMARY KEY,
	"email" varchar(100) NOT NULL,
	"purpose" varchar(20) NOT NULL,
	"code_hash" varchar(64) NOT NULL,
	"payload" jsonb NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "phone" varchar(30);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email_verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "auth_version" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "avatar_path" varchar(200);--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_avatar_path_key" UNIQUE("avatar_path");--> statement-breakpoint
CREATE UNIQUE INDEX "auth_email_challenges_email_purpose_idx" ON "auth_email_challenges" ("email","purpose");--> statement-breakpoint
CREATE INDEX "auth_email_challenges_expires_at_idx" ON "auth_email_challenges" ("expires_at");
--> statement-breakpoint
-- Keep existing accounts usable. New registrations are inserted only after verification.
UPDATE "users" SET "email_verified_at" = "created_at";
