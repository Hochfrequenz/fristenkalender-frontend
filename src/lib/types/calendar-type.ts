export type TypeValue = "ALL" | "GELI" | "KOV" | "MABIS";

type TypeName = {
  value: TypeValue;
  label: string;
};

export const typeNames: TypeName[] = [
  { value: "ALL", label: "alle" },
  { value: "GELI", label: "GeLi Gas" },
  { value: "KOV", label: "KoV" },
  { value: "MABIS", label: "MaBiS" },
] as const;

/**
 * Topic names as they appear in the `netzzugangsthemen` query parameter of /fristenkalender/.
 * Also the value allowlist for that parameter in the Umami reach measurement
 * (src/lib/analytics/umami.ts).
 */
export const typeNameMap: Readonly<Record<TypeValue, string>> = {
  ALL: "alle",
  GELI: "geli-gas",
  KOV: "kov",
  MABIS: "mabis",
};
