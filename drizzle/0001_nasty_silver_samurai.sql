CREATE TABLE "api_cache_entries" (
	"cache_key" text PRIMARY KEY NOT NULL,
	"provider_key" text NOT NULL,
	"payload" jsonb NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "api_providers" (
	"id" serial PRIMARY KEY NOT NULL,
	"provider_key" text NOT NULL,
	"display_name" text NOT NULL,
	"category" text NOT NULL,
	"auth_type" text DEFAULT 'public' NOT NULL,
	"env_vars" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"base_url" text NOT NULL,
	"rate_limit_per_minute" integer DEFAULT 30 NOT NULL,
	"cache_ttl_seconds" integer DEFAULT 900 NOT NULL,
	"last_sync_at" timestamp,
	"last_sync_status" text DEFAULT 'idle' NOT NULL,
	"last_sync_message" text DEFAULT '' NOT NULL,
	"items_synced" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "api_providers_provider_key_unique" UNIQUE("provider_key")
);
--> statement-breakpoint
CREATE TABLE "api_sync_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"provider_key" text NOT NULL,
	"status" text NOT NULL,
	"items_fetched" integer DEFAULT 0 NOT NULL,
	"items_upserted" integer DEFAULT 0 NOT NULL,
	"duration_ms" integer DEFAULT 0 NOT NULL,
	"error_message" text DEFAULT '' NOT NULL,
	"triggered_by" text DEFAULT 'system' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_bookmarks" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"post_id" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_comments" (
	"id" serial PRIMARY KEY NOT NULL,
	"post_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_posts" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"title" text NOT NULL,
	"category" text DEFAULT 'Discussion' NOT NULL,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"body" text NOT NULL,
	"link_url" text DEFAULT '' NOT NULL,
	"project_id" integer,
	"is_pinned" boolean DEFAULT false NOT NULL,
	"moderation_status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "opportunity_records" (
	"id" serial PRIMARY KEY NOT NULL,
	"provider_key" text NOT NULL,
	"external_id" text NOT NULL,
	"title" text NOT NULL,
	"organization" text NOT NULL,
	"category" text NOT NULL,
	"work_mode" text DEFAULT 'Remote' NOT NULL,
	"location" text DEFAULT 'India' NOT NULL,
	"india_eligible" boolean DEFAULT true NOT NULL,
	"is_paid" boolean DEFAULT true NOT NULL,
	"stipend_or_salary" text DEFAULT '' NOT NULL,
	"skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"eligibility" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"apply_url" text NOT NULL,
	"source_name" text NOT NULL,
	"source_url" text DEFAULT '' NOT NULL,
	"deadline" text DEFAULT '' NOT NULL,
	"published_at" text DEFAULT '' NOT NULL,
	"expires_at" timestamp,
	"verification_status" text DEFAULT 'verified' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "opportunity_reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"opportunity_id" integer NOT NULL,
	"reported_by_user_id" integer,
	"reason" text NOT NULL,
	"details" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "opportunity_sources" (
	"id" serial PRIMARY KEY NOT NULL,
	"provider_key" text NOT NULL,
	"source_key" text NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"endpoint_or_token" text NOT NULL,
	"country_scope" text DEFAULT 'India' NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"verified" boolean DEFAULT true NOT NULL,
	"last_fetched_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "opportunity_sources_source_key_unique" UNIQUE("source_key")
);
--> statement-breakpoint
CREATE TABLE "saved_opportunities" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"opportunity_id" integer NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"reminder_date" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "job_applications" ADD COLUMN "opportunity_id" integer;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "degree" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "branch" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "current_year" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "interests" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "community_bookmarks" ADD CONSTRAINT "community_bookmarks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_bookmarks" ADD CONSTRAINT "community_bookmarks_post_id_community_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."community_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_comments" ADD CONSTRAINT "community_comments_post_id_community_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."community_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_comments" ADD CONSTRAINT "community_comments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_posts" ADD CONSTRAINT "community_posts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_posts" ADD CONSTRAINT "community_posts_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunity_reports" ADD CONSTRAINT "opportunity_reports_opportunity_id_opportunity_records_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunity_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunity_reports" ADD CONSTRAINT "opportunity_reports_reported_by_user_id_users_id_fk" FOREIGN KEY ("reported_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_opportunities" ADD CONSTRAINT "saved_opportunities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_opportunities" ADD CONSTRAINT "saved_opportunities_opportunity_id_opportunity_records_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunity_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "api_cache_provider_idx" ON "api_cache_entries" USING btree ("provider_key","expires_at");--> statement-breakpoint
CREATE INDEX "api_sync_logs_provider_idx" ON "api_sync_logs" USING btree ("provider_key","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "community_bookmarks_user_post_uidx" ON "community_bookmarks" USING btree ("user_id","post_id");--> statement-breakpoint
CREATE INDEX "community_comments_post_idx" ON "community_comments" USING btree ("post_id","created_at");--> statement-breakpoint
CREATE INDEX "community_posts_status_idx" ON "community_posts" USING btree ("moderation_status","created_at");--> statement-breakpoint
CREATE INDEX "community_posts_user_idx" ON "community_posts" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "opportunity_records_provider_ext_uidx" ON "opportunity_records" USING btree ("provider_key","external_id");--> statement-breakpoint
CREATE INDEX "opportunity_records_cat_idx" ON "opportunity_records" USING btree ("category","is_active");--> statement-breakpoint
CREATE INDEX "opportunity_records_india_idx" ON "opportunity_records" USING btree ("india_eligible","is_active");--> statement-breakpoint
CREATE INDEX "opportunity_reports_status_idx" ON "opportunity_reports" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "saved_opportunities_user_opp_uidx" ON "saved_opportunities" USING btree ("user_id","opportunity_id");--> statement-breakpoint
ALTER TABLE "job_applications" ADD CONSTRAINT "job_applications_opportunity_id_opportunity_records_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunity_records"("id") ON DELETE set null ON UPDATE no action;