CREATE UNIQUE INDEX "users_email_lower_idx" ON "users" (lower("email"));--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "users_email_key";--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "consent_document_id" integer;--> statement-breakpoint
CREATE INDEX "users_consent_document_id_idx" ON "users" ("consent_document_id");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_consent_document_id_consent_documents_id_fkey" FOREIGN KEY ("consent_document_id") REFERENCES "consent_documents"("id");--> statement-breakpoint
INSERT INTO "roles" ("name") VALUES ('user') ON CONFLICT ("name") DO NOTHING;
