import { expect, test } from "../fixtures/test-fixtures";

const pill = (page: import("@playwright/test").Page) =>
  page.locator("footer a", { hasText: "MaKo-Prozesse" });

test("MaKo-Prozesse pill is shown", async ({ page }) => {
  await page.goto("/fristenkalender/?monat=januar");

  await expect(pill(page)).toBeVisible();
  await expect(pill(page)).toHaveAttribute(
    "href",
    "https://mako-prozesse.hochfrequenz.app",
  );
});
