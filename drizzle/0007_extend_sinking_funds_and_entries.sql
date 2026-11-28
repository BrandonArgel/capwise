ALTER TABLE "sinking_fund_entries" ADD COLUMN "account_id" uuid;--> statement-breakpoint
ALTER TABLE "sinking_fund_entries" ADD COLUMN "note" text;--> statement-breakpoint
ALTER TABLE "sinking_funds" ADD COLUMN "current_amount" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "sinking_funds" ADD COLUMN "category_id" uuid;--> statement-breakpoint
ALTER TABLE "sinking_funds" ADD COLUMN "color" text;--> statement-breakpoint
ALTER TABLE "sinking_funds" ADD COLUMN "archived_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sinking_fund_entries" ADD CONSTRAINT "sinking_fund_entries_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sinking_funds" ADD CONSTRAINT "sinking_funds_category_id_budget_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."budget_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_sfe_account_id" ON "sinking_fund_entries" USING btree ("account_id") WHERE "sinking_fund_entries"."account_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "sinking_funds" ADD CONSTRAINT "chk_sinking_funds_current_nonnegative" CHECK ("sinking_funds"."current_amount" >= 0);