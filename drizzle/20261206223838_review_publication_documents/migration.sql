CREATE TABLE "review_publication_documents" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "review_publication_documents_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"publisher_id" integer
);
--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "publication_consent_document_id" integer;--> statement-breakpoint
CREATE INDEX "reviews_publication_consent_document_id_idx" ON "reviews" ("publication_consent_document_id");--> statement-breakpoint
CREATE INDEX "review_publication_documents_publication_idx" ON "review_publication_documents" ("published_at","id");--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_CXJl6LfmChke_fkey" FOREIGN KEY ("publication_consent_document_id") REFERENCES "review_publication_documents"("id");--> statement-breakpoint
ALTER TABLE "review_publication_documents" ADD CONSTRAINT "review_publication_documents_publisher_id_users_id_fkey" FOREIGN KEY ("publisher_id") REFERENCES "users"("id");--> statement-breakpoint
CREATE TRIGGER review_publication_document_immutable
BEFORE UPDATE ON "review_publication_documents"
FOR EACH ROW EXECUTE FUNCTION keep_published_legal_document();
