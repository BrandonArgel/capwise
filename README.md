# Personal Finance — Low-Friction Percentage Budgeting App

A full-stack personal finance web app focused on **low friction**, percentage-based budgeting (e.g., 50/30/20, 70/20/10, 60/20/10/10), **guilt-free budgeting**, credit cards with **interest-free periods (IFP)**, and **sinking funds**.

## Main Stack

- **Runtime and package manager:** Bun
- **Framework:** Next.js (App Router) + strict TypeScript
- **Database and ORM:** PostgreSQL (Neon) + Drizzle ORM
- **Authentication:** Better Auth (`bearer()` enabled for future clients on Expo/mobile)
- **Internationalization and formatting:** `next-intl` + currency formatting according to ISO 4217 (`Intl.NumberFormat`)
- **UI and themes:** Shadcn (`react-aria` for RTL/LTR support) + `@teispace/next-themes`
- **Charts:** `BudgetWheel.tsx` in `<svg>` for the interactive percentage wheel; Shadcn Charts / Recharts for read-only analytical charts
- **Environment variables:** `@t3-oss/env-nextjs`
- **Testing:** To be defined (e.g., Vitest / Playwright)

## Project Structure

- `src/app/[locale]/(auth)` — Login and registration
- `src/app/[locale]/(onboarding)` — Initial setup (language, currency, cycle, accounts, and percentages)
- `src/app/[locale]/(app)` — `dashboard`, `transactions`, `cards`, `funds`, `budget`, `settings`
- `src/app/api/v1/[...route]` — Thin HTTP endpoints shared with future clients (web/mobile)
- `src/features/*` — Pure domain, Zod schemas, use cases (`db.transaction`), queries, and components per module
- `src/shared/*` — Drizzle client, Better Auth, `next-intl` + ISO 4217 map, environment validation (`env.ts`), and shared UI

## Getting Started

1. Install dependencies with Bun:
   ```bash
   bun install
   ```
2. Configure environment variables (validated with @t3-oss/env-nextjs).
3. Generate and apply migrations of Drizzle in PostgreSQL (Neon):
   ```bash
   bunx drizzle-kit generate
   bunx drizzle-kit migrate
   ```
4. Start the development server:
   ```bash
   bun dev
   ```
