import { useTranslations } from "next-intl";
import { Link } from "@/shared/i18n/navigation";

export default function NotFoundPage() {
  const t = useTranslations("pages.notFound");

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-6 py-16 text-foreground">
      <div className="flex w-full max-w-md flex-col items-start gap-4 text-start">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
        <Link
          href="/"
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          {t("backHome")}
        </Link>
      </div>
    </main>
  );
}
