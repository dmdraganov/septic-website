CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public;--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;--> statement-breakpoint
CREATE TYPE "product_dischange_type" AS ENUM('gravity', 'forced');--> statement-breakpoint
CREATE TYPE "review_status" AS ENUM('new', 'rejected', 'accepted');--> statement-breakpoint
CREATE TYPE "request_status" AS ENUM('new', 'in_progress', 'scheduled', 'completed', 'cancelled');--> statement-breakpoint
CREATE TYPE "reminder_channel" AS ENUM('account', 'email');--> statement-breakpoint
CREATE TYPE "reminder_kind" AS ENUM('visit_scheduled', 'visit_due', 'visit_changed', 'visit_cancelled', 'service_due');--> statement-breakpoint
CREATE TYPE "visit_status" AS ENUM('scheduled', 'confirmed', 'completed', 'cancelled', 'missed');--> statement-breakpoint
CREATE TABLE "users" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "users_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" varchar(25) NOT NULL,
	"surname" varchar(50),
	"patronymic" varchar(50),
	"email" varchar(100) NOT NULL,
	"phone" varchar(30) NOT NULL,
	"email_verified_at" timestamp with time zone,
	"auth_version" integer DEFAULT 0 NOT NULL,
	"password_hash" varchar(100) NOT NULL,
	"role_id" integer NOT NULL,
	"avatar_path" varchar(200) UNIQUE,
	"consent_document_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "auth_email_challenges" (
	"id" uuid PRIMARY KEY,
	"email" varchar(100) NOT NULL,
	"purpose" varchar(20) NOT NULL,
	"code_hash" varchar(64) NOT NULL,
	"payload" jsonb NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"replaced_by" uuid
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "roles_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" varchar(100) NOT NULL UNIQUE
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "products_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" varchar(65) NOT NULL,
	"summary" varchar(100),
	"description" text,
	"price" numeric(10,2) NOT NULL,
	"slug" varchar(50) NOT NULL UNIQUE,
	"height_mm" integer NOT NULL,
	"width_mm" integer NOT NULL,
	"length_mm" integer NOT NULL,
	"users_min" integer NOT NULL,
	"users_max" integer NOT NULL,
	"weight_kg" integer NOT NULL,
	"performance_m_3_per_day" real NOT NULL,
	"peak_flow_l" integer NOT NULL,
	"discharge_type" "product_dischange_type" DEFAULT 'gravity'::"product_dischange_type" NOT NULL,
	"energy_consumption_kwt_per_day" real NOT NULL,
	"depth_inflow_cm" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"office_revision" integer DEFAULT 0 NOT NULL,
	"published_at" timestamp with time zone,
	CONSTRAINT "products_positive_price" CHECK ("price" > 0 and "price" <> 'NaN'::numeric),
	CONSTRAINT "products_positive_dimensions" CHECK ("height_mm" > 0 and "width_mm" > 0 and "length_mm" > 0
        and "weight_kg" > 0 and "peak_flow_l" > 0 and "depth_inflow_cm" > 0),
	CONSTRAINT "products_users_range" CHECK ("users_min" > 0 and "users_max" >= "users_min"),
	CONSTRAINT "products_finite_performance" CHECK ("performance_m_3_per_day" > 0 and "performance_m_3_per_day" < 'Infinity'::real),
	CONSTRAINT "products_finite_energy_consumption" CHECK ("energy_consumption_kwt_per_day" >= 0 and "energy_consumption_kwt_per_day" < 'Infinity'::real)
);
--> statement-breakpoint
CREATE TABLE "product_drafts" (
	"product_id" integer PRIMARY KEY,
	"data" jsonb NOT NULL,
	"images" jsonb NOT NULL,
	"version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_images" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "product_images_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"path" varchar(200) NOT NULL UNIQUE,
	"product_id" integer NOT NULL,
	"alt" varchar(250),
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" integer,
	"text" varchar(400),
	"status" "review_status" DEFAULT 'new'::"review_status" NOT NULL,
	"is_example" boolean DEFAULT false NOT NULL,
	"name" varchar(100),
	"avatar_path" varchar(200) NOT NULL UNIQUE,
	"publication_consent_at" timestamp with time zone,
	"publication_consent_version" varchar(40),
	"publication_consent_document_id" integer,
	"publication_consent" jsonb,
	"publication_revoked_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"consent_token_hash" varchar(64) UNIQUE,
	"invite_id" integer UNIQUE,
	"request_id" integer NOT NULL UNIQUE,
	"consent_document_id" integer,
	"submission_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_invites" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "review_invites_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"request_id" integer NOT NULL,
	"token_hash" varchar(64) NOT NULL UNIQUE,
	"expires_at" timestamp with time zone DEFAULT now() + interval '30 days' NOT NULL,
	"consumed_at" timestamp with time zone,
	"revoked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "request_topics" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "request_topics_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"code" varchar(25) NOT NULL UNIQUE,
	"name" varchar(100) NOT NULL UNIQUE
);
--> statement-breakpoint
CREATE TABLE "requests" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "requests_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" integer,
	"name" varchar(100) NOT NULL,
	"phone" varchar(30) NOT NULL,
	"status" "request_status" DEFAULT 'new'::"request_status" NOT NULL,
	"topic_id" integer NOT NULL,
	"locality" varchar(50) NOT NULL,
	"submission_id" uuid,
	"submission_hash" varchar(64),
	"public_submission_id" uuid,
	"public_submission_hash" varchar(64),
	"address" varchar(255),
	"equipment_id" integer,
	"scheduled_at" timestamp with time zone,
	"assignee_id" integer,
	"source" varchar(20) DEFAULT 'site' NOT NULL,
	"next_contact_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"close_reason" varchar(30),
	"outcome" text,
	"estimate_equipment" numeric(12,2),
	"estimate_installation" numeric(12,2),
	"estimate_extras" numeric(12,2),
	"performed_on" date,
	"text" varchar(255),
	"product_id" integer,
	"consent_document_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	"revision" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "request_status_history" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "request_status_history_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"request_id" integer NOT NULL,
	"status" "request_status" NOT NULL,
	"scheduled_at" timestamp with time zone,
	"changed_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	"changed_by" integer
);
--> statement-breakpoint
CREATE TABLE "equipment" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "equipment_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" integer,
	"product_id" integer,
	"purchase_request_id" integer UNIQUE,
	"external_model" varchar(100),
	"customer_name" varchar(100),
	"contact_phone" varchar(30),
	"revision" integer DEFAULT 0 NOT NULL,
	"locality" varchar(50) NOT NULL,
	"address" varchar(255) NOT NULL,
	"serial_number" varchar(100),
	"installed_on" date,
	"next_service_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_records" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "service_records_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"equipment_id" integer NOT NULL,
	"request_id" integer NOT NULL UNIQUE,
	"performed_on" date NOT NULL,
	"summary" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_audit" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "service_audit_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"actor_id" integer,
	"operation" varchar(40) NOT NULL,
	"target_id" varchar(40) NOT NULL,
	"change" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reminder_preferences" (
	"user_id" integer PRIMARY KEY,
	"account" boolean DEFAULT true NOT NULL,
	"email" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reminders" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "reminders_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" integer NOT NULL,
	"request_id" integer,
	"equipment_id" integer,
	"kind" "reminder_kind" NOT NULL,
	"channel" "reminder_channel" NOT NULL,
	"event_at" timestamp with time zone NOT NULL,
	"available_at" timestamp with time zone NOT NULL,
	"sent_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"cancel_reason" text,
	"failed_at" timestamp with time zone,
	"failure_reason" text,
	"delivered_at" timestamp with time zone,
	"visit_id" integer,
	"visit_version" integer,
	"lease_until" timestamp with time zone,
	"attempts" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "reminders_one_source" CHECK (num_nonnulls("request_id", "equipment_id") = 1),
	CONSTRAINT "reminders_visit_source" CHECK (("visit_id" is null and "visit_version" is null)
        or ("visit_id" is not null and "visit_version" is not null and "request_id" is not null))
);
--> statement-breakpoint
CREATE TABLE "consent_documents" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "consent_documents_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"publisher_id" integer
);
--> statement-breakpoint
CREATE TABLE "privacy_documents" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "privacy_documents_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"publisher_id" integer
);
--> statement-breakpoint
CREATE TABLE "review_publication_documents" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "review_publication_documents_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"publisher_id" integer
);
--> statement-breakpoint
CREATE TABLE "knowledge_chunks" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "knowledge_chunks_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"chunk_index" integer NOT NULL,
	"content" text NOT NULL,
	"document_id" integer NOT NULL,
	"embedding" vector(384) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "knowledge_documents" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "knowledge_documents_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"title" varchar(65) NOT NULL,
	"path" varchar(200) NOT NULL UNIQUE,
	"content_hash" varchar(64) NOT NULL,
	"index_version" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "service_manual_contacts" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "service_manual_contacts_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"request_id" integer,
	"visit_id" integer,
	"visit_version" integer,
	"equipment_id" integer,
	"service_on" date,
	"reason" text NOT NULL,
	"retry_at" timestamp with time zone,
	"retry_assignee_id" integer,
	"resolved_at" timestamp with time zone,
	"resolution" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "service_manual_contact_source" CHECK (
      ("visit_id" is not null and "visit_version" is not null and "request_id" is not null and "equipment_id" is null and "service_on" is null)
      or ("visit_id" is null and "visit_version" is null and "equipment_id" is not null and "service_on" is not null)
    )
);
--> statement-breakpoint
CREATE TABLE "office_commands" (
	"id" uuid PRIMARY KEY,
	"actor_id" integer NOT NULL,
	"fingerprint" text NOT NULL,
	"result" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "request_office_events" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "request_office_events_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"request_id" integer NOT NULL,
	"actor_id" integer,
	"kind" varchar(40) NOT NULL,
	"text" text NOT NULL,
	"details" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "request_office_links" (
	"request_id" integer NOT NULL,
	"related_id" integer NOT NULL,
	CONSTRAINT "request_office_links_order" CHECK ("request_id" < "related_id")
);
--> statement-breakpoint
CREATE TABLE "service_worker" (
	"name" text PRIMARY KEY,
	"last_success_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_visits" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "service_visits_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"request_id" integer NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone,
	"address" text,
	"contact" text,
	"status" "visit_status" DEFAULT 'scheduled'::"visit_status" NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "service_visits_id_request_key" UNIQUE("id","request_id"),
	CONSTRAINT "service_visits_interval" CHECK ("ends_at" is null or "ends_at" > "starts_at")
);
--> statement-breakpoint
CREATE INDEX "users_role_id_idx" ON "users" ("role_id");--> statement-breakpoint
CREATE INDEX "users_consent_document_id_idx" ON "users" ("consent_document_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_lower_idx" ON "users" (lower("email"));--> statement-breakpoint
CREATE UNIQUE INDEX "auth_email_challenges_active_email_purpose_idx" ON "auth_email_challenges" ("email","purpose") WHERE ("replaced_by" is null);--> statement-breakpoint
CREATE INDEX "auth_email_challenges_replaced_by_idx" ON "auth_email_challenges" ("replaced_by") WHERE ("replaced_by" is not null);--> statement-breakpoint
CREATE INDEX "auth_email_challenges_expires_at_idx" ON "auth_email_challenges" ("expires_at");--> statement-breakpoint
CREATE INDEX "product_name_tgrm_idx" ON "products" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "product_images_gallery_idx" ON "product_images" ("product_id","sort_order","id");--> statement-breakpoint
CREATE INDEX "reviews_user_id_idx" ON "reviews" ("user_id");--> statement-breakpoint
CREATE INDEX "reviews_consent_document_id_idx" ON "reviews" ("consent_document_id");--> statement-breakpoint
CREATE INDEX "reviews_publication_consent_document_id_idx" ON "reviews" ("publication_consent_document_id");--> statement-breakpoint
CREATE INDEX "review_invites_request_id_idx" ON "review_invites" ("request_id");--> statement-breakpoint
CREATE INDEX "requests_user_id_idx" ON "requests" ("user_id");--> statement-breakpoint
CREATE INDEX "requests_assignee_idx" ON "requests" ("assignee_id");--> statement-breakpoint
CREATE INDEX "requests_next_contact_idx" ON "requests" ("next_contact_at");--> statement-breakpoint
CREATE INDEX "requests_created_idx" ON "requests" ("created_at");--> statement-breakpoint
CREATE INDEX "requests_equipment_id_idx" ON "requests" ("equipment_id");--> statement-breakpoint
CREATE UNIQUE INDEX "requests_user_submission_idx" ON "requests" ("user_id","submission_id");--> statement-breakpoint
CREATE UNIQUE INDEX "requests_public_submission_idx" ON "requests" ("public_submission_id");--> statement-breakpoint
CREATE INDEX "request_status_history_request_id_id_idx" ON "request_status_history" ("request_id","id");--> statement-breakpoint
CREATE INDEX "request_status_history_changed_by_idx" ON "request_status_history" ("changed_by");--> statement-breakpoint
CREATE INDEX "equipment_user_id_idx" ON "equipment" ("user_id");--> statement-breakpoint
CREATE INDEX "equipment_product_id_idx" ON "equipment" ("product_id");--> statement-breakpoint
CREATE INDEX "equipment_next_service_idx" ON "equipment" ("next_service_on");--> statement-breakpoint
CREATE INDEX "service_records_equipment_id_idx" ON "service_records" ("equipment_id");--> statement-breakpoint
CREATE INDEX "service_audit_actor_id_idx" ON "service_audit" ("actor_id");--> statement-breakpoint
CREATE INDEX "reminders_pending_idx" ON "reminders" ("available_at","id") WHERE "sent_at" is null and "cancelled_at" is null and "failed_at" is null;--> statement-breakpoint
CREATE INDEX "reminders_user_id_idx" ON "reminders" ("user_id");--> statement-breakpoint
CREATE INDEX "reminders_request_id_idx" ON "reminders" ("request_id");--> statement-breakpoint
CREATE INDEX "reminders_equipment_id_idx" ON "reminders" ("equipment_id");--> statement-breakpoint
CREATE INDEX "reminders_visit_request_idx" ON "reminders" ("visit_id","request_id");--> statement-breakpoint
CREATE INDEX "consent_documents_publication_idx" ON "consent_documents" ("published_at","id");--> statement-breakpoint
CREATE INDEX "privacy_documents_publication_idx" ON "privacy_documents" ("published_at","id");--> statement-breakpoint
CREATE INDEX "review_publication_documents_publication_idx" ON "review_publication_documents" ("published_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "knowledge_chunk_position_idx" ON "knowledge_chunks" ("document_id","chunk_index");--> statement-breakpoint
CREATE INDEX "knowledge_embedding_idx" ON "knowledge_chunks" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "service_manual_contact_event_idx" ON "service_manual_contacts" ("visit_id","visit_version");--> statement-breakpoint
CREATE UNIQUE INDEX "service_manual_contact_service_idx" ON "service_manual_contacts" ("equipment_id","service_on");--> statement-breakpoint
CREATE INDEX "service_manual_contact_request_idx" ON "service_manual_contacts" ("request_id");--> statement-breakpoint
CREATE INDEX "request_office_events_request_idx" ON "request_office_events" ("request_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "request_office_links_pair_idx" ON "request_office_links" ("request_id","related_id");--> statement-breakpoint
CREATE INDEX "request_office_links_related_idx" ON "request_office_links" ("related_id");--> statement-breakpoint
CREATE UNIQUE INDEX "service_visits_open_request_idx" ON "service_visits" ("request_id") WHERE "status" in ('scheduled', 'confirmed');--> statement-breakpoint
CREATE INDEX "service_visits_start_idx" ON "service_visits" ("starts_at");--> statement-breakpoint
CREATE INDEX "service_visits_request_history_idx" ON "service_visits" ("request_id","starts_at" DESC);--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_roles_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_consent_document_id_consent_documents_id_fkey" FOREIGN KEY ("consent_document_id") REFERENCES "consent_documents"("id");--> statement-breakpoint
ALTER TABLE "product_drafts" ADD CONSTRAINT "product_drafts_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id");--> statement-breakpoint
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_CXJl6LfmChke_fkey" FOREIGN KEY ("publication_consent_document_id") REFERENCES "review_publication_documents"("id");--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_invite_id_review_invites_id_fkey" FOREIGN KEY ("invite_id") REFERENCES "review_invites"("id");--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_request_id_requests_id_fkey" FOREIGN KEY ("request_id") REFERENCES "requests"("id");--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_consent_document_id_consent_documents_id_fkey" FOREIGN KEY ("consent_document_id") REFERENCES "consent_documents"("id");--> statement-breakpoint
ALTER TABLE "review_invites" ADD CONSTRAINT "review_invites_request_id_requests_id_fkey" FOREIGN KEY ("request_id") REFERENCES "requests"("id");--> statement-breakpoint
ALTER TABLE "requests" ADD CONSTRAINT "requests_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "requests" ADD CONSTRAINT "requests_topic_id_request_topics_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "request_topics"("id");--> statement-breakpoint
ALTER TABLE "requests" ADD CONSTRAINT "requests_equipment_id_equipment_id_fkey" FOREIGN KEY ("equipment_id") REFERENCES "equipment"("id");--> statement-breakpoint
ALTER TABLE "requests" ADD CONSTRAINT "requests_assignee_id_users_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "requests" ADD CONSTRAINT "requests_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id");--> statement-breakpoint
ALTER TABLE "requests" ADD CONSTRAINT "requests_consent_document_id_consent_documents_id_fkey" FOREIGN KEY ("consent_document_id") REFERENCES "consent_documents"("id");--> statement-breakpoint
ALTER TABLE "request_status_history" ADD CONSTRAINT "request_status_history_request_id_requests_id_fkey" FOREIGN KEY ("request_id") REFERENCES "requests"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "request_status_history" ADD CONSTRAINT "request_status_history_changed_by_users_id_fkey" FOREIGN KEY ("changed_by") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "equipment" ADD CONSTRAINT "equipment_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "equipment" ADD CONSTRAINT "equipment_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id");--> statement-breakpoint
ALTER TABLE "equipment" ADD CONSTRAINT "equipment_purchase_request_id_requests_id_fkey" FOREIGN KEY ("purchase_request_id") REFERENCES "requests"("id");--> statement-breakpoint
ALTER TABLE "service_records" ADD CONSTRAINT "service_records_equipment_id_equipment_id_fkey" FOREIGN KEY ("equipment_id") REFERENCES "equipment"("id");--> statement-breakpoint
ALTER TABLE "service_records" ADD CONSTRAINT "service_records_request_id_requests_id_fkey" FOREIGN KEY ("request_id") REFERENCES "requests"("id");--> statement-breakpoint
ALTER TABLE "service_audit" ADD CONSTRAINT "service_audit_actor_id_users_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "reminder_preferences" ADD CONSTRAINT "reminder_preferences_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_request_id_requests_id_fkey" FOREIGN KEY ("request_id") REFERENCES "requests"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_equipment_id_equipment_id_fkey" FOREIGN KEY ("equipment_id") REFERENCES "equipment"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_visit_request_fk" FOREIGN KEY ("visit_id","request_id") REFERENCES "service_visits"("id","request_id");--> statement-breakpoint
ALTER TABLE "consent_documents" ADD CONSTRAINT "consent_documents_publisher_id_users_id_fkey" FOREIGN KEY ("publisher_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "privacy_documents" ADD CONSTRAINT "privacy_documents_publisher_id_users_id_fkey" FOREIGN KEY ("publisher_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "review_publication_documents" ADD CONSTRAINT "review_publication_documents_publisher_id_users_id_fkey" FOREIGN KEY ("publisher_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "knowledge_chunks" ADD CONSTRAINT "knowledge_chunks_document_id_knowledge_documents_id_fkey" FOREIGN KEY ("document_id") REFERENCES "knowledge_documents"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "service_manual_contacts" ADD CONSTRAINT "service_manual_contacts_request_id_requests_id_fkey" FOREIGN KEY ("request_id") REFERENCES "requests"("id");--> statement-breakpoint
ALTER TABLE "service_manual_contacts" ADD CONSTRAINT "service_manual_contacts_equipment_id_equipment_id_fkey" FOREIGN KEY ("equipment_id") REFERENCES "equipment"("id");--> statement-breakpoint
ALTER TABLE "service_manual_contacts" ADD CONSTRAINT "service_manual_contacts_retry_assignee_id_users_id_fkey" FOREIGN KEY ("retry_assignee_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "service_manual_contacts" ADD CONSTRAINT "service_manual_contacts_visit_request_fk" FOREIGN KEY ("visit_id","request_id") REFERENCES "service_visits"("id","request_id");--> statement-breakpoint
ALTER TABLE "office_commands" ADD CONSTRAINT "office_commands_actor_id_users_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "request_office_events" ADD CONSTRAINT "request_office_events_request_id_requests_id_fkey" FOREIGN KEY ("request_id") REFERENCES "requests"("id");--> statement-breakpoint
ALTER TABLE "request_office_events" ADD CONSTRAINT "request_office_events_actor_id_users_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "request_office_links" ADD CONSTRAINT "request_office_links_request_id_requests_id_fkey" FOREIGN KEY ("request_id") REFERENCES "requests"("id");--> statement-breakpoint
ALTER TABLE "request_office_links" ADD CONSTRAINT "request_office_links_related_id_requests_id_fkey" FOREIGN KEY ("related_id") REFERENCES "requests"("id");--> statement-breakpoint
ALTER TABLE "service_visits" ADD CONSTRAINT "service_visits_request_id_requests_id_fkey" FOREIGN KEY ("request_id") REFERENCES "requests"("id");