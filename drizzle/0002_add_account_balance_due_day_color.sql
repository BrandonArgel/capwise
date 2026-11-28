ALTER TABLE "accounts" ADD COLUMN "current_balance" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "payment_due_day" smallint;--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "color" text;--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "chk_accounts_payment_due_day" CHECK ((
        "accounts"."type" = 'credit_card'
        AND "accounts"."payment_due_day" BETWEEN 1 AND 31
      ) OR (
        "accounts"."type" <> 'credit_card'
        AND "accounts"."payment_due_day" IS NULL
      ));--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "chk_accounts_balance_sign" CHECK ((
        "accounts"."type" = 'credit_card'
        AND "accounts"."current_balance" <= 0
      ) OR (
        "accounts"."type" <> 'credit_card'
        AND "accounts"."current_balance" >= 0
      ));