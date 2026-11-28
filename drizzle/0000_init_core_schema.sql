CREATE TYPE "public"."account_type" AS ENUM('cash', 'debit', 'credit_card');--> statement-breakpoint
CREATE TYPE "public"."budget_category_role" AS ENUM('fixed_costs', 'savings', 'investments', 'guilt_free', 'custom');--> statement-breakpoint
CREATE TYPE "public"."budget_period_status" AS ENUM('active', 'closed');--> statement-breakpoint
CREATE TYPE "public"."cycle_type" AS ENUM('weekly', 'biweekly', 'fortnightly', 'monthly', 'custom');--> statement-breakpoint
CREATE TYPE "public"."installment_plan_status" AS ENUM('active', 'settled');--> statement-breakpoint
CREATE TYPE "public"."record_status" AS ENUM('active', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."sinking_fund_entry_type" AS ENUM('allocation', 'release', 'expense_draw', 'expense_refund');--> statement-breakpoint
CREATE TYPE "public"."sinking_fund_status" AS ENUM('active', 'completed', 'archived');--> statement-breakpoint
CREATE TYPE "public"."transaction_kind" AS ENUM('standard', 'installment', 'early_payoff');--> statement-breakpoint
CREATE TYPE "public"."transaction_type" AS ENUM('income', 'expense', 'transfer', 'refund');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"locale" text DEFAULT 'es' NOT NULL,
	"base_currency" char(3) DEFAULT 'MXN' NOT NULL,
	"theme" text DEFAULT 'system' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"type" "account_type" NOT NULL,
	"currency_code" char(3) NOT NULL,
	"credit_limit" bigint,
	"statement_closing_day" smallint,
	"payment_due_offset_days" smallint,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_accounts_credit_card_fields" CHECK ((
        "accounts"."type" = 'credit_card'
        AND "accounts"."credit_limit" IS NOT NULL AND "accounts"."credit_limit" >= 0
        AND "accounts"."statement_closing_day" BETWEEN 1 AND 31
        AND "accounts"."payment_due_offset_days" IS NOT NULL AND "accounts"."payment_due_offset_days" > 0
      ) OR (
        "accounts"."type" <> 'credit_card'
        AND "accounts"."credit_limit" IS NULL
        AND "accounts"."statement_closing_day" IS NULL
        AND "accounts"."payment_due_offset_days" IS NULL
      ))
);
--> statement-breakpoint
CREATE TABLE "sinking_funds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"currency_code" char(3) NOT NULL,
	"target_amount" bigint NOT NULL,
	"target_date" date,
	"status" "sinking_fund_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_sinking_funds_target_positive" CHECK ("sinking_funds"."target_amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "budget_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"role" "budget_category_role" DEFAULT 'custom' NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "budget_period_allocations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"budget_period_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"category_name_snapshot" text NOT NULL,
	"category_role_snapshot" "budget_category_role" NOT NULL,
	"percentage_bps" smallint NOT NULL,
	"allocated_amount" bigint NOT NULL,
	CONSTRAINT "chk_bpa_percentage_bps_range" CHECK ("budget_period_allocations"."percentage_bps" BETWEEN 0 AND 10000),
	CONSTRAINT "chk_bpa_allocated_non_negative" CHECK ("budget_period_allocations"."allocated_amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "budget_periods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"cycle_type" "cycle_type" NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"currency_code" char(3) NOT NULL,
	"income_snapshot" bigint NOT NULL,
	"status" "budget_period_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_budget_periods_valid_range" CHECK ("budget_periods"."start_date" <= "budget_periods"."end_date"),
	CONSTRAINT "chk_budget_periods_income_non_negative" CHECK ("budget_periods"."income_snapshot" >= 0)
);
--> statement-breakpoint
CREATE TABLE "budget_template_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"template_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"percentage_bps" smallint NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "chk_bti_percentage_bps_range" CHECK ("budget_template_items"."percentage_bps" BETWEEN 0 AND 10000)
);
--> statement-breakpoint
CREATE TABLE "budget_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"default_cycle_type" "cycle_type" NOT NULL,
	"currency_code" char(3) NOT NULL,
	"default_income" bigint NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_bt_default_income_non_negative" CHECK ("budget_templates"."default_income" >= 0)
);
--> statement-breakpoint
CREATE TABLE "installment_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"account_id" uuid NOT NULL,
	"category_id" uuid,
	"description" text NOT NULL,
	"currency_code" char(3) NOT NULL,
	"total_amount" bigint NOT NULL,
	"total_installments" smallint NOT NULL,
	"status" "installment_plan_status" DEFAULT 'active' NOT NULL,
	"settled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_ip_total_amount_positive" CHECK ("installment_plans"."total_amount" > 0),
	CONSTRAINT "chk_ip_min_installments" CHECK ("installment_plans"."total_installments" >= 2)
);
--> statement-breakpoint
CREATE TABLE "transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"account_id" uuid NOT NULL,
	"category_id" uuid,
	"sinking_fund_id" uuid,
	"installment_plan_id" uuid,
	"installment_number" smallint,
	"settled_by_transaction_id" uuid,
	"parent_transaction_id" uuid,
	"transfer_group_id" uuid,
	"type" "transaction_type" NOT NULL,
	"kind" "transaction_kind" DEFAULT 'standard' NOT NULL,
	"status" "record_status" DEFAULT 'active' NOT NULL,
	"signed_amount" bigint NOT NULL,
	"currency_code" char(3) NOT NULL,
	"base_signed_amount" bigint NOT NULL,
	"base_currency_code" char(3) NOT NULL,
	"exchange_rate_micros" bigint,
	"occurred_on" date NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_tx_nonzero_amount" CHECK ("transactions"."signed_amount" <> 0),
	CONSTRAINT "chk_tx_sign_by_type" CHECK ((
        ("transactions"."type" = 'expense' AND "transactions"."signed_amount" < 0)
        OR ("transactions"."type" IN ('income', 'refund') AND "transactions"."signed_amount" > 0)
        OR ("transactions"."type" = 'transfer')
      )),
	CONSTRAINT "chk_tx_base_currency_consistency" CHECK ((
        ("transactions"."currency_code" = "transactions"."base_currency_code"
          AND "transactions"."base_signed_amount" = "transactions"."signed_amount"
          AND "transactions"."exchange_rate_micros" IS NULL)
        OR
        ("transactions"."currency_code" <> "transactions"."base_currency_code"
          AND "transactions"."exchange_rate_micros" IS NOT NULL
          AND "transactions"."exchange_rate_micros" > 0
          AND (
            ("transactions"."signed_amount" > 0 AND "transactions"."base_signed_amount" > 0)
            OR ("transactions"."signed_amount" < 0 AND "transactions"."base_signed_amount" < 0)
          ))
      )),
	CONSTRAINT "chk_tx_installment_consistency" CHECK ((
        ("transactions"."kind" = 'standard' AND "transactions"."installment_plan_id" IS NULL AND "transactions"."installment_number" IS NULL)
        OR ("transactions"."kind" = 'installment' AND "transactions"."installment_plan_id" IS NOT NULL AND "transactions"."installment_number" >= 1)
        OR ("transactions"."kind" = 'early_payoff' AND "transactions"."installment_plan_id" IS NOT NULL AND "transactions"."installment_number" IS NULL)
      )),
	CONSTRAINT "chk_tx_transfer_consistency" CHECK ((
        ("transactions"."type" = 'transfer' AND "transactions"."transfer_group_id" IS NOT NULL AND "transactions"."kind" = 'standard' AND "transactions"."sinking_fund_id" IS NULL AND "transactions"."category_id" IS NULL)
        OR ("transactions"."type" <> 'transfer' AND "transactions"."transfer_group_id" IS NULL)
      ))
);
--> statement-breakpoint
CREATE TABLE "sinking_fund_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"sinking_fund_id" uuid NOT NULL,
	"budget_period_id" uuid,
	"transaction_id" uuid,
	"entry_type" "sinking_fund_entry_type" NOT NULL,
	"status" "record_status" DEFAULT 'active' NOT NULL,
	"signed_amount" bigint NOT NULL,
	"occurred_on" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_sfe_sign_by_type" CHECK ((
        ("sinking_fund_entries"."entry_type" IN ('allocation', 'expense_refund') AND "sinking_fund_entries"."signed_amount" > 0)
        OR ("sinking_fund_entries"."entry_type" IN ('release', 'expense_draw') AND "sinking_fund_entries"."signed_amount" < 0)
      )),
	CONSTRAINT "chk_sfe_tx_required_for_expense_events" CHECK ("sinking_fund_entries"."entry_type" NOT IN ('expense_draw', 'expense_refund') OR "sinking_fund_entries"."transaction_id" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "quick_expense_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"account_id" uuid NOT NULL,
	"category_id" uuid,
	"sinking_fund_id" uuid,
	"amount" bigint NOT NULL,
	"note" text,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_qet_amount_positive" CHECK ("quick_expense_templates"."amount" > 0),
	CONSTRAINT "chk_qet_category_or_fund" CHECK (NOT ("quick_expense_templates"."category_id" IS NOT NULL AND "quick_expense_templates"."sinking_fund_id" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sinking_funds" ADD CONSTRAINT "sinking_funds_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_categories" ADD CONSTRAINT "budget_categories_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_period_allocations" ADD CONSTRAINT "budget_period_allocations_budget_period_id_budget_periods_id_fk" FOREIGN KEY ("budget_period_id") REFERENCES "public"."budget_periods"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_period_allocations" ADD CONSTRAINT "budget_period_allocations_category_id_budget_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."budget_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_periods" ADD CONSTRAINT "budget_periods_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_template_items" ADD CONSTRAINT "budget_template_items_template_id_budget_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."budget_templates"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_template_items" ADD CONSTRAINT "budget_template_items_category_id_budget_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."budget_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_templates" ADD CONSTRAINT "budget_templates_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "installment_plans" ADD CONSTRAINT "installment_plans_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "installment_plans" ADD CONSTRAINT "installment_plans_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "installment_plans" ADD CONSTRAINT "installment_plans_category_id_budget_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."budget_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_category_id_budget_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."budget_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_sinking_fund_id_sinking_funds_id_fk" FOREIGN KEY ("sinking_fund_id") REFERENCES "public"."sinking_funds"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_installment_plan_id_installment_plans_id_fk" FOREIGN KEY ("installment_plan_id") REFERENCES "public"."installment_plans"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_settled_by_transaction_id_transactions_id_fk" FOREIGN KEY ("settled_by_transaction_id") REFERENCES "public"."transactions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_parent_transaction_id_transactions_id_fk" FOREIGN KEY ("parent_transaction_id") REFERENCES "public"."transactions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sinking_fund_entries" ADD CONSTRAINT "sinking_fund_entries_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sinking_fund_entries" ADD CONSTRAINT "sinking_fund_entries_sinking_fund_id_sinking_funds_id_fk" FOREIGN KEY ("sinking_fund_id") REFERENCES "public"."sinking_funds"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sinking_fund_entries" ADD CONSTRAINT "sinking_fund_entries_budget_period_id_budget_periods_id_fk" FOREIGN KEY ("budget_period_id") REFERENCES "public"."budget_periods"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sinking_fund_entries" ADD CONSTRAINT "sinking_fund_entries_transaction_id_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."transactions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quick_expense_templates" ADD CONSTRAINT "quick_expense_templates_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quick_expense_templates" ADD CONSTRAINT "quick_expense_templates_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quick_expense_templates" ADD CONSTRAINT "quick_expense_templates_category_id_budget_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."budget_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quick_expense_templates" ADD CONSTRAINT "quick_expense_templates_sinking_fund_id_sinking_funds_id_fk" FOREIGN KEY ("sinking_fund_id") REFERENCES "public"."sinking_funds"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_accounts_user_id" ON "accounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_sinking_funds_user_status" ON "sinking_funds" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "idx_budget_categories_user_id" ON "budget_categories" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_budget_period_allocations_period_category" ON "budget_period_allocations" USING btree ("budget_period_id","category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_budget_periods_one_active_per_user" ON "budget_periods" USING btree ("user_id") WHERE "budget_periods"."status" = 'active';--> statement-breakpoint
CREATE INDEX "idx_budget_periods_user_dates" ON "budget_periods" USING btree ("user_id","start_date","end_date");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_bti_template_category" ON "budget_template_items" USING btree ("template_id","category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_budget_templates_one_active_per_user" ON "budget_templates" USING btree ("user_id") WHERE "budget_templates"."is_active" = true;--> statement-breakpoint
CREATE INDEX "idx_installment_plans_user_status" ON "installment_plans" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "idx_installment_plans_account_status" ON "installment_plans" USING btree ("account_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_one_active_early_payoff_per_plan" ON "transactions" USING btree ("installment_plan_id") WHERE "transactions"."kind" = 'early_payoff' AND "transactions"."status" = 'active';--> statement-breakpoint
CREATE UNIQUE INDEX "uq_tx_active_installment_number_per_plan" ON "transactions" USING btree ("installment_plan_id","installment_number") WHERE "transactions"."kind" = 'installment' AND "transactions"."status" = 'active';--> statement-breakpoint
CREATE INDEX "idx_transactions_account_active_date" ON "transactions" USING btree ("account_id","occurred_on") WHERE "transactions"."status" = 'active';--> statement-breakpoint
CREATE INDEX "idx_transactions_user_active_date" ON "transactions" USING btree ("user_id","occurred_on") WHERE "transactions"."status" = 'active';--> statement-breakpoint
CREATE INDEX "idx_transactions_plan_status" ON "transactions" USING btree ("installment_plan_id","status") WHERE "transactions"."installment_plan_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_transactions_transfer_group" ON "transactions" USING btree ("transfer_group_id") WHERE "transactions"."transfer_group_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_sfe_user_fund_active" ON "sinking_fund_entries" USING btree ("user_id","sinking_fund_id") WHERE "sinking_fund_entries"."status" = 'active';--> statement-breakpoint
CREATE INDEX "idx_sfe_transaction_id" ON "sinking_fund_entries" USING btree ("transaction_id") WHERE "sinking_fund_entries"."transaction_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_qet_user_sort" ON "quick_expense_templates" USING btree ("user_id","sort_order");