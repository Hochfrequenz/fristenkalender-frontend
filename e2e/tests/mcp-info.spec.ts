import { expect, test } from "../fixtures/test-fixtures";

const LABELS = ["Claude", "Claude Code", "VS Code", "opencode"];

test("old MCP path redirects to /mcp-info/ without login", async ({ page }) => {
  await page.goto("/mcp-integration/");
  await expect(page).toHaveURL(/\/mcp-info\/$/);
  await expect(
    page.getByRole("heading", { name: "MCP-Integration", level: 1 }),
  ).toBeVisible();
});

test.describe("/mcp-info/", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/mcp-info/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("h2 texts and tab labels", async ({ page }) => {
    await expect(page.locator("h2")).toHaveText([
      "Server-Adresse",
      "Alle fünf",
      "Einrichtung",
    ]);
    for (const name of ["Alle fünf", "Einrichtung"]) {
      const list = page.getByRole("tablist", { name });
      await expect(list.getByRole("tab")).toHaveText(LABELS);
    }
  });

  test("Claude tab of Alle fünf has five rows with one copy button each", async ({
    page,
  }) => {
    const rows = page.getByTestId("mcp-claude-rows").locator("li");
    await expect(rows).toHaveCount(5);
    await expect(rows.getByRole("button", { name: "Kopieren" })).toHaveCount(5);
  });

  test("one copy button per code block, exactly four Anleitung links", async ({
    page,
  }) => {
    for (const name of ["Alle fünf", "Einrichtung"]) {
      const list = page.getByRole("tablist", { name });
      const panel = page.locator(
        `[role=tabpanel][aria-labelledby^="${name === "Alle fünf" ? "family" : "setup"}-"]`,
      );
      for (const label of LABELS) {
        await list.getByRole("tab", { name: label, exact: true }).click();
        const blocks = await panel.locator("pre").count();
        await expect(
          panel.locator("pre + button[aria-label=Kopieren]"),
        ).toHaveCount(blocks);
      }
    }
    const setup = page.getByRole("tablist", { name: "Einrichtung" });
    let anleitung = 0;
    for (const label of LABELS) {
      await setup.getByRole("tab", { name: label, exact: true }).click();
      anleitung += await page
        .locator('[role=tabpanel] a:text-is("Anleitung")')
        .count();
    }
    expect(anleitung).toBe(4);
    // No other external link in the page body apart from Anleitung and the family row.
    const others = page.locator(
      'section a[href^="http"]:not(:text-is("Anleitung"))',
    );
    const family = page.getByTestId("mcp-family-row").locator("a");
    expect(await others.count()).toBe(await family.count());
  });
});
