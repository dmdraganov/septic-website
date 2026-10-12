CREATE TYPE "product_dischange_type" AS ENUM('gravity', 'forced');--> statement-breakpoint
CREATE TYPE "review_status" AS ENUM('new', 'rejected', 'accepted');--> statement-breakpoint
CREATE TYPE "request_status" AS ENUM('new', 'in_progress', 'closed');--> statement-breakpoint
CREATE TABLE "users" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "users_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" varchar(25) NOT NULL,
	"surname" varchar(50) NOT NULL,
	"patronymic" varchar(50) NOT NULL,
	"email" varchar(100) NOT NULL UNIQUE,
	"password_hash" varchar(100) NOT NULL,
	"avatar_path" varchar(200) UNIQUE,
	"role_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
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
	"description" text,
	"price" numeric(10,2) NOT NULL,
	"slug" varchar(50) NOT NULL UNIQUE,
	"height_mm" integer NOT NULL,
	"width_mm" integer NOT NULL,
	"length_mm" integer NOT NULL,
	"users_min" integer NOT NULL,
	"users_max" integer NOT NULL,
	"weight_kg" integer NOT NULL,
	"performance_m_3_per_day" integer NOT NULL,
	"peak_flow_l" integer NOT NULL,
	"dischange_type" "product_dischange_type" DEFAULT 'gravity'::"product_dischange_type" NOT NULL,
	"energy_consumption_kwt_per_day" real NOT NULL,
	"depth_inflow_cm" integer NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "product_images" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "product_images_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"path" varchar(200) NOT NULL UNIQUE,
	"product_id" integer NOT NULL,
	"alt" varchar(250)
);
--> statement-breakpoint
CREATE TABLE "reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"text" varchar(400),
	"status" "review_status" DEFAULT 'new'::"review_status" NOT NULL,
	"name" varchar(100),
	"avatar_path" varchar(200) NOT NULL UNIQUE,
	"user_id" integer,
	"product_id" integer,
	"invite_id" integer NOT NULL UNIQUE,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_invites" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "review_invites_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"token_hash" varchar(64) NOT NULL UNIQUE,
	"expires_at" timestamp with time zone DEFAULT now() + interval '$1 days' NOT NULL,
	"consumed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "request_topics" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "request_topics_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" varchar(100) NOT NULL UNIQUE
);
--> statement-breakpoint
CREATE TABLE "requests" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "requests_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" varchar(100) NOT NULL,
	"phone" varchar(30) NOT NULL,
	"status" "request_status" DEFAULT 'new'::"request_status" NOT NULL,
	"topic_id" integer NOT NULL,
	"locality" varchar(50) NOT NULL,
	"text" varchar(255),
	"product_id" integer,
	"consent_document_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "consent_documents" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "consent_documents_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"text" text NOT NULL UNIQUE,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_roles_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id");--> statement-breakpoint
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id");--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id");--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_invite_id_review_invites_id_fkey" FOREIGN KEY ("invite_id") REFERENCES "review_invites"("id");--> statement-breakpoint
ALTER TABLE "requests" ADD CONSTRAINT "requests_topic_id_request_topics_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "request_topics"("id");--> statement-breakpoint
ALTER TABLE "requests" ADD CONSTRAINT "requests_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id");--> statement-breakpoint
ALTER TABLE "requests" ADD CONSTRAINT "requests_consent_document_id_consent_documents_id_fkey" FOREIGN KEY ("consent_document_id") REFERENCES "consent_documents"("id");