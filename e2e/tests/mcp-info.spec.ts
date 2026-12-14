import { expect, test } from "../fixtures/test-fixtures";

test("old MCP path redirects to /mcp-info/ without login", async ({ page }) => {
  await page.goto("/mcp-integration/");
  await expect(page).toHaveURL(/\/mcp-info\/$/);
  await expect(
    page.getByRole("heading", { name: "MCP", level: 1 }),
  ).toBeVisible();
});
