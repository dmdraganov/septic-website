ALTER TABLE "users" ALTER COLUMN "surname" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "patronymic" DROP NOT NULL;--> statement-breakpoint
CREATE INDEX "users_role_id_idx" ON "users" ("role_id");