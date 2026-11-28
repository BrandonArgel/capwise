ALTER TABLE "account" RENAME TO "auth_accounts";--> statement-breakpoint
ALTER TABLE "session" RENAME TO "sessions";--> statement-breakpoint
ALTER TABLE "user" RENAME TO "users";--> statement-breakpoint
ALTER TABLE "verification" RENAME TO "verifications";--> statement-breakpoint
ALTER TABLE "sessions" RENAME CONSTRAINT "session_token_unique" TO "sessions_token_unique";--> statement-breakpoint
ALTER TABLE "users" RENAME CONSTRAINT "user_email_unique" TO "users_email_unique";--> statement-breakpoint
ALTER TABLE "auth_accounts" RENAME CONSTRAINT "account_user_id_user_id_fk" TO "auth_accounts_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "accounts" RENAME CONSTRAINT "accounts_user_id_user_id_fk" TO "accounts_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "budget_categories" RENAME CONSTRAINT "budget_categories_user_id_user_id_fk" TO "budget_categories_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "budget_periods" RENAME CONSTRAINT "budget_periods_user_id_user_id_fk" TO "budget_periods_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "budget_templates" RENAME CONSTRAINT "budget_templates_user_id_user_id_fk" TO "budget_templates_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "fixed_expenses" RENAME CONSTRAINT "fixed_expenses_user_id_user_id_fk" TO "fixed_expenses_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "installment_plans" RENAME CONSTRAINT "installment_plans_user_id_user_id_fk" TO "installment_plans_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "quick_expense_templates" RENAME CONSTRAINT "quick_expense_templates_user_id_user_id_fk" TO "quick_expense_templates_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "sessions" RENAME CONSTRAINT "session_user_id_user_id_fk" TO "sessions_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "sinking_fund_entries" RENAME CONSTRAINT "sinking_fund_entries_user_id_user_id_fk" TO "sinking_fund_entries_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "sinking_funds" RENAME CONSTRAINT "sinking_funds_user_id_user_id_fk" TO "sinking_funds_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "transactions" RENAME CONSTRAINT "transactions_user_id_user_id_fk" TO "transactions_user_id_users_id_fk";
