import type { Formats } from "next-intl";

export const formats = {
  dateTime: {
    accountingDate: {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    },
    shortDate: {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "UTC",
    },
  },
  number: {
    compact: {
      notation: "compact",
      compactDisplay: "short",
    },
    currency: {
      style: "currency",
    },
  },
} satisfies Formats;
