import { ArrowLeftIcon, LandmarkIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type * as React from "react";
import { Link } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/i18n/routing";
import { Separator } from "@/shared/ui/separator";

interface LegalPageShellProps {
  locale: Locale;
  isAuthenticated: boolean;
  children: React.ReactNode;
}

export async function LegalPageShell({
  locale,
  isAuthenticated,
  children,
}: LegalPageShellProps) {
  const t = await getTranslations({
    locale,
    namespace: "pages.landing.footer",
  });

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <LandmarkIcon className="size-4" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold tracking-tight text-foreground">
              Capwise
            </span>
          </Link>

          <Link
            href={isAuthenticated ? "/dashboard" : "/"}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeftIcon
              className="size-4 rtl:rotate-180"
              aria-hidden="true"
            />
            <span>
              {isAuthenticated ? t("backToDashboard") : t("backToHome")}
            </span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 text-start sm:px-6 sm:py-16">
        {children}
      </main>

      <footer className="border-t border-border bg-background">
        <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-xs text-muted-foreground">{t("copyright")}</p>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <Link
              href="/terms"
              className="transition-colors hover:text-foreground"
            >
              {t("terms")}
            </Link>
            <Separator orientation="vertical" className="h-3" />
            <Link
              href="/privacy"
              className="transition-colors hover:text-foreground"
            >
              {t("privacy")}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
