import type { AbstractIntlMessages } from "next-intl";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { formats } from "./formats";
import { routing } from "./routing";

const MESSAGE_LOADERS: Record<
  string,
  () => Promise<{ default: AbstractIntlMessages }>
> = {
  en: () => import("@/messages/en.json"),
  es: () => import("@/messages/es.json"),
  ar: () => import("@/messages/ar.json"),
};

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;

  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  const languagePrefix = locale.split("-")[0]?.toLowerCase() ?? "en";
  const loadMessages = MESSAGE_LOADERS[languagePrefix] ?? MESSAGE_LOADERS.en;
  const messages = (await loadMessages()).default;

  return {
    locale,
    messages,
    formats,
    timeZone: "UTC",
  };
});
