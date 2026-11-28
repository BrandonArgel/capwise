import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { BudgetEditor } from "@/features/budget-periods/components/budget-editor";
import { getBudgetEditorData } from "@/features/budget-periods/server/queries/get-budget-editor-data";
import { getServerAuthState } from "@/shared/auth/session";
import { type Locale, routing } from "@/shared/i18n/routing";
import { Card } from "@/shared/ui/card";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/budgets">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({
    locale,
    namespace: "features.budgetPeriods.budgetsPage.metadata",
  });

  return {
    title: t("title"),
    description: t("description"),
  };
}

function BudgetsSkeleton() {
  return (
    <div className="flex w-full animate-pulse flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="h-5 w-40 rounded-full bg-muted" />
        <div className="h-8 w-56 rounded-md bg-muted" />
        <div className="h-4 w-80 rounded-md bg-muted" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="h-96 lg:col-span-5" />
        <Card className="h-96 lg:col-span-7" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="h-48" />
        <Card className="h-48" />
        <Card className="h-48" />
      </div>
    </div>
  );
}

async function BudgetsContent({ locale }: { locale: Locale }) {
  const { user } = await getServerAuthState();
  if (!user) {
    return null;
  }

  const editorData = await getBudgetEditorData(user.id);
  if (!editorData) {
    return null;
  }

  return <BudgetEditor locale={locale} initialData={editorData} />;
}

export default async function BudgetsPage({
  params,
}: PageProps<"/[locale]/budgets">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  return (
    <Suspense fallback={<BudgetsSkeleton />}>
      <BudgetsContent locale={locale} />
    </Suspense>
  );
}
