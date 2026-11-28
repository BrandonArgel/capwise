<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md — Context and Operational Rules

This file defines the minimum context and mandatory invariants for working in this repository. It prioritizes simple, type-safe, and maintainable solutions over over-engineering.

## Stack and Tools

- Use **Bun** to run scripts, install packages, and execute commands (`bun`, `bunx`).
- Use **Next.js (App Router)** and strict **TypeScript** (avoid `any`; validate input at boundaries with Zod).
- Use **PostgreSQL (Neon)** with **Drizzle ORM** (`drizzle-kit generate` and `drizzle-kit migrate`).
- Use **Better Auth** for authentication and **@t3-oss/env-nextjs** to validate environment variables on the server and client.
- Use **next-intl** for languages and text direction (`LTR` / `RTL`), and **@teispace/next-themes** for light/dark/system themes.
- Use **Shadcn (the `react-aria` variant)** for accessible components compatible with `RTL`.
- **Charts:**
  - Use a custom `<svg>` (`features/budget-periods/components/BudgetWheel.tsx`) only for the interactive wheel where the user adjusts percentages or blocks.
  - Use **Shadcn Chart** out of the box for analytical charts; if a specific type does not exist, create reusable components based on **Recharts** (the foundation of Shadcn Chart).

## Rules, Skills & Workflows
- `.agents/skills/vercel-react-best-practices/SKILL.md`

## Domain and Data Invariants

1. **Money as integers (minor units):** Store amounts as `BIGINT` (cents or the currency’s smallest unit). Never use floating-point numbers (`float`/`double`) for money. Respect the decimal places for each currency according to ISO 4217 (`JPY`: 0, `MXN`/`USD`: 2, `KWD`: 3).
2. **Accounting Dates Without Time Zone Offset:** Use `DATE` (`YYYY-MM-DD`) in `occurred_on` for the expense date and `TIMESTAMPTZ` in `created_at` for auditing. Format `DATE` values with `timeZone: ‘UTC’` to avoid time zone discrepancies between the server and the client.
3. **Immutable budget history:** Separate templates (`budget_templates`) from periods (`budget_periods` with `start_date` and `end_date` + `budget_period_allocations`). Do not overwrite closed periods when editing percentages or revenue.
4. **Sinking Funds Separated from Bank Balance:** Record virtual transactions in `sinking_fund_entries` to avoid altering the actual balance of accounts in `transactions`.
5. **Credit Cards and MSI:** Calculate installments using dates derived from the card’s statement closing date (`statement_closing_day`). Calculate the balance at the statement closing date, the current cycle, and future MSI amounts on demand without relying on *cron jobs*. For early payoff (`early_payoff`), use `db.transaction()`, conditional updates (*Compare-and-Swap*), and cancel future installments without deleting the history.
6. **No double-counting:** Card payments or internal transfers are excluded from budgeted expenses; expenses from a Sinking Fund are excluded from the regular budget.
7. **Lightweight Auth and Proxy:** The proxy/middleware does not query PostgreSQL; it only handles locales and optimistic redirection of protected routes without cookies. Actual session validation occurs in layouts/endpoints, and `/api/auth/clear-session` validates `next` against a strict whitelist to prevent *Open Redirect*.

## Architectural Boundaries

- Keep business logic and ACID transactions (`db.transaction()`) in `features/<module>/server/use-cases/` and reads in `queries/`.
- Expose core mutations via Route Handlers (`/api/v1/...`) to reuse them on the web and in future mobile clients with `bearer()` in Better Auth.
- Use logical properties in styles (`ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`) instead of fixed left/right positions to support `RTL`.