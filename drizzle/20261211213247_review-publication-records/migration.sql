CREATE FUNCTION protect_published_legal_document() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.published_at IS NOT NULL THEN
      RAISE EXCEPTION 'Cannot delete a published legal document' USING ERRCODE = '23514';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.published_at IS NOT NULL
     AND (NEW.id IS DISTINCT FROM OLD.id
          OR NEW.text IS DISTINCT FROM OLD.text
          OR NEW.published_at IS DISTINCT FROM OLD.published_at) THEN
    RAISE EXCEPTION 'Cannot change a published legal document' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER consent_documents_protect_published
BEFORE UPDATE OR DELETE ON consent_documents
FOR EACH ROW EXECUTE FUNCTION protect_published_legal_document();
--> statement-breakpoint
CREATE TRIGGER privacy_documents_protect_published
BEFORE UPDATE OR DELETE ON privacy_documents
FOR EACH ROW EXECUTE FUNCTION protect_published_legal_document();
--> statement-breakpoint
CREATE TRIGGER review_publication_documents_protect_published
BEFORE UPDATE OR DELETE ON review_publication_documents
FOR EACH ROW EXECUTE FUNCTION protect_published_legal_document();
