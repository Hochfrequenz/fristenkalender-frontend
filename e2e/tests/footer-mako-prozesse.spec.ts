import { expect, test } from "../fixtures/test-fixtures";

// Date gate for the MaKo-Prozesse pill (it goes live on 2026-12-18).
// These tests can be deleted together with the gate after 2026-12-18.
const pill = (page: import("@playwright/test").Page) =>
  page.locator("footer a", { hasText: "MaKo-Prozesse" });

test("MaKo-Prozesse pill is hidden just before 2026-12-18 Berlin time", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-17T23:59:59+01:00"));
  await page.goto("/fristenkalender/?monat=januar");

  await expect(
    page.locator("footer a", { hasText: "Entscheidungsbaumdiagramme" }),
  ).toBeVisible();
  await expect(pill(page)).toHaveCount(0);
});

test("MaKo-Prozesse pill is shown from 2026-12-18 Berlin time on", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-18T00:00:00+01:00"));
  await page.goto("/fristenkalender/?monat=januar");

  await expect(pill(page)).toBeVisible();
  await expect(pill(page)).toHaveAttribute(
    "href",
    "https://mako-prozesse.hochfrequenz.app",
  );
});
