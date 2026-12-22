import { expect, test } from "../fixtures/test-fixtures";

// Phone-width checks (project "phone"). "No sideways scroll" alone proves nothing
// here: the shell clips with overflow: hidden, so the assertions look at the boxes.
const PHONES = [
  { width: 390, height: 844 },
  { width: 360, height: 640 },
];

for (const viewport of PHONES) {
  test(`landing page: "Jetzt öffnen" can be reached by scrolling at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");

    const button = page.getByRole("button", { name: "Jetzt öffnen" });
    await expect(button).toBeVisible();

    // Before any scrolling the top of the card must not be cut off: a centred
    // card taller than the section would lose it out of reach above the page.
    const heading = page.getByRole("heading", { level: 1 });
    expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(0);

    // A real wheel scroll: scrollIntoViewIfNeeded() and click() also scroll an
    // overflow: hidden box, which a finger cannot.
    const section = page.locator("section");
    await section.hover({ position: { x: 5, y: 5 } });
    await page.mouse.wheel(0, 3000);

    await expect(async () => {
      const box = (await button.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
      // Nothing (e.g. the footer) lies on top of it.
      expect(
        await button.evaluate((element) => {
          const r = element.getBoundingClientRect();
          return element.contains(
            document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
          );
        }),
      ).toBe(true);
    }).toPass({ timeout: 5000 });

    // The card keeps 16 px to each side and no text leaves it.
    const card = section.locator("> div");
    const cardBox = (await card.boundingBox())!;
    expect(cardBox.x).toBe(16);
    expect(cardBox.width).toBe(viewport.width - 32);
    expect(await card.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
    expect(await section.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(
      0,
    );
  });
}

// Login start failures. localhost counts as logged in, so these open 127.0.0.1.
const LANDING_URL = "http://127.0.0.1:4173/";
const START_FAILED =
  "Die Anmeldung konnte nicht gestartet werden. Bitte laden Sie die Seite neu und versuchen Sie es erneut.";

for (const viewport of PHONES) {
  test(`login that cannot start: message and retry at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    // The login client cannot be created without crypto.subtle (insecure context).
    await page.addInitScript(() => {
      window.__APP_CONFIG__ = { auth0ClientId: "test" };
      const { subtle } = window.crypto;
      const state = window as unknown as {
        restoreSubtle: () => void;
        alertsShown: number;
      };
      Object.defineProperty(window.crypto, "subtle", {
        value: undefined,
        configurable: true,
      });
      state.restoreSubtle = () =>
        Object.defineProperty(window.crypto, "subtle", { value: subtle });
      // Counts how often a message is put into the page.
      state.alertsShown = 0;
      new MutationObserver((records) => {
        for (const node of records.flatMap((r) => [...r.addedNodes])) {
          if (node instanceof Element && node.matches('[role="alert"]')) {
            state.alertsShown++;
          }
        }
      }).observe(document, { childList: true, subtree: true });
    });
    // Answers the redirect to the provider with "no content": the browser stays
    // on the page, so the message can be checked after a retry that works.
    let redirects = 0;
    await page.route("**/authorize?*", async (route) => {
      redirects++;
      await route.fulfill({ status: 204 });
    });
    await page.goto(LANDING_URL);

    const button = page.getByRole("button", { name: "Jetzt öffnen" });
    const alert = page.getByRole("alert");
    const alertsShown = () =>
      page.evaluate(
        () => (window as unknown as { alertsShown: number }).alertsShown,
      );
    await expect(button).toBeVisible();
    await expect(alert).toHaveCount(0);

    await button.tap();
    await expect(alert).toHaveText(START_FAILED);
    // Without scrolling: message and button are in view and uncovered.
    await expect(alert).toBeInViewport({ ratio: 1 });
    await expect(button).toBeInViewport({ ratio: 1 });
    await button.click({ trial: true });
    expect(page.url()).toBe(LANDING_URL);

    // A second tap tries again: old message gone, new one shown.
    await button.tap();
    await expect.poll(alertsShown).toBe(2);
    await expect(alert).toBeInViewport({ ratio: 1 });
    expect(redirects).toBe(0);

    // A retry that works redirects to the provider and removes the message.
    await page.evaluate(() =>
      (window as unknown as { restoreSubtle: () => void }).restoreSubtle(),
    );
    await button.tap();
    await expect.poll(() => redirects).toBe(1);
    await expect(alert).toHaveCount(0);
  });
}
