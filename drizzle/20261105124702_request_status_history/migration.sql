CREATE TABLE "request_status_history" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "request_status_history_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"request_id" integer NOT NULL,
	"status" "request_status" NOT NULL,
	"changed_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	"changed_by" integer
);
--> statement-breakpoint
CREATE INDEX "request_status_history_request_id_id_idx" ON "request_status_history" ("request_id","id");--> statement-breakpoint
CREATE INDEX "request_status_history_changed_by_idx" ON "request_status_history" ("changed_by");--> statement-breakpoint
ALTER TABLE "request_status_history" ADD CONSTRAINT "request_status_history_request_id_requests_id_fkey" FOREIGN KEY ("request_id") REFERENCES "requests"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "request_status_history" ADD CONSTRAINT "request_status_history_changed_by_users_id_fkey" FOREIGN KEY ("changed_by") REFERENCES "users"("id");--> statement-breakpoint
INSERT INTO "request_status_history" ("request_id", "status", "changed_at")
SELECT "id", "status", statement_timestamp()
FROM "requests";
