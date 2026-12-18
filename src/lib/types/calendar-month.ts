export type MonthValue =
  | "01"
  | "02"
  | "03"
  | "04"
  | "05"
  | "06"
  | "07"
  | "08"
  | "09"
  | "10"
  | "11"
  | "12";

/**
 * Month names as they appear in the `monat` query parameter of /fristenkalender/. Also the
 * value allowlist for that parameter in the Umami reach measurement (src/lib/analytics/umami.ts).
 */
export const monthNameMap: Readonly<Record<MonthValue, string>> = {
  "01": "januar",
  "02": "februar",
  "03": "märz",
  "04": "april",
  "05": "mai",
  "06": "juni",
  "07": "juli",
  "08": "august",
  "09": "september",
  "10": "oktober",
  "11": "november",
  "12": "dezember",
};
