import type { MetadataRoute } from "next";
import {
  buildHreflangAlternates,
  buildLocalizedUrl,
  PUBLIC_SEO_PATHS,
} from "@/shared/config/site";
import { routing } from "@/shared/i18n/routing";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const entries: MetadataRoute.Sitemap = [];

  for (const path of PUBLIC_SEO_PATHS) {
    const alternates = {
      languages: buildHreflangAlternates(path),
    };
    const isLanding = path === "";

    for (const locale of routing.locales) {
      entries.push({
        url: buildLocalizedUrl(locale, path),
        lastModified,
        changeFrequency: isLanding ? "weekly" : "yearly",
        priority: isLanding ? 1.0 : 0.3,
        alternates,
      });
    }
  }

  return entries;
}
