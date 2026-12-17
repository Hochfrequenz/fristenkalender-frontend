import type { Page } from "@playwright/test";

import { expect, test } from "../fixtures/test-fixtures";

const TRACKER = "https://analytics.hochfrequenz.app/script.js";
const trackerScript = (page: Page) => page.locator(`script[src="${TRACKER}"]`);

test.beforeEach(async ({ page }) => {
  // Never reach the real analytics server from a test run.
  await page.route("https://analytics.hochfrequenz.app/**", (route) =>
    route.fulfill({ contentType: "application/javascript", body: "" }),
  );
});

test("opt-out page is reachable directly and toggles the opt-out flag", async ({
  page,
}) => {
  await page.goto("/reichweitenmessung/");

  await expect(
    page.getByRole("heading", { name: "Reichweitenmessung", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Datenschutzerklärung" }),
  ).toHaveAttribute("href", "https://www.hochfrequenz.de/datenschutz/");

  const status = page.getByTestId("opt-out-status");
  const toggle = page.getByTestId("opt-out-toggle");
  await expect(status).toContainText("aktiv");

  await toggle.click();
  await expect(status).toContainText("deaktiviert");
  expect(
    await page.evaluate(() => window.localStorage.getItem("umami.disabled")),
  ).toBe("1");

  // Survives a reload, then switches back on.
  await page.reload();
  await expect(status).toContainText("deaktiviert");
  await toggle.click();
  await expect(status).toContainText("aktiv");
  expect(
    await page.evaluate(() => window.localStorage.getItem("umami.disabled")),
  ).toBeNull();
});

test("footer links to the opt-out page", async ({ page }) => {
  await page.goto("/fristenkalender/?monat=januar");

  await expect(
    page.locator("footer a", { hasText: "Reichweitenmessung" }),
  ).toHaveAttribute("href", "/reichweitenmessung/");
});

test("tracker is not loaded without a website ID", async ({ page }) => {
  // static/config.js — the fallback served here — sets no umamiWebsiteId.
  await page.goto("/fristenkalender/?monat=januar");
  // The footer appears once the app has booted, i.e. after initUmami() has run.
  await expect(
    page.locator("footer a", { hasText: "Reichweitenmessung" }),
  ).toBeVisible();

  await expect(trackerScript(page)).toHaveCount(0);
});

test("tracker is loaded with the runtime website ID", async ({ page }) => {
  // What docker/entrypoint.sh renders into /config.js when APP_UMAMI_WEBSITE_ID is set.
  await page.addInitScript(() => {
    window.__APP_CONFIG__ = { umamiWebsiteId: "e2e-website-id" };
  });
  await page.goto("/fristenkalender/?monat=januar");

  await expect(trackerScript(page)).toHaveCount(1);
  await expect(trackerScript(page)).toHaveAttribute(
    "data-website-id",
    "e2e-website-id",
  );
  await expect(trackerScript(page)).toHaveAttribute(
    "data-before-send",
    "umamiBeforeSend",
  );
  expect(
    await page.evaluate(() => typeof window.umamiBeforeSend === "function"),
  ).toBe(true);
});
