import { months } from "$lib/config/months";
import type { MonthValue } from "$lib/types/calendar-month";

// The one question the MCP panel offers to copy. It is answered by the server's
// `add_working_days` tool. The month and year are the ones selected in the header.
export function mcpQuestionForMonth(month: MonthValue, year: number): string {
  const label = months.find((m) => m.value === month)?.label ?? month;
  return `Welches Datum ist der 10. Werktag im ${label} ${year}?`;
}
