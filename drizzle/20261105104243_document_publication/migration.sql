ALTER TABLE "consent_documents" DROP CONSTRAINT "consent_documents_text_key";--> statement-breakpoint
ALTER TABLE "privacy_documents" DROP CONSTRAINT "privacy_documents_text_key";--> statement-breakpoint
ALTER TABLE "consent_documents" ADD COLUMN "updated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "consent_documents" ADD COLUMN "published_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "consent_documents" ADD COLUMN "published_by_user_id" integer;--> statement-breakpoint
ALTER TABLE "privacy_documents" ADD COLUMN "updated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "privacy_documents" ADD COLUMN "published_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "privacy_documents" ADD COLUMN "published_by_user_id" integer;--> statement-breakpoint
UPDATE "consent_documents" SET "published_at" = "created_at";--> statement-breakpoint
UPDATE "privacy_documents" SET "published_at" = "created_at";--> statement-breakpoint
CREATE INDEX "consent_documents_publication_idx" ON "consent_documents" ("published_at","id");--> statement-breakpoint
CREATE INDEX "privacy_documents_publication_idx" ON "privacy_documents" ("published_at","id");--> statement-breakpoint
ALTER TABLE "consent_documents" ADD CONSTRAINT "consent_documents_published_by_user_id_users_id_fkey" FOREIGN KEY ("published_by_user_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "privacy_documents" ADD CONSTRAINT "privacy_documents_published_by_user_id_users_id_fkey" FOREIGN KEY ("published_by_user_id") REFERENCES "users"("id");
