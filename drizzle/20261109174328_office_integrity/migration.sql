ALTER TABLE "products" ADD COLUMN "office_revision" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "requests" ADD COLUMN "revision" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "equipment" ADD COLUMN "external_model" varchar(100);--> statement-breakpoint
ALTER TABLE "equipment" ADD COLUMN "customer_name" varchar(100);--> statement-breakpoint
ALTER TABLE "equipment" ADD COLUMN "contact_phone" varchar(30);--> statement-breakpoint
ALTER TABLE "equipment" ADD COLUMN "revision" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "service_manual_contacts" ADD COLUMN "equipment_id" integer;--> statement-breakpoint
ALTER TABLE "service_manual_contacts" ADD COLUMN "service_on" date;--> statement-breakpoint
ALTER TABLE "equipment" ALTER COLUMN "product_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "equipment" ALTER COLUMN "purchase_request_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "service_manual_contacts" ALTER COLUMN "request_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "service_manual_contacts" ALTER COLUMN "visit_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "service_manual_contacts" ALTER COLUMN "visit_version" DROP NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "service_manual_contact_service_idx" ON "service_manual_contacts" ("equipment_id","service_on");--> statement-breakpoint
ALTER TABLE "service_manual_contacts" ADD CONSTRAINT "service_manual_contacts_equipment_id_equipment_id_fkey" FOREIGN KEY ("equipment_id") REFERENCES "equipment"("id");--> statement-breakpoint
ALTER TABLE "service_manual_contacts" ADD CONSTRAINT "service_manual_contact_source" CHECK (
      ("visit_id" is not null and "visit_version" is not null and "request_id" is not null and "equipment_id" is null and "service_on" is null)
      or ("visit_id" is null and "visit_version" is null and "equipment_id" is not null and "service_on" is not null)
    );