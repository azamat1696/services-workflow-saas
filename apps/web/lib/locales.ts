export const LOCALES = ["tr", "en"] as const;

export type Locale = (typeof LOCALES)[number];

export function isLocale(value: string): value is Locale {
  return value === "tr" || value === "en";
}
