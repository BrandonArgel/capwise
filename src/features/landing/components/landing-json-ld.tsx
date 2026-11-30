import {
  buildLocalizedUrl,
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_URL,
} from "@/shared/config/site";
import type { Locale } from "@/shared/i18n/routing";

interface LandingJsonLdProps {
  locale: Locale;
  description: string;
}

export function LandingJsonLd({ locale, description }: LandingJsonLdProps) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web",
    url: buildLocalizedUrl(locale),
    inLanguage: locale,
    description,
    image: `${SITE_URL}${DEFAULT_OG_IMAGE}`,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };

  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: Static JSON-LD serialized with '<' escaped per Next.js SEO guide
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
      }}
    />
  );
}
