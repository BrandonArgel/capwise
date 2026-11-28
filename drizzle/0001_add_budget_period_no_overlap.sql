-- Custom SQL migration file, put your code below! --
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "budget_periods"
ADD CONSTRAINT "excl_budget_periods_no_overlap"
EXCLUDE USING gist (
  "user_id" WITH =,
  daterange("start_date", "end_date", '[]') WITH &&
);