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

// Failed returns from the login, again on 127.0.0.1 so that nobody is logged in.
const RETURN_FAILED =
  "Die Anmeldung ist fehlgeschlagen. Bitte versuchen Sie es erneut.";

for (const viewport of PHONES) {
  for (const query of ["?error=access_denied&state=abc", "?code=x&state=y"]) {
    test(`failed login return ${query}: message at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(() => {
        window.__APP_CONFIG__ = { auth0ClientId: "test" };
      });
      let redirects = 0;
      await page.route("**/authorize?*", async (route) => {
        redirects++;
        await route.fulfill({ status: 204 });
      });
      // The web fonts reflow the card, and the two versions make the footer grow.
      // Hold them back until the message is there, so that both always reflow the
      // page afterwards. The long API tag grows the footer by several lines, more
      // than the spare room below the button with any font.
      const apiTag = "v9.9.9 with a long build label";
      let sendLateContent = () => {};
      const messageShown = new Promise<void>((resolve) => {
        sendLateContent = resolve;
      });
      await page.route("**/*.ttf", async (route) => {
        await messageShown;
        await route.continue();
      });
      await page.route(
        (url) => ["/version", "/version.json"].includes(url.pathname),
        async (route) => {
          await messageShown;
          await route.fulfill({
            json: { version_tag: "v9.9.8", tag: apiTag },
            headers: { "access-control-allow-origin": "*" },
          });
        },
      );
      await page.goto(LANDING_URL + query);

      const button = page.getByRole("button", { name: "Jetzt öffnen" });
      const alert = page.getByRole("alert");
      await expect(alert).toHaveText(RETURN_FAILED);
      sendLateContent();
      await expect(page.getByText("v9.9.8")).toBeVisible();
      await expect(page.getByText(`(API: ${apiTag})`)).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect(alert).toBeInViewport({ ratio: 1 });
      await expect(button).toBeInViewport({ ratio: 1 });
      expect(page.url()).toBe(LANDING_URL);

      // The button starts the login again and the message goes. The button stays put.
      await button.tap();
      await expect.poll(() => redirects).toBe(1);
      await expect(alert).toHaveCount(0);
      await expect(button).toBeInViewport({ ratio: 1 });
    });
  }
}

// Message and button stay visible without anybody scrolling for the user.
test("failed login return: the user's own scroll position is kept", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.addInitScript(() => {
    window.__APP_CONFIG__ = { auth0ClientId: "test" };
  });
  await page.goto(`${LANDING_URL}?code=x&state=y`);
  const alert = page.getByRole("alert");
  const button = page.getByRole("button", { name: "Jetzt öffnen" });
  await expect(alert).toHaveText(RETURN_FAILED);

  // As the keyboard or the scrollbar would: no touch and no wheel event.
  const section = page.locator("section");
  await section.evaluate((e) => (e.scrollTop = 0));
  await page.setViewportSize({ width: 360, height: 600 });
  // Two frames, so that everything that reacts to the resize has run.
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );
  expect(await section.evaluate((e) => e.scrollTop)).toBe(0);
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(button).toBeInViewport({ ratio: 1 });

  // No card text stays hidden behind them: at the end it is all above.
  await section.evaluate((e) => (e.scrollTop = e.scrollHeight));
  const text = (await page
    .getByText("DISCLAIMER:")
    .locator("..")
    .boundingBox())!;
  expect(text.y + text.height).toBeLessThanOrEqual(
    (await alert.boundingBox())!.y,
  );
});

test("failed login return: also when the login client cannot be created", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.__APP_CONFIG__ = { auth0ClientId: "test" };
    Object.defineProperty(window.crypto, "subtle", { value: undefined });
  });
  await page.goto(`${LANDING_URL}?code=x&state=y`);

  await expect(page.getByRole("alert")).toHaveText(RETURN_FAILED);
  expect(page.url()).toBe(LANDING_URL);
});

test("failed login return: Back works and the message does not come back", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.__APP_CONFIG__ = { auth0ClientId: "test" };
  });
  await page.goto(`${LANDING_URL}?error=access_denied&state=abc`);
  const alert = page.getByRole("alert");
  const heading = page.getByRole("heading", {
    name: "Digitaler Fristenkalender",
  });
  await expect(alert).toHaveText(RETURN_FAILED);

  await page.locator('footer a[href*="version"]').click();
  await expect(page.getByText("commit id:")).toBeVisible();
  await page.goBack();

  await expect(heading).toBeVisible();
  await expect(alert).toHaveCount(0);
  expect(page.url()).toBe(LANDING_URL);
});

// localhost counts as logged in: a return URL from the history must not bother that user.
test("failed login return: no message for a logged-in user", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.__APP_CONFIG__ = { auth0ClientId: "test" };
  });
  await page.goto("/?code=x&state=y");

  await expect(
    page.getByRole("button", { name: "Jetzt öffnen" }),
  ).toBeVisible();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

for (const query of ["", "?postcode=1", "?code=1", "?state=abc"]) {
  test(`no login message on a visit of /${query}`, async ({ page }) => {
    await page.addInitScript(() => {
      window.__APP_CONFIG__ = { auth0ClientId: "test" };
    });
    await page.goto(LANDING_URL + query);

    await expect(
      page.getByRole("button", { name: "Jetzt öffnen" }),
    ).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(page.url()).toBe(LANDING_URL + query);
  });
}

test("login that cannot start at once: a second tap shows the message anew", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.__APP_CONFIG__ = { auth0ClientId: "test" };
    const state = window as unknown as { alertChanges: [boolean, number][] };
    // When a message entered (true) or left (false) the page.
    state.alertChanges = [];
    new MutationObserver((records) => {
      for (const record of records) {
        for (const [nodes, added] of [
          [record.removedNodes, false],
          [record.addedNodes, true],
        ] as const) {
          for (const node of nodes) {
            if (node instanceof Element && node.matches('[role="alert"]')) {
              state.alertChanges.push([added, performance.now()]);
            }
          }
        }
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(LANDING_URL);
  const button = page.getByRole("button", { name: "Jetzt öffnen" });
  await expect(button).toBeVisible();
  // Blocked storage fails in the same tick as the tap.
  await page.evaluate(() => {
    window.sessionStorage.getItem = () => {
      throw new Error("blocked");
    };
  });
  const changes = () =>
    page.evaluate(
      () =>
        (window as unknown as { alertChanges: [boolean, number][] })
          .alertChanges,
    );

  await button.tap();
  await expect(page.getByRole("alert")).toBeVisible();
  await button.tap();
  await expect.poll(async () => (await changes()).length).toBe(3);

  const [, [removedAdded, removedAt], [shownAdded, shownAt]] = await changes();
  expect([removedAdded, shownAdded]).toEqual([false, true]);
  // Gone long enough to be painted.
  expect(shownAt - removedAt).toBeGreaterThanOrEqual(100);
});
