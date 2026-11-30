import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { LegalPageShell } from "@/features/legal/components/legal-page-shell";
import { getSession } from "@/shared/auth/session";
import { buildPublicPageMetadata } from "@/shared/config/site";
import { Link } from "@/shared/i18n/navigation";
import { type Locale, routing } from "@/shared/i18n/routing";
import { Badge } from "@/shared/ui/badge";
import { Separator } from "@/shared/ui/separator";

const PRIVACY_SECTIONS = ["collected", "usage", "cookies", "rights"] as const;
const DELETION_STEPS = ["step1", "step2", "step3", "step4"] as const;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/privacy">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({
    locale,
    namespace: "pages.seo.privacy",
  });

  return buildPublicPageMetadata({
    locale,
    path: "/privacy",
    title: t("title"),
    description: t("description"),
    ogAlt: t("ogAlt"),
  });
}

async function PrivacyContent({
  locale,
  isAuthenticated,
}: {
  locale: Locale;
  isAuthenticated: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "pages.privacy" });

  return (
    <LegalPageShell locale={locale} isAuthenticated={isAuthenticated}>
      <article className="flex flex-col gap-8">
        <header className="flex flex-col items-start gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{t("badge")}</Badge>
            <Badge variant="outline" className="font-mono tabular-nums">
              {t("lastUpdated")}
            </Badge>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {t("title")}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t("subtitle")}
          </p>
        </header>

        <Separator />

        <div className="flex flex-col gap-6">
          {PRIVACY_SECTIONS.map((key) => (
            <section
              key={key}
              className="flex flex-col gap-2 rounded-xl border border-border bg-card p-6"
            >
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                {t(`sections.${key}.title`)}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t(`sections.${key}.body`)}
              </p>
            </section>
          ))}

          <section
            id="data-deletion"
            className="flex scroll-mt-24 flex-col gap-4 rounded-xl border border-destructive/30 bg-card p-6"
          >
            <div className="flex flex-col items-start gap-2">
              <Badge variant="outline">{t("dataDeletion.badge")}</Badge>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                {t("dataDeletion.title")}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t("dataDeletion.intro")}
              </p>
            </div>

            <ol className="list-decimal space-y-2 ps-5 text-sm leading-relaxed text-muted-foreground">
              {DELETION_STEPS.map((step) => (
                <li key={step}>{t(`dataDeletion.steps.${step}`)}</li>
              ))}
            </ol>

            <div className="pt-1">
              <Link
                href="/settings"
                className="text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                {t("dataDeletion.settingsLink")}
              </Link>
            </div>
          </section>
        </div>
      </article>
    </LegalPageShell>
  );
}

async function PrivacyWithSession({ locale }: { locale: Locale }) {
  const session = await getSession();
  return (
    <PrivacyContent locale={locale} isAuthenticated={Boolean(session?.user)} />
  );
}

export default async function PrivacyPage({
  params,
}: PageProps<"/[locale]/privacy">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  return (
    <Suspense
      fallback={<PrivacyContent locale={locale} isAuthenticated={false} />}
    >
      <PrivacyWithSession locale={locale} />
    </Suspense>
  );
}
