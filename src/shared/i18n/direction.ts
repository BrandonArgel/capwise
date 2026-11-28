export type Direction = "ltr" | "rtl";

const RTL_LANGUAGE_PREFIXES = new Set(["ar", "he", "fa", "ur"]);

export function getDirection(locale: string): Direction {
  const prefix = locale.split("-")[0]?.toLowerCase() ?? "";
  return RTL_LANGUAGE_PREFIXES.has(prefix) ? "rtl" : "ltr";
}
