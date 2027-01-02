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
