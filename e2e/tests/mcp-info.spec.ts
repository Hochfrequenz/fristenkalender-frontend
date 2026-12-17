import { expect, test } from "../fixtures/test-fixtures";

const LABELS = [
  "Claude",
  "Claude Code",
  "VS Code",
  "opencode",
  "Codex",
  "Cursor",
  "Gemini CLI",
];
const QUESTIONS = [
  "Welches Datum ist der 10. Werktag im Januar 2027?",
  "Ist der 24.12.2026 ein Werktag?",
  "Welche Fristen gibt es im Januar 2027?",
];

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
      "Fragen",
      "Server-Adresse",
      "Einrichtung",
      "Alle fünf",
    ]);
    for (const name of ["Alle fünf", "Einrichtung"]) {
      const list = page.getByRole("tablist", { name });
      await expect(list.getByRole("tab")).toHaveText(LABELS);
    }
  });

  test("Fragen has three question rows with one copy button each", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const rows = page.getByTestId("mcp-question-rows").locator("li");
    await expect(rows).toHaveCount(3);
    await expect(rows.getByRole("button", { name: "Kopieren" })).toHaveCount(3);
    for (const [i, q] of QUESTIONS.entries()) {
      await expect(rows.nth(i)).toHaveText(q);
      await rows.nth(i).getByRole("button", { name: "Kopieren" }).click();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(q);
    }
  });

  test("no tool name in the page body", async ({ page }) => {
    const body = await page.locator("section").innerText();
    expect(body).not.toContain("add_working_days");
    expect(body).not.toMatch(/Werkzeug/);
  });

  test("Claude tab of Alle fünf has five rows with one copy button each", async ({
    page,
  }) => {
    const rows = page.getByTestId("mcp-claude-rows").locator("li");
    await expect(rows).toHaveCount(5);
    await expect(rows.getByRole("button", { name: "Kopieren" })).toHaveCount(5);
  });

  test("one copy button per code block, exactly seven Anleitung links", async ({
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
    expect(anleitung).toBe(7);
    // No other external link in the page body apart from Anleitung and the family row.
    const others = page.locator(
      'section a[href^="http"]:not(:text-is("Anleitung"))',
    );
    const family = page.getByTestId("mcp-family-row").locator("a");
    expect(await others.count()).toBe(await family.count());
  });

  test("Codex tab blocks", async ({ page }) => {
    const setup = page.getByRole("tablist", { name: "Einrichtung" });
    await setup.getByRole("tab", { name: "Codex", exact: true }).click();
    const own = page
      .locator('[role=tabpanel][aria-labelledby^="setup-"]')
      .filter({ visible: true })
      .locator("pre");
    await expect(own).toHaveCount(1);
    expect((await own.textContent())!.trim()).toBe(
      "codex mcp add fristenkalender --url https://fristenkalender-api.hochfrequenz.app/mcp\ncodex mcp login fristenkalender",
    );
    await expect(
      page.locator('[role=tabpanel][aria-labelledby^="setup-"] a', {
        hasText: "Anleitung",
      }),
    ).toHaveAttribute("href", "https://developers.openai.com/codex/mcp");
    await expect(
      page.locator('[role=tabpanel][aria-labelledby^="setup-"]'),
    ).toContainText("ohne abschließenden Schrägstrich");

    const family = page.getByRole("tablist", { name: "Alle fünf" });
    await family.getByRole("tab", { name: "Codex", exact: true }).click();
    const all = page
      .locator('[role=tabpanel][aria-labelledby^="family-"]')
      .filter({ visible: true })
      .locator("pre");
    await expect(all).toHaveCount(1);
    expect((await all.textContent())!.trim().split("\n")).toEqual([
      "codex mcp add ahb-tabellen --url https://ahb-tabellen.hochfrequenz.app/mcp",
      "codex mcp add fristenkalender --url https://fristenkalender-api.hochfrequenz.app/mcp",
      "codex mcp add bedingungsbaum --url https://ahbicht.hochfrequenz.app/mcp",
      "codex mcp add ebd --url https://ebd.hochfrequenz.app/mcp",
      "codex mcp add mako-prozesse --url https://mako-prozesse.hochfrequenz.app/mcp",
    ]);
  });

  test("Cursor tab blocks", async ({ page }) => {
    const clientId = "tpc_4u7VWpmW1MvEzjj9TcddvJ";
    const setup = page.getByRole("tablist", { name: "Einrichtung" });
    await setup.getByRole("tab", { name: "Cursor", exact: true }).click();
    const panel = page
      .locator('[role=tabpanel][aria-labelledby^="setup-"]')
      .filter({ visible: true });
    const own = panel.locator("pre");
    await expect(own).toHaveCount(1);
    expect(JSON.parse((await own.textContent())!)).toEqual({
      mcpServers: {
        fristenkalender: {
          url: "https://fristenkalender-api.hochfrequenz.app/mcp",
          auth: { CLIENT_ID: clientId },
        },
      },
    });
    await expect(panel).toContainText("~/.cursor/mcp.json");
    await expect(panel).toContainText(
      "Die Konfiguration verbindet Cursor mit dem Produktivserver.",
    );
    await expect(panel).toContainText(
      "Danach in den Cursor-Einstellungen unter MCP anmelden.",
    );
    await expect(panel.locator("a", { hasText: "Anleitung" })).toHaveAttribute(
      "href",
      "https://cursor.com/docs/mcp",
    );

    const family = page.getByRole("tablist", { name: "Alle fünf" });
    await family.getByRole("tab", { name: "Cursor", exact: true }).click();
    const familyPanel = page
      .locator('[role=tabpanel][aria-labelledby^="family-"]')
      .filter({ visible: true });
    await expect(familyPanel).toContainText(
      "~/.cursor/mcp.json für die fünf Produktivserver.",
    );
    const all = familyPanel.locator("pre");
    await expect(all).toHaveCount(1);
    const urls = [
      "https://ahb-tabellen.hochfrequenz.app/mcp",
      "https://fristenkalender-api.hochfrequenz.app/mcp",
      "https://ahbicht.hochfrequenz.app/mcp",
      "https://ebd.hochfrequenz.app/mcp",
      "https://mako-prozesse.hochfrequenz.app/mcp",
    ];
    const slugs = [
      "ahb-tabellen",
      "fristenkalender",
      "bedingungsbaum",
      "ebd",
      "mako-prozesse",
    ];
    expect(JSON.parse((await all.textContent())!)).toEqual({
      mcpServers: Object.fromEntries(
        slugs.map((slug, i) => [
          slug,
          { url: urls[i], auth: { CLIENT_ID: clientId } },
        ]),
      ),
    });
  });

  test("Gemini CLI tab blocks", async ({ page }) => {
    const clientId = "tpc_nghn67UJpqKMKyipVULuX3";
    const redirectUri = "http://localhost:7777/oauth/callback";
    const setup = page.getByRole("tablist", { name: "Einrichtung" });
    await setup.getByRole("tab", { name: "Gemini CLI", exact: true }).click();
    const panel = page
      .locator('[role=tabpanel][aria-labelledby^="setup-"]')
      .filter({ visible: true });
    const own = panel.locator("pre");
    await expect(own).toHaveCount(1);
    expect(JSON.parse((await own.textContent())!)).toEqual({
      mcpServers: {
        fristenkalender: {
          httpUrl: "https://fristenkalender-api.hochfrequenz.app/mcp",
          oauth: { enabled: true, clientId, redirectUri },
        },
      },
    });
    await expect(panel).toContainText("~/.gemini/settings.json");
    await expect(panel).toContainText(
      "Die Konfiguration verbindet Gemini CLI mit dem Produktivserver. Danach in Gemini CLI mit /mcp auth fristenkalender anmelden. Der Login muss innerhalb von 5 Minuten abgeschlossen sein. Zeigt Gemini CLI den Server als „Disabled“, kann das daran liegen, dass der aktuelle Ordner nicht als vertrauenswürdig gilt: Gemini CLI dann in einem vertrauenswürdigen Ordner starten. Mit /permissions nur Ordner freigeben, deren Inhalt und Konfiguration bekannt sind.",
    );
    await expect(panel.locator("a", { hasText: "Anleitung" })).toHaveAttribute(
      "href",
      "https://geminicli.com/docs/tools/mcp-server/",
    );

    const family = page.getByRole("tablist", { name: "Alle fünf" });
    await family.getByRole("tab", { name: "Gemini CLI", exact: true }).click();
    const familyPanel = page
      .locator('[role=tabpanel][aria-labelledby^="family-"]')
      .filter({ visible: true });
    await expect(familyPanel).toContainText(
      "~/.gemini/settings.json für die fünf Produktivserver.",
    );
    const all = familyPanel.locator("pre");
    await expect(all).toHaveCount(1);
    const urls = [
      "https://ahb-tabellen.hochfrequenz.app/mcp",
      "https://fristenkalender-api.hochfrequenz.app/mcp",
      "https://ahbicht.hochfrequenz.app/mcp",
      "https://ebd.hochfrequenz.app/mcp",
      "https://mako-prozesse.hochfrequenz.app/mcp",
    ];
    const slugs = [
      "ahb-tabellen",
      "fristenkalender",
      "bedingungsbaum",
      "ebd",
      "mako-prozesse",
    ];
    expect(JSON.parse((await all.textContent())!)).toEqual({
      mcpServers: Object.fromEntries(
        slugs.map((slug, i) => [
          slug,
          {
            httpUrl: urls[i],
            oauth: { enabled: true, clientId, redirectUri },
          },
        ]),
      ),
    });
  });
});
