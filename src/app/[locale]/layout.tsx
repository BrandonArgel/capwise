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
import {
  buildHreflangAlternates,
  buildLocalizedUrl,
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_HEIGHT,
  DEFAULT_OG_IMAGE_WIDTH,
  getAlternateOpenGraphLocales,
  SITE_NAME,
  SITE_URL,
  toOpenGraphLocale,
} from "@/shared/config/site";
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

  const t = await getTranslations({ locale, namespace: "pages.seo" });
  const title = t("defaultTitle");
  const description = t("defaultDescription");
  const keywords = t("keywords")
    .split(",")
    .map((keyword) => keyword.trim())
    .filter(Boolean);
  const ogAlt = t("ogAlt");
  const canonicalUrl = buildLocalizedUrl(locale);

  return {
    metadataBase: new URL(SITE_URL),
    applicationName: SITE_NAME,
    title: {
      default: title,
      template: `%s | ${SITE_NAME}`,
    },
    description,
    keywords,
    alternates: {
      canonical: canonicalUrl,
      languages: buildHreflangAlternates(),
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: toOpenGraphLocale(locale),
      alternateLocale: getAlternateOpenGraphLocales(locale),
      url: canonicalUrl,
      title,
      description,
      images: [
        {
          url: DEFAULT_OG_IMAGE,
          width: DEFAULT_OG_IMAGE_WIDTH,
          height: DEFAULT_OG_IMAGE_HEIGHT,
          alt: ogAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [
        {
          url: DEFAULT_OG_IMAGE,
          alt: ogAlt,
        },
      ],
    },
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
        { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      ],
      apple: [
        { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      ],
    },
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
