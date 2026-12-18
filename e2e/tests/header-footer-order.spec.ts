import { expect, test } from "../fixtures/test-fixtures";

// Uniform header and footer order across the Hochfrequenz apps.

test("Abmelden is the last element of the calendar header", async ({
  page,
}) => {
  // The calendar data is not what is tested here.
  await page.route("**/api/**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "[]" }),
  );
  await page.goto("/fristenkalender/");
  const header = page.locator("header");
  const logout = header.getByRole("button", { name: "Abmelden" });
  await expect(logout).toBeVisible();
  await expect(logout).toHaveAttribute("title", "Abmelden");
  // Nothing interactive follows it in DOM order, so the tab order matches.
  const lastInteractive = header
    .locator("a, button, select, input, [tabindex]")
    .last();
  await expect(lastInteractive).toHaveAttribute("aria-label", "Abmelden");
  // And nothing sits to its right visually.
  const box = (await logout.boundingBox())!;
  const rights = await header
    .locator("a, button, select, input")
    .evaluateAll((els) =>
      els
        .map((e) => e.getBoundingClientRect())
        .filter((r) => r.width > 0)
        .map((r) => r.right),
    );
  expect(rights.length).toBeGreaterThan(3);
  for (const right of rights) {
    expect(right).toBeLessThanOrEqual(box.x + box.width + 1);
  }
  // Nothing at all sits right of or after it, not even plain text such as a
  // user name or a badge. Collapsed parts (the closed MCP popover) have no size.
  const offenders = await logout.evaluate((button) => {
    const header = button.closest("header")!;
    const logoutRect = button.getBoundingClientRect();
    return Array.from(header.querySelectorAll("*"))
      .filter((el) => !el.contains(button) && !button.contains(el))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return (
          r.width > 0 &&
          r.height > 0 &&
          getComputedStyle(el).visibility !== "hidden"
        );
      })
      .filter(
        (el) =>
          el.getBoundingClientRect().right > logoutRect.right + 0.5 ||
          Boolean(
            button.compareDocumentPosition(el) &
            Node.DOCUMENT_POSITION_FOLLOWING,
          ),
      )
      .map((el) => el.outerHTML.slice(0, 80));
  });
  expect(offenders).toEqual([]);
});

test("the right group reads Download, MCP, Abmelden, in DOM and visual order", async ({
  page,
}) => {
  await page.route("**/api/**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "[]" }),
  );
  await page.goto("/fristenkalender/");
  const header = page.locator("header");
  const download = header.getByRole("button", {
    name: "Download Jahreskalender ICS",
  });
  const mcp = header.getByRole("button", { name: "Mit KI-Agent verbinden" });
  const logout = header.getByRole("button", { name: "Abmelden" });
  await expect(download).toBeVisible();
  await expect(mcp).toBeVisible();
  await expect(logout).toBeVisible();
  // DOM order: Download, MCP, Abmelden.
  const names = await header
    .locator("button")
    .evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  const order = names.filter((n) =>
    [
      "Download Jahreskalender ICS",
      "Mit KI-Agent verbinden",
      "Abmelden",
    ].includes(n ?? ""),
  );
  expect(order).toEqual([
    "Download Jahreskalender ICS",
    "Mit KI-Agent verbinden",
    "Abmelden",
  ]);
  // Visual order: each one starts where the previous one ends or later.
  const d = (await download.boundingBox())!;
  const m = (await mcp.boundingBox())!;
  const l = (await logout.boundingBox())!;
  expect(m.x).toBeGreaterThanOrEqual(d.x + d.width);
  expect(l.x).toBeGreaterThanOrEqual(m.x + m.width);
});

test("the logout button shows the word Abmelden on a wide screen", async ({
  page,
}) => {
  // The btnwords breakpoint is 92rem = 1472 px; below it only the icon shows.
  await page.setViewportSize({ width: 1500, height: 800 });
  await page.route("**/api/**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "[]" }),
  );
  await page.goto("/fristenkalender/");
  const logout = page.locator("header").getByRole("button", {
    name: "Abmelden",
  });
  await expect(logout).toBeVisible();
  // innerText covers only what is rendered, not aria-label or title.
  expect(
    (await logout.evaluate((b) => (b as HTMLElement).innerText)).trim(),
  ).toBe("Abmelden");
});

test("Impressum is the last link of the footer line", async ({ page }) => {
  // With a website ID (what docker/entrypoint.sh renders into /config.js), the footer
  // shows the Reichweitenmessung link.
  await page.addInitScript(() => {
    window.__APP_CONFIG__ = {
      umamiWebsiteId: "00000000-0000-4000-8000-000000000000",
    };
  });
  await page.route("https://analytics.hochfrequenz.app/**", (route) =>
    route.fulfill({ contentType: "application/javascript", body: "" }),
  );
  await page.goto("/");
  const links = page.locator("footer p a");
  await expect(
    page.locator("footer a", { hasText: "Reichweitenmessung" }),
  ).toBeVisible();
  await expect(links.last()).toHaveText("Impressum");
  const texts = (await links.allTextContents()).map((t) => t.trim());
  expect(texts.slice(-6)).toEqual([
    "API",
    "MCP",
    "GitHub",
    "Datenschutz",
    "Reichweitenmessung",
    "Impressum",
  ]);
});

test("without a website ID the footer line has no Reichweitenmessung link", async ({
  page,
}) => {
  // static/config.js — the fallback served here — sets no umamiWebsiteId.
  await page.goto("/");
  const links = page.locator("footer p a");
  await expect(links.last()).toHaveText("Impressum");
  await expect(page.getByText("Loading...")).toHaveCount(0);
  const texts = (await links.allTextContents()).map((t) => t.trim());
  expect(texts.slice(-5)).toEqual([
    "API",
    "MCP",
    "GitHub",
    "Datenschutz",
    "Impressum",
  ]);
});
