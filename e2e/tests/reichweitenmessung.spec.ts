import type { Page } from "@playwright/test";

import { expect, test } from "../fixtures/test-fixtures";

const TRACKER = "https://analytics.hochfrequenz.app/script.js";
const trackerScript = (page: Page) => page.locator(`script[src="${TRACKER}"]`);
const footerLink = (page: Page) =>
  page.locator("footer a", { hasText: "Reichweitenmessung" });

/** What docker/entrypoint.sh renders into /config.js when APP_UMAMI_WEBSITE_ID is set. */
async function configureWebsiteId(page: Page) {
  // static/config.js — the fallback served here — keeps an existing __APP_CONFIG__.
  await page.addInitScript(() => {
    window.__APP_CONFIG__ = {
      umamiWebsiteId: "00000000-0000-4000-8000-000000000000",
    };
  });
}

/** Resolves once the app has booted, i.e. after initUmami() and the footer's onMount have run. */
async function waitForBoot(page: Page) {
  await expect(
    page.locator("footer a", { hasText: "Impressum" }),
  ).toBeVisible();
  await expect(page.getByText("Loading...")).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  // Never reach the real analytics server from a test run.
  await page.route("https://analytics.hochfrequenz.app/**", (route) =>
    route.fulfill({ contentType: "application/javascript", body: "" }),
  );
});

test.describe("with a website ID", () => {
  test.beforeEach(async ({ page }) => {
    await configureWebsiteId(page);
  });

  test("opt-out page is reachable directly and toggles the opt-out flag", async ({
    page,
  }) => {
    await page.goto("/reichweitenmessung/");

    await expect(page).toHaveURL("/reichweitenmessung/");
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

    await expect(footerLink(page)).toHaveAttribute(
      "href",
      "/reichweitenmessung/",
    );
  });

  test("tracker is loaded with the runtime website ID", async ({ page }) => {
    await page.goto("/fristenkalender/?monat=januar");

    await expect(trackerScript(page)).toHaveCount(1);
    await expect(trackerScript(page)).toHaveAttribute(
      "data-website-id",
      "00000000-0000-4000-8000-000000000000",
    );
    await expect(trackerScript(page)).toHaveAttribute(
      "data-before-send",
      "umamiBeforeSend",
    );
    expect(
      await page.evaluate(() => typeof window.umamiBeforeSend === "function"),
    ).toBe(true);
  });
  test("hook in the built bundle keeps known pages and hides unknown ones", async ({
    page,
  }) => {
    await page.goto("/fristenkalender/?monat=januar");
    await expect(trackerScript(page)).toHaveCount(1);

    const result = await page.evaluate(() => {
      const send = window.umamiBeforeSend!;
      const origin = window.location.origin;
      return [
        send("event", {
          url: `${origin}/werktage/?jahr=2026&code=x`,
          referrer: "https://www.google.com/search?q=x",
        }),
        send("event", { url: `${origin}/kunde/51238696781/` }),
      ];
    });

    expect(result[0]).toMatchObject({
      url: expect.stringMatching(/\/werktage\/\?jahr=2026$/),
      referrer: "https://www.google.com",
    });
    expect(result[1]).toMatchObject({
      url: expect.stringMatching(/:\d+\/404\/$/),
    });
  });

  test("tracker is not loaded after opting out", async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem("umami.disabled", "1");
    });
    await page.goto("/fristenkalender/?monat=januar");
    await waitForBoot(page);

    await expect(trackerScript(page)).toHaveCount(0);
  });
});

test.describe("without a website ID", () => {
  // static/config.js — the fallback served here — sets no umamiWebsiteId.

  test("tracker is not loaded", async ({ page }) => {
    await page.goto("/fristenkalender/?monat=januar");
    await waitForBoot(page);

    await expect(trackerScript(page)).toHaveCount(0);
  });

  test("footer has no Reichweitenmessung link", async ({ page }) => {
    await page.goto("/fristenkalender/?monat=januar");
    await waitForBoot(page);

    await expect(footerLink(page)).toHaveCount(0);
  });

  test("opt-out page redirects to the start page without showing its content", async ({
    page,
  }) => {
    // Records whether the page content ever reached the DOM, even for a single frame.
    await page.addInitScript(() => {
      const w = window as unknown as { sawOptOutContent?: boolean };
      new MutationObserver(() => {
        const headings = Array.from(document.querySelectorAll("h1"));
        if (
          document.querySelector("[data-testid='opt-out-status']") ||
          headings.some((h) => h.textContent?.includes("Reichweitenmessung"))
        ) {
          w.sawOptOutContent = true;
        }
      }).observe(document, { childList: true, subtree: true });
    });

    await page.goto("/reichweitenmessung/");

    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", { name: "Digitaler Fristenkalender" }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { sawOptOutContent?: boolean })
            .sawOptOutContent ?? false,
      ),
    ).toBe(false);
  });
});
