import { getThemeScriptProps } from "@teispace/next-themes/server";
import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  getMessages,
  getTimeZone,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import {
  DEFAULT_ACCENT_COLOR,
  getAccentColorScriptProps,
} from "@/shared/config/colors";
import { getDirection } from "@/shared/i18n/direction";
import { routing } from "@/shared/i18n/routing";
import { AppProvider } from "@/shared/providers/app-provider";
import "../globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta-sans",
  display: "swap",
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({ locale, namespace: "pages.metadata" });

  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function RootLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const direction = getDirection(locale);
  const [messages, timeZone] = await Promise.all([
    getMessages(),
    getTimeZone(),
  ]);

  return (
    <html
      lang={locale}
      dir={direction}
      data-color={DEFAULT_ACCENT_COLOR}
      suppressHydrationWarning
      className={`${plusJakarta.variable} h-full scroll-smooth antialiased`}
    >
      <head>
        <script
          {...getThemeScriptProps({
            attribute: "class",
            defaultTheme: "system",
            enableSystem: true,
            disableTransitionOnChange: true,
          })}
        />
        <script {...getAccentColorScriptProps()} />
      </head>
      <body>
        <AppProvider
          appColor={DEFAULT_ACCENT_COLOR}
          messages={messages}
          locale={locale}
          timeZone={timeZone}
          isAuthenticated={false}
        >
          {children}
        </AppProvider>
      </body>
    </html>
  );
}
