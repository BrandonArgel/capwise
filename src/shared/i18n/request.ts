import type { AbstractIntlMessages } from "next-intl";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { formats } from "./formats";
import { getLocaleMetadata, type MessageLocaleKey } from "./locales";
import { routing } from "./routing";

const MESSAGE_LOADERS: Record<
  MessageLocaleKey,
  () => Promise<{ default: AbstractIntlMessages }>
> = {
  en: () => import("@/messages/en.json"),
  es: () => import("@/messages/es.json"),
  "zh-CN": () => import("@/messages/zh-CN.json"),
  "zh-TW": () => import("@/messages/zh-TW.json"),
  fr: () => import("@/messages/fr.json"),
  ar: () => import("@/messages/ar.json"),
  pt: () => import("@/messages/pt.json"),
  hi: () => import("@/messages/hi.json"),
  bn: () => import("@/messages/bn.json"),
  ru: () => import("@/messages/ru.json"),
  it: () => import("@/messages/it.json"),
  ja: () => import("@/messages/ja.json"),
};

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;

  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  const { messagesKey } = getLocaleMetadata(locale);
  const messages = (await MESSAGE_LOADERS[messagesKey]()).default;

  return {
    locale,
    messages,
    formats,
    timeZone: "UTC",
  };
});
