export const ACCENT_COLOR_COOKIE = "app-color";

export const ACCENT_COLOR_KEYS = [
  "blue",
  "green",
  "cyan",
  "indigo",
  "purple",
  "yellow",
  "orange",
  "red",
  "pink",
] as const;

export type AccentColor = (typeof ACCENT_COLOR_KEYS)[number];

export const DEFAULT_ACCENT_COLOR: AccentColor = "blue";

const ACCENT_COLOR_SET = new Set<string>(ACCENT_COLOR_KEYS);

export function isAccentColor(
  value: string | undefined | null,
): value is AccentColor {
  return typeof value === "string" && ACCENT_COLOR_SET.has(value);
}

interface ColorConfig {
  key: AccentColor;
  label: string;
  previewClass: string;
}

export const ACCENT_COLORS: ColorConfig[] = [
  {
    key: "blue",
    label: "Blue",
    previewClass: "bg-[oklch(0.488_0.243_264.376)]",
  },
  {
    key: "green",
    label: "Green",
    previewClass: "bg-[oklch(0.5_0.171_149.214)]",
  },
  {
    key: "cyan",
    label: "Cyan",
    previewClass: "bg-[oklch(0.705_0.133_214.346)]",
  },
  {
    key: "indigo",
    label: "Indigo",
    previewClass: "bg-[oklch(0.511_0.262_276.966)]",
  },
  {
    key: "purple",
    label: "Purple",
    previewClass: "bg-[oklch(0.558_0.288_292.717)]",
  },
  {
    key: "yellow",
    label: "Yellow",
    previewClass: "bg-[oklch(0.795_0.184_89.777)]",
  },
  {
    key: "orange",
    label: "Orange",
    previewClass: "bg-[oklch(0.646_0.222_41.116)]",
  },
  {
    key: "red",
    label: "Red",
    previewClass: "bg-[oklch(0.637_0.237_25.331)]",
  },
  {
    key: "pink",
    label: "Pink",
    previewClass: "bg-[oklch(0.645_0.246_346.816)]",
  },
];

export const ACCENT_COLORS_VALUES: Record<AccentColor, string> = {
  blue: "oklch(0.488 0.243 264.376)",
  green: "oklch(0.5 0.171 149.214)",
  cyan: "oklch(0.705 0.133 214.346)",
  indigo: "oklch(0.511 0.262 276.966)",
  purple: "oklch(0.558 0.288 292.717)",
  yellow: "oklch(0.795 0.184 89.777)",
  orange: "oklch(0.646 0.222 41.116)",
  red: "oklch(0.637 0.237 25.331)",
  pink: "oklch(0.645 0.246 346.816)",
};

function getAccentColorScript(): string {
  const allowed = JSON.stringify(ACCENT_COLOR_KEYS);
  return `(function(){try{var a=${allowed};var m=document.cookie.match(/(?:^|; )${ACCENT_COLOR_COOKIE}=([^;]*)/);var c=m?decodeURIComponent(m[1]):localStorage.getItem("${ACCENT_COLOR_COOKIE}");if(c&&a.indexOf(c)!==-1){document.documentElement.setAttribute("data-color",c)}}catch(e){}})()`;
}

export function getAccentColorScriptProps() {
  return {
    suppressHydrationWarning: true as const,
    dangerouslySetInnerHTML: { __html: getAccentColorScript() },
  };
}
