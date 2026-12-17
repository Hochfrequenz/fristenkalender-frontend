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

// Hochfrequenz/fristenkalender-functions#426: AddWorkingDays answers the next Werktag for -1.
test("-1 gives the previous Werktag, also from a weekend", async ({ page }) => {
  await page.goto("/werktage/?start=2025-03-03&tage=-1");
  await expect(page.getByText("Ergebnis: Freitag, 28.02.2025")).toBeVisible();
  await page.goto("/werktage/?start=2025-03-01&tage=-1");
  await expect(page.getByText("Ergebnis: Freitag, 28.02.2025")).toBeVisible();
});

test("loading never rewrites the URL", async ({ page }) => {
  const url = "/werktage/?tage=abc&start=2025-03-03&x=1";
  await page.goto(url);
  await expect(page.getByText("„abc“ ist keine gültige")).toBeVisible();
  await page.waitForTimeout(500);
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(url);
});

test("a late answer to an older input does not replace the newer result", async ({
  page,
}) => {
  await page.route("**/api/AddWorkingDays/2025-03-03/3?**", async (route) => {
    const response = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.fulfill({ response });
  });
  await page.goto("/werktage/?start=2025-03-03&tage=3");
  // The request for 3 is in flight (after the debounce); change the input.
  await page.waitForTimeout(600);
  await page.getByLabel("Anzahl Werktage").fill("5");
  await expect(page.getByText("Ergebnis: Montag, 10.03.2025")).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.getByText("Ergebnis: Montag, 10.03.2025")).toBeVisible();
  await expect(page.getByText("06.03.2025")).toHaveCount(0);
});

test("an API error shows the unavailable message", async ({ page }) => {
  await page.route("**/api/AddWorkingDays/**", (route) =>
    route.fulfill({ status: 500, body: "boom" }),
  );
  await page.goto("/werktage/?start=2025-03-03&tage=3");
  await expect(
    page.getByText("Die Berechnung ist gerade nicht erreichbar."),
  ).toBeVisible();
  await expect(page.getByText("Ergebnis:")).toHaveCount(0);
});

test("no message while a minus sign is typed", async ({ page }) => {
  await page.goto("/werktage/?start=2025-03-03");
  await page.getByLabel("Anzahl Werktage").pressSequentially("-");
  await expect(page.getByText("ist keine gültige")).toHaveCount(0);
});

for (const width of [375, 768, 1280]) {
  test(`the Werktage link on the calendar page is on screen at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.route("**/api/**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: "[]",
      }),
    );
    await page.goto("/fristenkalender/");
    const box = (await page
      .getByRole("link", { name: "Werktage berechnen" })
      .boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
  });
}

test("a navigation inside the app and back/forward update fields and result", async ({
  page,
}) => {
  await page.goto("/werktage/?start=2025-03-03&tage=3");
  await expect(
    page.getByText("Ergebnis: Donnerstag, 06.03.2025"),
  ).toBeVisible();
  // A link to the same route with another query, clicked in the app.
  await page.evaluate(() => {
    const a = document.createElement("a");
    a.id = "test-link";
    a.href = "/werktage/?start=2025-03-10&tage=1";
    a.textContent = "link";
    document.body.prepend(a);
  });
  await page.locator("#test-link").click();
  await expect(page.getByText("Ergebnis: Dienstag, 11.03.2025")).toBeVisible();
  await expect(page.getByLabel("Startdatum")).toHaveValue("2025-03-10");
  await expect(page.getByLabel("Anzahl Werktage")).toHaveValue("1");
  await page.goBack();
  await expect(
    page.getByText("Ergebnis: Donnerstag, 06.03.2025"),
  ).toBeVisible();
  await expect(page.getByLabel("Startdatum")).toHaveValue("2025-03-03");
  await expect(page.getByLabel("Anzahl Werktage")).toHaveValue("3");
  await page.goForward();
  await expect(page.getByText("Ergebnis: Dienstag, 11.03.2025")).toBeVisible();
});

test("the caret stays where it is while typing in the middle of the number", async ({
  page,
}) => {
  await page.goto("/werktage/?start=2025-03-03&tage=15");
  const tage = page.getByLabel("Anzahl Werktage");
  await expect(page.getByText("Ergebnis:")).toBeVisible();
  await tage.focus();
  await tage.press("Home");
  await tage.press("2");
  await page.waitForTimeout(500);
  await tage.press("3");
  await expect(tage).toHaveValue("2315");
  await expect(page).toHaveURL(/tage=2315$/);
});

test("a bare sign loaded from a link is an invalid value", async ({ page }) => {
  await page.goto("/werktage/?start=2025-03-03&tage=-");
  await expect(
    page.getByText("„-“ ist keine gültige Anzahl Werktage"),
  ).toBeVisible();
});
