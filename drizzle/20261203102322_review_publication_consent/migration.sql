ALTER TABLE "reviews" ADD COLUMN "publication_consent" jsonb;--> statement-breakpoint
CREATE FUNCTION keep_published_legal_document() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.published_at IS NOT NULL AND NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION 'Published legal documents are immutable' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER consent_document_immutable
BEFORE UPDATE ON "consent_documents"
FOR EACH ROW EXECUTE FUNCTION keep_published_legal_document();--> statement-breakpoint
CREATE TRIGGER privacy_document_immutable
BEFORE UPDATE ON "privacy_documents"
FOR EACH ROW EXECUTE FUNCTION keep_published_legal_document();
