ALTER TABLE "reminders" DROP CONSTRAINT "reminders_visit_id_service_visits_id_fkey";--> statement-breakpoint
ALTER TABLE "service_manual_contacts" DROP CONSTRAINT "service_manual_contacts_visit_id_service_visits_id_fkey";--> statement-breakpoint
ALTER TABLE "reviews" DROP CONSTRAINT "reviews_product_id_products_id_fkey";--> statement-breakpoint
ALTER TABLE "knowledge_documents" DROP CONSTRAINT "knowledge_documents_content_hash_key";--> statement-breakpoint
ALTER TABLE "reviews" DROP COLUMN "product_id";--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "published_at" DROP DEFAULT;--> statement-breakpoint
DROP INDEX "reminders_pending_idx";--> statement-breakpoint
CREATE INDEX "reminders_pending_idx" ON "reminders" ("available_at","id") WHERE "sent_at" is null and "cancelled_at" is null and "failed_at" is null;--> statement-breakpoint
ALTER TABLE "service_visits" ADD CONSTRAINT "service_visits_id_request_key" UNIQUE("id","request_id");--> statement-breakpoint
CREATE INDEX "product_images_gallery_idx" ON "product_images" ("product_id","sort_order","id");--> statement-breakpoint
CREATE INDEX "reminders_visit_request_idx" ON "reminders" ("visit_id","request_id");--> statement-breakpoint
CREATE INDEX "service_visits_request_history_idx" ON "service_visits" ("request_id","starts_at" DESC);--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_visit_request_fk" FOREIGN KEY ("visit_id","request_id") REFERENCES "service_visits"("id","request_id");--> statement-breakpoint
ALTER TABLE "service_manual_contacts" ADD CONSTRAINT "service_manual_contacts_visit_request_fk" FOREIGN KEY ("visit_id","request_id") REFERENCES "service_visits"("id","request_id");--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_positive_price" CHECK ("price" > 0 and "price" <> 'NaN'::numeric);--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_positive_dimensions" CHECK ("height_mm" > 0 and "width_mm" > 0 and "length_mm" > 0
        and "weight_kg" > 0 and "peak_flow_l" > 0 and "depth_inflow_cm" > 0);--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_users_range" CHECK ("users_min" > 0 and "users_max" >= "users_min");--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_finite_performance" CHECK ("performance_m_3_per_day" > 0 and "performance_m_3_per_day" < 'Infinity'::real);--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_finite_energy_consumption" CHECK ("energy_consumption_kwt_per_day" >= 0 and "energy_consumption_kwt_per_day" < 'Infinity'::real);--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_visit_source" CHECK (("visit_id" is null and "visit_version" is null)
        or ("visit_id" is not null and "visit_version" is not null and "request_id" is not null));--> statement-breakpoint
-- The Drizzle schema DSL does not represent exclusion constraints or triggers.
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;--> statement-breakpoint
ALTER TABLE "service_visits" ADD CONSTRAINT "service_visits_crew_no_overlap"
  EXCLUDE USING gist (
    "crew_id" WITH =,
    tstzrange("starts_at", "ends_at", '[)') WITH &&
  ) WHERE ("status" IN ('scheduled', 'confirmed')
    AND "crew_id" IS NOT NULL AND "ends_at" IS NOT NULL);--> statement-breakpoint
CREATE FUNCTION reject_published_legal_document_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Published legal documents must be changed by publishing a new revision'
    USING ERRCODE = '23514';
END;
$$;--> statement-breakpoint
CREATE TRIGGER consent_documents_immutable_publication
  BEFORE UPDATE ON "consent_documents"
  FOR EACH ROW
  WHEN (OLD.published_at IS NOT NULL
    AND (OLD.text IS DISTINCT FROM NEW.text
      OR OLD.published_at IS DISTINCT FROM NEW.published_at))
  EXECUTE FUNCTION reject_published_legal_document_change();--> statement-breakpoint
CREATE TRIGGER privacy_documents_immutable_publication
  BEFORE UPDATE ON "privacy_documents"
  FOR EACH ROW
  WHEN (OLD.published_at IS NOT NULL
    AND (OLD.text IS DISTINCT FROM NEW.text
      OR OLD.published_at IS DISTINCT FROM NEW.published_at))
  EXECUTE FUNCTION reject_published_legal_document_change();
