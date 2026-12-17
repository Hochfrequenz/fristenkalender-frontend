import { expect, test } from "../fixtures/test-fixtures";

// Date semantics: the start day does not count, the last day of the Frist does
// (end_date_type=inclusive).

test("adds Werktage to a date from the URL", async ({ page }) => {
  await page.goto("/werktage/?start=2025-03-03&tage=5");
  await expect(page.getByText("Ergebnis: Montag, 10.03.2025")).toBeVisible();
});

test("3 Werktage from Monday end on Thursday, a Saturday start counts from Monday", async ({
  page,
}) => {
  await page.goto("/werktage/?start=2025-03-03&tage=3");
  await expect(
    page.getByText("Ergebnis: Donnerstag, 06.03.2025"),
  ).toBeVisible();
  await page.goto("/werktage/?start=2025-03-01&tage=1");
  await expect(page.getByText("Ergebnis: Montag, 03.03.2025")).toBeVisible();
});

test("a negative number counts backwards", async ({ page }) => {
  await page.goto("/werktage/?start=2025-03-03&tage=-3");
  await expect(page.getByText("Ergebnis: Mittwoch, 26.02.2025")).toBeVisible();
});

test("an empty page shows empty fields and no message", async ({ page }) => {
  await page.goto("/werktage/");
  await expect(page.getByLabel("Startdatum")).toHaveValue("");
  await expect(page.getByLabel("Anzahl Werktage")).toHaveValue("");
  await expect(page.getByText("Ergebnis:")).toHaveCount(0);
  await expect(page.getByText("ist kein gültiges")).toHaveCount(0);
  await expect(page.getByText("ist keine gültige")).toHaveCount(0);
});

for (const [query, message] of [
  [
    "start=2025-02-30&tage=3",
    "„2025-02-30“ ist kein gültiges Startdatum (JJJJ-MM-TT).",
  ],
  [
    "start=2025-03-03&tage=0",
    "„0“ ist keine gültige Anzahl Werktage (ganze Zahl von -999 bis 999, nicht 0).",
  ],
  [
    "start=2025-03-03&tage=abc",
    "„abc“ ist keine gültige Anzahl Werktage (ganze Zahl von -999 bis 999, nicht 0).",
  ],
]) {
  test(`invalid input ${query} names the raw value, sends no request, keeps the URL`, async ({
    page,
  }) => {
    const requests: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/AddWorkingDays")) requests.push(r.url());
    });
    await page.goto(`/werktage/?${query}`);
    await expect(page.getByText(message)).toBeVisible();
    // Longer than the debounce, so a late request would show up.
    await page.waitForTimeout(800);
    expect(requests).toEqual([]);
    await expect(page.getByText("Ergebnis:")).toHaveCount(0);
    expect(new URL(page.url()).search).toBe(`?${query}`);
  });
}

test("typing rewrites the URL and keeps the focus", async ({ page }) => {
  await page.goto("/werktage/");
  const tage = page.getByLabel("Anzahl Werktage");
  await page.getByLabel("Startdatum").fill("2025-03-03");
  await tage.click();
  await tage.pressSequentially("5");
  await expect(page).toHaveURL(/\?start=2025-03-03&tage=5$/);
  await expect(tage).toBeFocused();
  await expect(page.getByText("Ergebnis: Montag, 10.03.2025")).toBeVisible();
});

test("the calendar page links to the Werktage page", async ({ page }) => {
  await page.route("**/api/**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "[]" }),
  );
  await page.goto("/fristenkalender/");
  await page.getByRole("link", { name: "Werktage berechnen" }).click();
  await expect(page).toHaveURL(/\/werktage\/$/);
});
