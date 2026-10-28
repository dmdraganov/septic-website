ALTER TABLE "request_topics" ADD COLUMN "code" varchar(25) NOT NULL;--> statement-breakpoint
ALTER TABLE "request_topics" ADD CONSTRAINT "request_topics_code_key" UNIQUE("code");