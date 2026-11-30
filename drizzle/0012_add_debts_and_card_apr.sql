CREATE TABLE "debts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"lender" text,
	"currency_code" char(3) NOT NULL,
	"balance_minor_units" bigint NOT NULL,
	"minimum_payment_minor_units" bigint NOT NULL,
	"interest_rate_bps" integer DEFAULT 0 NOT NULL,
	"due_day" integer,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_debts_balance_non_negative" CHECK ("debts"."balance_minor_units" >= 0),
	CONSTRAINT "chk_debts_minimum_payment_positive" CHECK ("debts"."minimum_payment_minor_units" > 0),
	CONSTRAINT "chk_debts_interest_rate_bps_range" CHECK ("debts"."interest_rate_bps" >= 0 AND "debts"."interest_rate_bps" <= 100000),
	CONSTRAINT "chk_debts_due_day_range" CHECK ("debts"."due_day" IS NULL OR ("debts"."due_day" >= 1 AND "debts"."due_day" <= 31))
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "interest_rate_bps" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "minimum_payment_minor_units" bigint;--> statement-breakpoint
ALTER TABLE "debts" ADD CONSTRAINT "debts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_debts_user_active" ON "debts" USING btree ("user_id","is_active");--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "chk_accounts_interest_rate_bps_range" CHECK ("accounts"."interest_rate_bps" >= 0 AND "accounts"."interest_rate_bps" <= 100000);--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "chk_accounts_minimum_payment_positive" CHECK ("accounts"."minimum_payment_minor_units" IS NULL OR "accounts"."minimum_payment_minor_units" > 0);