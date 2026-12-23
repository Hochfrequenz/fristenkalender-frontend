import { months } from "#lib/config/months.ts";
import type { MonthValue } from "#lib/types/calendar-month.ts";

// The one question the MCP panel offers to copy. It is answered by the server's
// `add_working_days` tool. The month and year are the ones selected in the header.
export function mcpQuestionForMonth(month: MonthValue, year: number): string {
  const label = months.find((m) => m.value === month)?.label ?? month;
  return `Welches Datum ist der 10. Werktag im ${label} ${year}?`;
}

// The other two example questions of the info page, next to the first one.
export const MCP_EXAMPLE_QUESTIONS: readonly string[] = [
  mcpQuestionForMonth("01", 2027),
  "Ist der 24.12.2026 ein Werktag?",
  "Welche Fristen gibt es im Januar 2027?",
];
