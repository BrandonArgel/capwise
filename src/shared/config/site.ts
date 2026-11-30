import type { Metadata } from "next";
import { type Locale, routing } from "@/shared/i18n/routing";

export const SITE_NAME = "Capwise";

export const DEFAULT_SITE_URL = "https://capwise.brandonargel.com";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL ?? DEFAULT_SITE_URL
).replace(/\/+$/, "");

export const DEFAULT_OG_IMAGE = "/og-image.png";
export const DEFAULT_OG_IMAGE_WIDTH = 1200;
export const DEFAULT_OG_IMAGE_HEIGHT = 630;

export const PUBLIC_SEO_PATHS = ["", "/terms", "/privacy"] as const;
export type PublicSeoPath = (typeof PUBLIC_SEO_PATHS)[number];

export function buildLocalizedPath(
  locale: Locale,
  path: PublicSeoPath | string = "",
): string {
  return `/${locale}${path}`;
}

export function buildLocalizedUrl(
  locale: Locale,
  path: PublicSeoPath | string = "",
): string {
  return `${SITE_URL}${buildLocalizedPath(locale, path)}`;
}

export function buildHreflangAlternates(
  path: PublicSeoPath | string = "",
): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const locale of routing.locales) {
    languages[locale] = buildLocalizedUrl(locale, path);
  }
  languages["x-default"] = buildLocalizedUrl(routing.defaultLocale, path);
  return languages;
}

export function toOpenGraphLocale(locale: Locale): string {
  return locale.replace("-", "_");
}

export function getAlternateOpenGraphLocales(locale: Locale): string[] {
  return routing.locales
    .filter((candidate) => candidate !== locale)
    .map((candidate) => toOpenGraphLocale(candidate));
}

export function buildPublicPageMetadata({
  locale,
  path,
  title,
  description,
  ogAlt,
  absoluteTitle = false,
}: {
  locale: Locale;
  path: PublicSeoPath;
  title: string;
  description: string;
  ogAlt: string;
  absoluteTitle?: boolean;
}): Metadata {
  const url = buildLocalizedUrl(locale, path);
  const fullTitle = absoluteTitle ? title : `${title} | ${SITE_NAME}`;

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: {
      canonical: url,
      languages: buildHreflangAlternates(path),
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: toOpenGraphLocale(locale),
      alternateLocale: getAlternateOpenGraphLocales(locale),
      url,
      title: fullTitle,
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
      title: fullTitle,
      description,
      images: [
        {
          url: DEFAULT_OG_IMAGE,
          alt: ogAlt,
        },
      ],
    },
  };
}
