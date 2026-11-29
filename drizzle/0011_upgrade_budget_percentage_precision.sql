ALTER TABLE "budget_period_allocations" DROP CONSTRAINT IF EXISTS "chk_bpa_percentage_bps_range";--> statement-breakpoint
ALTER TABLE "budget_template_items" DROP CONSTRAINT IF EXISTS "chk_bti_percentage_bps_range";--> statement-breakpoint
ALTER TABLE "budget_period_allocations" ALTER COLUMN "percentage_bps" SET DATA TYPE integer;--> statement-breakpoint
ALTER TABLE "budget_template_items" ALTER COLUMN "percentage_bps" SET DATA TYPE integer;--> statement-breakpoint
UPDATE "budget_period_allocations" SET "percentage_bps" = "percentage_bps" * 10000 WHERE "percentage_bps" <= 10000;--> statement-breakpoint
UPDATE "budget_template_items" SET "percentage_bps" = "percentage_bps" * 10000 WHERE "percentage_bps" <= 10000;--> statement-breakpoint
ALTER TABLE "budget_period_allocations" ADD CONSTRAINT "chk_bpa_percentage_bps_range" CHECK ("budget_period_allocations"."percentage_bps" > 0 AND "budget_period_allocations"."percentage_bps" <= 100000000);--> statement-breakpoint
ALTER TABLE "budget_template_items" ADD CONSTRAINT "chk_bti_percentage_bps_range" CHECK ("budget_template_items"."percentage_bps" > 0 AND "budget_template_items"."percentage_bps" <= 100000000);
