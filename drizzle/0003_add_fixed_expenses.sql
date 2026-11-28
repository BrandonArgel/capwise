CREATE TABLE "fixed_expenses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"category_id" uuid NOT NULL,
	"name" text NOT NULL,
	"amount_minor_units" bigint NOT NULL,
	"due_day" smallint,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_fixed_expenses_amount_positive" CHECK ("fixed_expenses"."amount_minor_units" > 0),
	CONSTRAINT "chk_fixed_expenses_due_day_range" CHECK ("fixed_expenses"."due_day" IS NULL OR "fixed_expenses"."due_day" BETWEEN 1 AND 31)
);
--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "fixed_expense_id" uuid;--> statement-breakpoint
ALTER TABLE "fixed_expenses" ADD CONSTRAINT "fixed_expenses_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixed_expenses" ADD CONSTRAINT "fixed_expenses_category_id_budget_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."budget_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_fixed_expenses_user_category" ON "fixed_expenses" USING btree ("user_id","category_id");--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_fixed_expense_id_fixed_expenses_id_fk" FOREIGN KEY ("fixed_expense_id") REFERENCES "public"."fixed_expenses"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_transactions_fixed_expense" ON "transactions" USING btree ("fixed_expense_id") WHERE "transactions"."fixed_expense_id" IS NOT NULL;