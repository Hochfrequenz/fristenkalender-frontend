import type { Page } from "@playwright/test";

import { MCP_FAMILY, OWN_SLUG } from "../../src/lib/config/mcp-family";
import { expect, test } from "../fixtures/test-fixtures";

const NAME = "Mit KI-Agent verbinden";
const MARCH_2027 = "/fristenkalender/?jahr=2027&monat=m%C3%A4rz";
const QUESTION_MARCH_2027 = "Welches Datum ist der 10. Werktag im März 2027?";
const own = MCP_FAMILY.find((e) => e.slug === OWN_SLUG)!;

const control = (page: Page) => page.getByRole("button", { name: NAME });
const panel = (page: Page) => page.getByRole("dialog", { name: NAME });

async function open(page: Page, url = MARCH_2027) {
  // The calendar data is not what is tested here.
  await page.route("**/api/**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "[]" }),
  );
  await page.goto(url);
  await expect(control(page)).toBeVisible();
}

test.describe("MCP control and panel", () => {
  test("is in the calendar header and nowhere else", async ({ page }) => {
    await open(page);
    await expect(
      page.locator("header").getByRole("button", { name: NAME }),
    ).toBeVisible();
    await expect(control(page)).toHaveAttribute("title", NAME);
    await expect(control(page)).toHaveAttribute("aria-expanded", "false");
    // The glyph is the company stylesheet's AI icon (static/icons/ai.svg), decorative.
    await expect(control(page).locator("img")).toHaveAttribute(
      "src",
      /\/icons\/ai\.svg$/,
    );
    for (const path of ["/", "/mcp-info/", "/version/"]) {
      await page.goto(path);
      await expect(page.getByRole("contentinfo").first()).toBeVisible();
      await expect(control(page)).toHaveCount(0);
    }
  });

  test("shows the word MCP on a wide screen, the icon alone on a narrow one", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1600, height: 800 });
    await open(page);
    await expect(control(page)).toContainText("MCP");
    expect(await control(page).evaluate((e) => e.clientWidth)).toBeGreaterThan(
      42,
    );
    await page.setViewportSize({ width: 1000, height: 800 });
    await expect
      .poll(() => control(page).evaluate((e) => e.clientWidth))
      .toBe(42);
  });

  test("opens on click, Enter and Space and toggles aria-expanded", async ({
    page,
  }) => {
    await open(page);
    await expect(panel(page)).toBeHidden();
    await control(page).click();
    await expect(panel(page)).toBeVisible();
    await expect(control(page)).toHaveAttribute("aria-expanded", "true");
    const id = await control(page).getAttribute("aria-controls");
    await expect(page.locator(`#${id}`)).toBeVisible();
    await control(page).click();
    await expect(panel(page)).toBeHidden();
    await expect(control(page)).toHaveAttribute("aria-expanded", "false");

    await control(page).focus();
    await page.keyboard.press("Enter");
    await expect(panel(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toBeHidden();
    await page.keyboard.press("Space");
    await expect(panel(page)).toBeVisible();
  });

  test("has exactly three rows and no other text", async ({ page }) => {
    await open(page);
    await page.clock.setFixedTime(new Date("2026-12-18T00:00:00+01:00"));
    await page.reload();
    await control(page).click();
    const rows = panel(page).locator("> *");
    await expect(rows).toHaveCount(3);
    // Row texts, copy buttons (icons only) and the family row: nothing else is on screen.
    await expect(rows.nth(0)).toHaveText(own.mcpUrl);
    await expect(rows.nth(1)).toHaveText(QUESTION_MARCH_2027);
    await expect(rows.nth(2)).toHaveText(
      MCP_FAMILY.map((e) => e.label).join(" · ") + " Einrichten →",
    );
    await expect(panel(page).getByRole("button")).toHaveCount(2);
    await expect(panel(page).getByRole("heading")).toHaveCount(0);
  });

  test("row 1 is the own MCP URL, row 2 the question for the selected month", async ({
    page,
  }) => {
    await open(page);
    await control(page).click();
    const rows = panel(page).locator("> *");
    await expect(rows.nth(0).locator("code")).toHaveText(own.mcpUrl);
    await expect(rows.nth(1).locator("p")).toHaveText(QUESTION_MARCH_2027);
    // No outer quotation marks.
    expect(await rows.nth(1).locator("p").innerText()).not.toMatch(/^["„‚]/);
    for (const row of [rows.nth(0), rows.nth(1)]) {
      await expect(row.getByRole("button", { name: "Kopieren" })).toHaveCount(
        1,
      );
    }
  });

  test("the question follows the selected month and year", async ({ page }) => {
    await open(page);
    await page.locator("#month-select").selectOption("12");
    await page.locator("#year-select").selectOption("2028");
    await control(page).click();
    await expect(panel(page)).toContainText(
      "Welches Datum ist der 10. Werktag im Dezember 2028?",
    );
  });

  test("copy buttons copy exactly the displayed text", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await open(page);
    await control(page).click();
    const rows = panel(page).locator("> *");
    for (const [i, selector] of [
      [0, "code"],
      [1, "p"],
    ] as const) {
      const shown = await rows.nth(i).locator(selector).innerText();
      await rows.nth(i).getByRole("button", { name: "Kopieren" }).click();
      await expect(
        rows.nth(i).getByRole("button", { name: "Kopiert" }),
      ).toBeVisible();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        shown,
      );
    }
    expect(own.mcpUrl).toMatch(/^https:\/\/.+\/mcp$/);
  });

  test("Escape closes and returns the focus to the control", async ({
    page,
  }) => {
    await open(page);
    await control(page).click();
    await page.keyboard.press("Tab");
    await expect(
      panel(page).getByRole("button", { name: "Kopieren" }).first(),
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toBeHidden();
    await expect(control(page)).toBeFocused();
    await expect(control(page)).toHaveAttribute("aria-expanded", "false");
  });

  test("a press outside closes it", async ({ page }) => {
    await open(page);
    await control(page).click();
    await expect(panel(page)).toBeVisible();
    await panel(page).click();
    await expect(panel(page)).toBeVisible();
    await page.mouse.click(300, 500);
    await expect(panel(page)).toBeHidden();
  });

  test("a route change closes it", async ({ page }) => {
    await open(page);
    await control(page).click();
    await expect(panel(page)).toBeVisible();
    // The keyboard changes the month without a press: the page navigates (the URL query)
    // while the header stays mounted. Only the route-change handler can close the panel.
    await page.locator("#month-select").focus();
    await page.keyboard.press("ArrowDown");
    await expect(page).toHaveURL(/monat=april/);
    await expect(panel(page)).toBeHidden();
    await expect(control(page)).toHaveAttribute("aria-expanded", "false");
  });

  test("row 3 lists the family, the own app is not a link, Einrichten → opens /mcp-info/", async ({
    page,
  }) => {
    await open(page);
    await page.clock.setFixedTime(new Date("2026-12-18T00:00:00+01:00"));
    await page.reload();
    await control(page).click();
    const nav = page.getByRole("navigation", {
      name: "MCP-Server der Familie",
    });
    await expect(nav.locator("p")).toHaveText(
      MCP_FAMILY.map((e) => e.label).join(" · "),
    );
    const current = nav.locator('[aria-current="page"]');
    await expect(current).toHaveCount(1);
    await expect(current).toHaveText(own.label);
    expect(await current.evaluate((e) => e.tagName)).toBe("SPAN");
    await expect(nav.locator("p a")).toHaveCount(MCP_FAMILY.length - 1);
    for (const e of MCP_FAMILY.filter((e) => e.slug !== OWN_SLUG)) {
      const a = nav.getByRole("link", { name: e.label, exact: true });
      await expect(a).toHaveAttribute("href", e.infoUrl);
      await expect(a).toHaveAttribute("target", "_blank");
      await expect(a).toHaveAttribute("rel", "noopener noreferrer");
    }
    const setup = nav.getByRole("link", { name: "Einrichten →" });
    await expect(setup).toHaveAttribute("href", "/mcp-info/");
    await expect(setup).toHaveAttribute("target", "_blank");
    await expect(setup).toHaveAttribute("rel", "noopener noreferrer");
  });

  // Date gate for MaKo-Prozesse (live 2026-12-18). Delete together with the gate.
  test("MaKo-Prozesse is absent from the family row before 2026-12-18", async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date("2026-12-17T23:59:59+01:00"));
    await open(page);
    await control(page).click();
    const nav = page.getByRole("navigation", {
      name: "MCP-Server der Familie",
    });
    await expect(nav.locator("p")).toHaveText(
      "AHB-Tabellen · Fristenkalender · Bedingungsbaum · EBD",
    );
    await expect(nav.getByText("MaKo-Prozesse")).toHaveCount(0);
    await expect(nav.locator("p a")).toHaveCount(3);
    // Separators: one between each pair, none at the ends.
    await expect(nav.locator('p [aria-hidden="true"]')).toHaveCount(3);
  });

  test("before 2026-12-18 no element in the header links to MaKo-Prozesse, panel closed or open", async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date("2026-12-17T23:59:59+01:00"));
    await open(page);
    const links = page.locator('header a[href*="mako-prozesse"]');
    await expect(links).toHaveCount(0);
    await expect(page.locator("header")).not.toContainText("MaKo-Prozesse");
    await control(page).click();
    await expect(links).toHaveCount(0);
    await expect(page.locator("header")).not.toContainText("MaKo-Prozesse");
  });

  test("Tab out of the last element closes the panel", async ({ page }) => {
    await open(page);
    await control(page).click();
    const last = panel(page).getByRole("link", { name: "Einrichten →" });
    await last.focus();
    await expect(panel(page)).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(panel(page)).toBeHidden();
    await expect(control(page)).toHaveAttribute("aria-expanded", "false");
  });

  test("MaKo-Prozesse is in the family row from 2026-12-18 on", async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date("2026-12-18T00:00:00+01:00"));
    await open(page);
    await control(page).click();
    const nav = page.getByRole("navigation", {
      name: "MCP-Server der Familie",
    });
    await expect(nav.locator("p")).toHaveText(
      "AHB-Tabellen · Fristenkalender · Bedingungsbaum · EBD · MaKo-Prozesse",
    );
    await expect(
      nav.getByRole("link", { name: "MaKo-Prozesse" }),
    ).toHaveAttribute(
      "href",
      "https://mako-prozesse.hochfrequenz.app/mcp-info",
    );
  });

  test("at 375 px the page does not overflow with the panel open", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await open(page);
    await control(page).click();
    await expect(panel(page)).toBeVisible();
    const box = await panel(page).boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth === window.innerWidth,
      ),
    ).toBe(true);
  });

  for (const width of [1024, 1280, 1440]) {
    test(`at ${width} px the header fits: nothing cut, nothing overlapping, panel under the control`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await open(page);
      const boxOf = async (loc: import("@playwright/test").Locator) =>
        (await loc.boundingBox())!;
      const mcp = await boxOf(control(page));
      const download = await boxOf(
        page.locator("header button").filter({
          has: page.getByAltText("Download icon"),
        }),
      );
      const logout = await boxOf(
        page.locator("header button").filter({
          has: page.getByAltText("Logout icon"),
        }),
      );
      const selects = [
        await boxOf(page.locator("#year-select")),
        await boxOf(page.locator("#month-select")),
        await boxOf(page.locator("#type-select")),
      ];
      const inside = (b: { x: number; width: number }) =>
        b.x >= 0 && b.x + b.width <= width;
      const overlap = (
        a: { x: number; width: number },
        b: { x: number; width: number },
      ) => a.x < b.x + b.width && b.x < a.x + a.width;
      for (const b of [mcp, download, logout, ...selects]) {
        expect(inside(b)).toBe(true);
      }
      for (const button of [mcp, download, logout]) {
        for (const select of selects) {
          expect(overlap(button, select)).toBe(false);
        }
      }
      // Same size as the neighbouring buttons.
      expect(mcp.height).toBe(download.height);
      expect(mcp.height).toBe(logout.height);
      expect(overlap(mcp, download)).toBe(false);
      expect(overlap(download, logout)).toBe(false);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth === window.innerWidth,
        ),
      ).toBe(true);
      // The download and logout keep their names when their words give way.
      await expect(
        page.getByRole("button", { name: "Download Jahreskalender ICS" }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Ausloggen" }),
      ).toBeVisible();

      await control(page).click();
      const panelBox = await boxOf(panel(page));
      expect(panelBox.y).toBeGreaterThanOrEqual(mcp.y + mcp.height);
      expect(panelBox.x).toBeGreaterThanOrEqual(0);
      expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(width);
      // Hangs from the control: its right edge is the control's.
      expect(
        Math.abs(panelBox.x + panelBox.width - (mcp.x + mcp.width)),
      ).toBeLessThanOrEqual(1);
    });
  }
});
