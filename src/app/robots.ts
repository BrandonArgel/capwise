import type { MetadataRoute } from "next";
import { SITE_URL } from "@/shared/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/*/dashboard",
        "/*/accounts",
        "/*/budgets",
        "/*/debts",
        "/*/installments",
        "/*/sinking-funds",
        "/*/settings",
        "/*/onboarding",
        "/*/login",
        "/*/register",
        "/*/forgot-password",
        "/*/reset-password",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
