import type { Locator, Page } from "@playwright/test";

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

// From md the card is a third of the window, too narrow for "Fristenkalender" below about 900 px.
for (const viewport of [
  { width: 768, height: 1024 },
  { width: 800, height: 1024 },
  { width: 900, height: 800 },
  { width: 844, height: 390 },
]) {
  test(`landing page: the heading stays inside the card at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    // The box of the text, not of the h1: a long word sticks out of the h1's own box.
    const text = await heading.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const { left, right } = range.getBoundingClientRect();
      return { left, right };
    });
    const card = (await page.locator("section > div").boundingBox())!;
    expect(text.left).toBeGreaterThanOrEqual(card.x);
    expect(text.right).toBeLessThanOrEqual(card.x + card.width);
    expect(await heading.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(
      0,
    );
  });
}

// Records where the button is in every frame, also while a retry has cleared the message.
async function watchPosition(button: Locator) {
  await button.evaluate((element) => {
    const seen = new Set<number>();
    (window as unknown as { buttonTops: Set<number> }).buttonTops = seen;
    const sample = () => {
      seen.add(Math.round(element.getBoundingClientRect().y));
      requestAnimationFrame(sample);
    };
    sample();
  });
  return () =>
    button.evaluate(() => [
      ...(window as unknown as { buttonTops: Set<number> }).buttonTops,
    ]);
}

// Login start failures. localhost counts as logged in, so these open 127.0.0.1.
const LANDING_URL = "http://127.0.0.1:4173/";
const START_FAILED =
  "Die Anmeldung konnte nicht gestartet werden. Bitte laden Sie die Seite neu und versuchen Sie es erneut.";

// 1280x800: there the card fits and nothing sticks, a jump shows best.
const LOGIN_VIEWPORTS = [...PHONES, { width: 1280, height: 800 }];

for (const viewport of LOGIN_VIEWPORTS) {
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

    // A second tap tries again: old message gone, new one shown. The button stays where it is.
    // First let the footer get its late version number: it moves the page too.
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);
    const positions = await watchPosition(button);
    await button.tap();
    await expect.poll(alertsShown).toBe(2);
    await expect(alert).toBeInViewport({ ratio: 1 });
    expect(await positions()).toHaveLength(1);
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

for (const viewport of LOGIN_VIEWPORTS) {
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
      const positions = await watchPosition(button);
      await button.tap();
      await expect.poll(() => redirects).toBe(1);
      await expect(alert).toHaveCount(0);
      await expect(button).toBeInViewport({ ratio: 1 });
      expect(await positions()).toHaveLength(1);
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

  // As the keyboard or the scrollbar would: no touch and no wheel event. Below md the
  // document scrolls, not a box in it.
  const scrollTop = () => page.evaluate(() => window.scrollY);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.setViewportSize({ width: 360, height: 600 });
  // Two frames, so that everything that reacts to the resize has run.
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );
  expect(await scrollTop()).toBe(0);
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(button).toBeInViewport({ ratio: 1 });

  // No card text stays hidden behind them: at the end it is all above.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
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
  // Blocked storage fails at once: the login client cannot save its state.
  await page.evaluate(() => {
    window.sessionStorage.setItem = () => {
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

// Calendar header: below md, Download, MCP and Abmelden sit behind "Menü".
const CALENDAR = "/fristenkalender/?jahr=2026&monat=dezember";

async function openCalendar(page: Page) {
  await page.route("**/api/**", (route) => route.fulfill({ json: [] }));
  await page.goto(CALENDAR);
  await expect(page.locator("#month-select")).toBeVisible();
}

// Inside the viewport and not covered: a tap on its centre hits it.
async function expectTappable(control: Locator) {
  await expect(control).toBeInViewport({ ratio: 1 });
  await control.click({ trial: true });
}

for (const viewport of PHONES) {
  test(`calendar header: menu at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openCalendar(page);
    const header = page.locator("header");
    const menu = header.getByRole("button", { name: "Menü" });
    const download = header.getByRole("button", {
      name: /Download/,
      includeHidden: true,
    });
    const mcp = header.getByRole("button", {
      name: "Mit KI-Agent verbinden",
      includeHidden: true,
    });
    const logout = header.getByRole("button", {
      name: "Abmelden",
      includeHidden: true,
    });
    const items = [download, mcp, logout];
    const expectClosed = async () => {
      await expect(menu).toHaveAttribute("aria-expanded", "false");
      for (const item of items) await expect(item).toBeHidden();
    };

    for (const control of [
      header.locator('a[title="landingpage"]'),
      menu,
      page.locator("#year-select"),
      page.locator("#month-select"),
      page.locator("#type-select"),
    ]) {
      await expectTappable(control);
    }
    await expectClosed();
    // Closed content is not reachable with the keyboard either.
    await download.evaluate((e) => (e as HTMLElement).focus());
    await expect(download).not.toBeFocused();

    await menu.tap();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    for (const item of items) await expectTappable(item);
    const [d, m, l] = await Promise.all(
      items.map(async (item) => (await item.boundingBox())!),
    );
    expect(m.x).toBeGreaterThanOrEqual(d.x + d.width);
    expect(l.x).toBeGreaterThanOrEqual(m.x + m.width);

    await menu.tap();
    await expectClosed();

    await menu.tap();
    await page.keyboard.press("Escape");
    await expectClosed();
    await expect(menu).toBeFocused();

    // Choosing a month navigates.
    await menu.tap();
    await page.locator("#month-select").selectOption("03");
    await expectClosed();

    // Hidden, not removed: the download cooldown survives closing the menu.
    await menu.tap();
    await download.tap();
    await expect(download).toBeDisabled();
    await menu.tap();
    await menu.tap();
    await expect(download).toBeDisabled();
  });
}

test("calendar header: Escape closes the MCP dialog first, then the menu", async ({
  page,
}) => {
  await openCalendar(page);
  const menu = page.getByRole("button", { name: "Menü" });
  const mcp = page.getByRole("button", { name: "Mit KI-Agent verbinden" });
  const dialog = page.getByRole("dialog", { name: "Mit KI-Agent verbinden" });
  await menu.tap();
  await mcp.tap();
  await expectTappable(dialog.getByRole("link", { name: "Einrichten →" }));

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(mcp).toBeFocused();
  await expect(menu).toHaveAttribute("aria-expanded", "true");

  await page.keyboard.press("Escape");
  await expect(mcp).toBeHidden();
  await expect(menu).toBeFocused();
});

// MCP panel: below md it spans the screen and can lie on its own control.
async function openMcpPanel(page: Page, path: string) {
  await page.route("**/api/**", (route) => route.fulfill({ json: [] }));
  await page.goto(path);
  if (path === CALENDAR) {
    await page.getByRole("button", { name: "Menü" }).tap();
  }
  const control = page.getByRole("button", { name: "Mit KI-Agent verbinden" });
  await control.tap();
  const dialog = page.getByRole("dialog", { name: "Mit KI-Agent verbinden" });
  await expect(dialog).toBeVisible();
  return {
    control,
    dialog,
    close: dialog.getByRole("button", { name: "Schließen" }),
  };
}

// Everything in the panel can be brought on screen and hit.
async function expectPanelReachable(dialog: Locator) {
  const items = await dialog.locator("button, a").all();
  expect(items.length).toBeGreaterThanOrEqual(8);
  for (const item of items) {
    await item.scrollIntoViewIfNeeded();
    await expectTappable(item);
  }
}

for (const viewport of [...PHONES, { width: 320, height: 568 }]) {
  for (const path of [CALENDAR, "/werktage/"]) {
    test(`MCP panel: closed by tap on ${path.split("?")[0]} at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      const { control, dialog, close } = await openMcpPanel(page, path);

      await expectTappable(close);
      const box = (await close.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      await expectPanelReachable(dialog);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(viewport.width);

      await close.tap();
      await expect(dialog).toBeHidden();
      await expect(control).toHaveAttribute("aria-expanded", "false");
      await expect(control).toBeFocused();

      await control.tap();
      await expect(dialog).toBeVisible();
    });
  }
}

// Little height and enlarged text: the panel scrolls, the close button stays.
// The calendar page itself is wider than 320 px with such text, hence /werktage/ there.
for (const { width, height, path } of [
  { width: 667, height: 375, path: CALENDAR },
  { width: 320, height: 568, path: "/werktage/" },
]) {
  test(`MCP panel: text at 200 % at ${width}x${height}, all reachable`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        document.documentElement.style.fontSize = "200%";
      });
    });
    const { dialog, close } = await openMcpPanel(page, path);

    await expectPanelReachable(dialog);
    await dialog.getByRole("link", { name: "Einrichten →" }).focus();
    await dialog.evaluate((e) => (e.scrollTop = e.scrollHeight));
    await expectTappable(close);
    await close.tap();
    await expect(dialog).toBeHidden();
  });
}

// The open panel lies above the Glossar drawer and the footers.
async function expectPanelOnTop(dialog: Locator) {
  for (const item of await dialog.locator("button:visible, a").all()) {
    // To the lower edge of the panel, as a finger can: scrollIntoView keeps the large scroll
    // padding of enlarged text free and then cannot show a whole button in a low panel.
    await item.evaluate((e) => {
      const panel = e.closest('[role="dialog"]')!;
      panel.scrollTop +=
        e.getBoundingClientRect().bottom -
        panel.getBoundingClientRect().bottom +
        4;
    });
    await expectTappable(item);
  }
}

// Below 800 px of height from 768 px, and on every phone, the open drawer lies above the header.
for (const viewport of [
  ...PHONES,
  { width: 320, height: 568 },
  { width: 767, height: 900 },
  { width: 768, height: 600 },
  { width: 900, height: 700 },
]) {
  test(`MCP panel: on top of the open Glossar at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openCalendar(page);
    await page.getByRole("button", { name: "Open glossary" }).tap();
    if (viewport.width < 768) {
      await page.getByRole("button", { name: "Menü" }).tap();
    }
    // By keyboard: on small phones the drawer covers the MCP button.
    await page
      .getByRole("button", { name: "Mit KI-Agent verbinden" })
      .press("Enter");
    const dialog = page.getByRole("dialog", { name: "Mit KI-Agent verbinden" });
    await expectPanelOnTop(dialog);

    // One Escape closes the panel only; the Glossar stays as it was.
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Close glossary" }),
    ).toBeVisible();
  });
}

for (const viewport of [
  { width: 360, height: 640 },
  { width: 320, height: 568 },
  { width: 568, height: 320 },
]) {
  test(`MCP panel: text at 200 % at ${viewport.width}x${viewport.height}, the page stays behind it`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        document.documentElement.style.fontSize = "200%";
      });
    });
    const { dialog, close } = await openMcpPanel(page, "/werktage/");

    // Swiping on past the end of the panel leaves the page where it is.
    const box = (await dialog.boundingBox())!;
    const left = () =>
      dialog.evaluate((e) => e.scrollHeight - e.clientHeight - e.scrollTop);
    const up = () =>
      swipe(
        page,
        box.y + box.height * 0.85,
        box.y + box.height * 0.15,
        box.x + 8,
      );
    await expect(async () => {
      await up();
      expect(await left()).toBeLessThan(1);
    }).toPass({ timeout: 10000 });
    for (let i = 0; i < 3; i++) await up();
    expect(await scrolled(page)).toBe(0);

    // Also over the footer at the end of the page (scrolled there by keyboard or script).
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    );
    await expectPanelOnTop(dialog);
    await close.tap();
    await expect(dialog).toBeHidden();
  });
}

// Also a panel with nothing to scroll keeps a swipe to itself.
test("MCP panel: a swipe inside does not move the page", async ({ page }) => {
  const { dialog } = await openMcpPanel(page, CALENDAR);
  const box = (await dialog.boundingBox())!;
  for (let i = 0; i < 3; i++) {
    await swipe(
      page,
      box.y + box.height * 0.85,
      box.y + box.height * 0.15,
      box.x + 8,
    );
  }
  expect(await scrolled(page)).toBe(0);

  // The page is long enough to move: a swipe below the panel scrolls it (and closes it).
  await swipe(page, 700, 300);
  await expect.poll(() => scrolled(page)).toBeGreaterThan(0);
});

test("MCP panel: no close button from 768 px", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.route("**/api/**", (route) => route.fulfill({ json: [] }));
  await page.goto(CALENDAR);
  await page.getByRole("button", { name: "Mit KI-Agent verbinden" }).tap();
  const dialog = page.getByRole("dialog", { name: "Mit KI-Agent verbinden" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Schließen" })).toBeHidden();
});

for (const viewport of [
  { width: 767, height: 900 },
  { width: 768, height: 1024 },
  { width: 1000, height: 700 },
  { width: 1100, height: 700 },
]) {
  test(`calendar header: nothing clipped at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openCalendar(page);
    const menu = page.getByRole("button", { name: "Menü" });
    if (viewport.width < 768) await menu.tap();
    else await expect(menu).toBeHidden();

    for (const control of [
      page.locator("#year-select"),
      page.locator("#month-select"),
      page.locator("#type-select"),
      page.getByRole("button", { name: /Download/ }),
      page.getByRole("button", { name: "Mit KI-Agent verbinden" }),
      page.getByRole("button", { name: "Abmelden" }),
    ]) {
      await expectTappable(control);
    }
    expect(
      await page
        .locator("header")
        .evaluate((e) => e.scrollWidth - e.clientWidth),
    ).toBe(0);
  });
}

// Below md the page scrolls as a document. Scrolled with a finger here: the wheel and
// scrollIntoView also move boxes that a finger cannot.
async function swipe(
  page: Page,
  from: number,
  to: number,
  x = page.viewportSize()!.width / 2,
) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: y === undefined ? [] : [{ x, y }],
    });
  await touch("touchStart", from);
  for (let step = 1; step <= 10; step++) {
    await touch("touchMove", from + ((to - from) * step) / 10);
  }
  await touch("touchEnd");
  await cdp.detach();
}

const scrolled = (page: Page) => page.evaluate(() => window.scrollY);
const leftToScroll = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollHeight -
      window.innerHeight -
      window.scrollY,
  );

async function swipeToEnd(page: Page) {
  const { height } = page.viewportSize()!;
  await expect(async () => {
    await swipe(page, height * 0.8, height * 0.2);
    expect(await leftToScroll(page)).toBeLessThan(1);
  }).toPass({ timeout: 10000 });
}

async function swipeToTop(page: Page) {
  const { height } = page.viewportSize()!;
  await expect(async () => {
    await swipe(page, height * 0.2, height * 0.8);
    expect(await scrolled(page)).toBe(0);
  }).toPass({ timeout: 10000 });
}

const FRISTEN = Array.from({ length: 14 }, (_, i) => ({
  date: `2026-12-${String(i + 1).padStart(2, "0")}`,
  label: "1WT",
  description: "GPKE: Anmeldung",
}));

async function openPage(page: Page, url: string, fristen = FRISTEN) {
  await page.route("**/api/**", (route) => route.fulfill({ json: fristen }));
  await page.goto(url);
  await expect(page.getByRole("contentinfo").first()).toBeVisible();
  // The footer grows with its late version numbers.
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}

// No box in the page that scrolls up and down by itself (the Glossar drawer lies on top).
const nestedScrollers = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("body *")]
      .filter(
        (e) =>
          /auto|scroll|hidden/.test(getComputedStyle(e).overflowY) &&
          e.scrollHeight > e.clientHeight + 1 &&
          !e.closest(".fixed, .sr-only, #svelte-announcer"),
      )
      .map((e) => `${e.tagName}.${e.getAttribute("class")}`),
  );

// Under isMobile window.innerWidth grows with the page: compare with the configured width.
const outsideSideways = (page: Page) =>
  page.evaluate(
    (width) =>
      [...document.querySelectorAll("a, button, select, input")]
        .filter((e) => !e.closest(".fixed") && e.getClientRects().length > 0)
        .filter((e) => {
          const box = e.getBoundingClientRect();
          return box.left < 0 || box.right > width;
        })
        .map((e) => e.outerHTML.slice(0, 80)),
    page.viewportSize()!.width,
  );

for (const viewport of PHONES) {
  test(`calendar page: rows visible, pills and footer at the end at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openPage(page, CALENDAR);
    const rows = page.locator("table:has(thead) tbody tr");
    await expect(rows).toHaveCount(14);
    expect((await rows.first().boundingBox())!.height).toBeGreaterThan(0);

    const frame = (await page
      .locator("table:has(thead)")
      .locator("..")
      .boundingBox())!;
    expect(frame.x).toBe(48);
    expect(frame.width).toBe(viewport.width - 64);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(viewport.width);
    expect(await outsideSideways(page)).toEqual([]);
    expect(await nestedScrollers(page)).toEqual([]);

    // At most one swipe to the first row.
    await swipe(page, viewport.height * 0.6, viewport.height * 0.3);
    await expect(rows.first()).toBeInViewport({ ratio: 1 });

    await swipeToEnd(page);
    const impressum = page.getByRole("link", { name: "Impressum" });
    await expect(impressum).toBeInViewport({ ratio: 1 });
    await impressum.click({ trial: true });
    const top = async (locator: Locator) => (await locator.boundingBox())!.y;
    const pill = page.getByRole("link", { name: "MaKo-Prozesse", exact: true });
    expect(await top(rows.last())).toBeLessThan(await top(pill));
    expect(await top(pill)).toBeLessThan(await top(impressum));
  });

  test(`calendar page: empty answer is visible at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openPage(page, CALENDAR, []);
    await expect(
      page.getByText("Keine Fristen für den ausgewählten Zeitraum gefunden."),
    ).toBeInViewport({ ratio: 1 });
  });

  test(`calendar header: menu still works after scrolling at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openPage(page, CALENDAR);
    const menu = page.getByRole("button", { name: "Menü" });
    const logout = page.getByRole("button", { name: "Abmelden" });

    await swipeToEnd(page);
    await expect(menu).not.toBeInViewport();
    await swipeToTop(page);
    await menu.tap();
    await expectTappable(logout);

    // The open menu is part of the page: it scrolls away and comes back open.
    await swipeToEnd(page);
    await expect(logout).not.toBeInViewport();
    await swipeToTop(page);
    await expectTappable(logout);
    await menu.tap();
    await expect(logout).toBeHidden();
  });

  test(`failed login return: message and button stay while swiping at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      window.__APP_CONFIG__ = { auth0ClientId: "test" };
    });
    await page.goto(`${LANDING_URL}?code=x&state=y`);
    const alert = page.getByRole("alert");
    const button = page.getByRole("button", { name: "Jetzt öffnen" });
    await expect(alert).toHaveText(RETURN_FAILED);
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);

    const expectBoth = async () => {
      await expect(alert).toBeInViewport({ ratio: 1 });
      await expectTappable(button);
    };
    await expectBoth();
    // With the stacked footer the page may fit a tall phone: then there is nothing to swipe.
    // The short one must still scroll, or this test proves nothing.
    const fits = (await leftToScroll(page)) < 1;
    if (viewport.height <= 640) expect(fits).toBe(false);
    if (!fits) {
      await swipe(page, viewport.height * 0.6, viewport.height * 0.4);
      await expect.poll(() => scrolled(page)).toBeGreaterThan(0);
      await expectBoth();
      await swipeToEnd(page);
    }
    await expect(page.getByRole("link", { name: "Impressum" })).toBeInViewport({
      ratio: 1,
    });
  });

  for (const path of ["/", CALENDAR, "/werktage/", "/mcp-info/", "/version/"]) {
    test(`${path} scrolls as one document to its end at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openPage(page, path);
      expect(await nestedScrollers(page)).toEqual([]);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(viewport.width);
      expect(await outsideSideways(page)).toEqual([]);
      if ((await leftToScroll(page)) >= 1) await swipeToEnd(page);
      await expect(
        page.getByRole("link", { name: "Impressum" }),
      ).toBeInViewport({ ratio: 1 });
    });
  }
}

// The validation messages quote the input: a long value without a space has to wrap.
for (const viewport of PHONES) {
  test(`/werktage/ wraps a long invalid input at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const long = "1234567890".repeat(6);
    await openPage(page, `/werktage/?start=${long}`);
    await page.getByRole("textbox", { name: "Anzahl Werktage" }).fill(long);

    for (const id of ["#start-error", "#tage-error"]) {
      const message = page.locator(id);
      await expect(message).toContainText(long);
      expect(await message.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(
        0,
      );
      const box = (await message.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(viewport.width);
  });
}

test("calendar page: the document scrolls at 767 px, the table's box from 768 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 767, height: 900 });
  await openPage(page, CALENDAR);
  await swipe(page, 700, 300);
  await expect.poll(() => scrolled(page)).toBeGreaterThan(0);

  await page.setViewportSize({ width: 768, height: 900 });
  const frame = page.locator("table:has(thead)").locator("..");
  await expect.poll(() => leftToScroll(page)).toBe(0);
  expect(await scrolled(page)).toBe(0);
  expect(
    await frame.evaluate((e) => e.scrollHeight - e.clientHeight),
  ).toBeGreaterThan(0);
});

// The Glossar lies over the page as a fixed 500x500 px box, most of it invisible.
// A long word, so that the table is wider than its frame and scrolls sideways.
const WIDE_FRISTEN = FRISTEN.map((frist) => ({
  ...frist,
  description: "Bilanzkreisabrechnungsdatenaustausch",
}));

async function swipeLeft(page: Page, y: number) {
  const { width } = page.viewportSize()!;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x === undefined ? [] : [{ x, y }],
    });
  await touch("touchStart", width * 0.8);
  for (let step = 1; step <= 10; step++) {
    await touch("touchMove", width * (0.8 - 0.05 * step));
  }
  await touch("touchEnd");
  await cdp.detach();
}

// Whether a finger on the middle of the element reaches it, where it is now.
const uncovered = (locator: Locator) =>
  locator.evaluate((element) => {
    const box = element.getBoundingClientRect();
    return element.contains(
      document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2),
    );
  });

// A tap at this very spot. locator.tap() would scroll until nothing is in the way.
async function tapHere(page: Page, locator: Locator) {
  const box = (await locator.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

const PILLS = [
  "AHB-Tabellen",
  "Fristenkalender",
  "Bedingungsbaum",
  "Entscheidungsbaumdiagramme",
  "MaKo-Prozesse",
];

for (const viewport of PHONES) {
  test(`Glossar box: the table swipes sideways at mid-screen at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openPage(page, CALENDAR, WIDE_FRISTEN);
    const frame = page.locator("table:has(thead)").locator("..");
    expect(
      await frame.evaluate((e) => e.scrollWidth - e.clientWidth),
    ).toBeGreaterThan(0);
    // Rows up to the middle of the screen.
    await swipe(page, viewport.height * 0.8, viewport.height * 0.4);
    await expect.poll(() => scrolled(page)).toBeGreaterThan(100);

    await swipeLeft(page, viewport.height / 2);
    await expect
      .poll(() => frame.evaluate((e) => e.scrollLeft))
      .toBeGreaterThan(0);
  });

  test(`Glossar box: "Werktage berechnen" takes a tap at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openPage(page, CALENDAR);
    await tapHere(page, page.getByRole("link", { name: "Werktage berechnen" }));
    await expect(page).toHaveURL(/\/werktage\/$/);
  });

  test(`Glossar box: the app pills take a tap at ${viewport.width}x${viewport.height}`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize(viewport);
    await context.route(/bedingungsbaum\.hochfrequenz\.app/, (route) =>
      route.fulfill({ body: "" }),
    );
    await openPage(page, CALENDAR, []);
    await swipeToEnd(page);
    const pill = (name: string) =>
      page.getByRole("link", { name, exact: true });
    for (const name of PILLS) expect(await uncovered(pill(name))).toBe(true);

    const popup = page.waitForEvent("popup");
    await tapHere(page, pill("Bedingungsbaum"));
    await popup;
  });
}

// Short landscape included: there the header reaches down to the middle of the screen.
for (const viewport of [...PHONES, { width: 667, height: 375 }]) {
  test(`Glossar button: inside its strip, clear of the dates at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openPage(page, CALENDAR);
    const open = page.getByRole("button", { name: "Open glossary" });
    const button = (await open.boundingBox())!;
    const label = (await page.getByText("GLOSSAR").boundingBox())!;
    const date = (await page.getByText("1. Dez 2026").first().boundingBox())!;

    expect(button.x).toBeGreaterThanOrEqual(0);
    expect(button.x + button.width).toBeLessThanOrEqual(40);
    expect(date.x).toBeGreaterThanOrEqual(40);
    // Below the label, not on it.
    expect(button.y).toBeGreaterThanOrEqual(label.y + label.height);
    await expect(open).toBeInViewport({ ratio: 1 });
    expect(await uncovered(open)).toBe(true);

    await tapHere(page, open);
    await expect(
      page.getByRole("button", { name: "Close glossary" }),
    ).toHaveCount(1);
  });
}

test("Glossar box: does not cover the table on a desktop, button unchanged", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openPage(page, CALENDAR);
  const cell = page.getByRole("cell", { name: "3. Dez 2026", exact: true });
  const box = (await cell.boundingBox())!;
  // The cell lies where the closed drawer's box is.
  expect(box.x).toBeLessThan(400);
  expect(box.y).toBeGreaterThan(150);
  expect(await uncovered(cell)).toBe(true);
  // From md the button keeps its place, half outside the strip.
  const button = (await page
    .getByRole("button", { name: "Open glossary" })
    .boundingBox())!;
  expect([button.x, button.width]).toEqual([24, 36]);
});

// The open drawer below md: inside the screen, and scrolled inside itself where it is too high.
const SMALL_PHONE = { width: 320, height: 568 };

const glossary = (page: Page) => {
  const lastRow = page.getByRole("cell", { name: "ÜNB", exact: true });
  return {
    open: page.getByRole("button", { name: "Open glossary" }),
    close: page.getByRole("button", { name: "Close glossary" }),
    lastRow,
    // The element that is as wide as the drawer and scrolls.
    panel: lastRow.locator(
      "xpath=ancestor::div[contains(@class,'rounded-r-lg')][1]",
    ),
  };
};

// Waits for the slide-in; then the whole drawer and its button are on the screen.
async function expectDrawerInside(page: Page) {
  const { panel, close } = glossary(page);
  const { width, height } = page.viewportSize()!;
  await expect(async () => {
    for (const locator of [panel, close]) {
      const box = (await locator.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
    expect((await panel.boundingBox())!.x).toBe(0);
    expect(await uncovered(close)).toBe(true);
  }).toPass({ timeout: 5000 });
}

async function expectDrawerClosed(page: Page) {
  const { panel, open } = glossary(page);
  await expect(open).toBeVisible();
  await expect(async () => {
    const box = (await panel.boundingBox())!;
    expect(box.x + box.width).toBeCloseTo(40, 0);
  }).toPass({ timeout: 5000 });
}

// Swipes inside the drawer until its last row is reached.
async function swipeDrawerToEnd(page: Page) {
  const { panel } = glossary(page);
  const box = (await panel.boundingBox())!;
  const left = () =>
    panel.evaluate((e) => e.scrollHeight - e.clientHeight - e.scrollTop);
  await expect(async () => {
    if ((await left()) >= 1) {
      await swipe(page, box.y + box.height * 0.8, box.y + box.height * 0.2);
    }
    expect(await left()).toBeLessThan(1);
  }).toPass({ timeout: 10000 });
}

const NARROW_DRAWERS = [
  ...PHONES,
  SMALL_PHONE,
  // Short landscape and the widest window below md.
  { width: 667, height: 375 },
  { width: 767, height: 900 },
];
// Low windows: phones held sideways, and from md also a zoomed desktop browser.
const LOW_DRAWERS = [
  { width: 568, height: 320 },
  { width: 844, height: 390 },
  { width: 768, height: 600 },
  { width: 960, height: 540 },
  { width: 1024, height: 600 },
];

for (const viewport of [...NARROW_DRAWERS, ...LOW_DRAWERS]) {
  const size = `${viewport.width}x${viewport.height}`;

  for (const where of ["top", "end"] as const) {
    test(`Glossar drawer: inside the screen and readable to the last row at the ${where} of the page at ${size}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openPage(page, CALENDAR);
      if (where === "end") await swipeToEnd(page);
      const before = await scrolled(page);
      const { open, close, panel, lastRow } = glossary(page);

      await tapHere(page, open);
      await expectDrawerInside(page);
      // No text is cut off at the side.
      expect(await panel.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(
        0,
      );
      const firstRow = panel.getByRole("cell", { name: "1 WT", exact: true });
      await expect(firstRow).toBeInViewport({ ratio: 1 });
      expect(await uncovered(firstRow)).toBe(true);

      await swipeDrawerToEnd(page);
      await expect(lastRow).toBeInViewport({ ratio: 1 });
      expect(await uncovered(lastRow)).toBe(true);
      // Swiping on at the drawer's end leaves the page behind it where it is.
      if (await panel.evaluate((e) => e.scrollHeight > e.clientHeight)) {
        const box = (await panel.boundingBox())!;
        await swipe(page, box.y + box.height * 0.8, box.y + box.height * 0.2);
        await swipe(page, box.y + box.height * 0.2, box.y + box.height * 0.8);
        await swipe(page, box.y + box.height * 0.2, box.y + box.height * 0.8);
        await expect.poll(() => panel.evaluate((e) => e.scrollTop)).toBe(0);
        await swipe(page, box.y + box.height * 0.2, box.y + box.height * 0.8);
        await swipeDrawerToEnd(page);
      }
      expect(await scrolled(page)).toBe(before);

      await tapHere(page, close);
      await expectDrawerClosed(page);
      // Closed, it is back at its start: the label is in the strip.
      expect(await panel.evaluate((e) => e.scrollTop)).toBe(0);
    });
  }
}

// From md the header's fields are at its top, just where a low window puts the open drawer.
for (const viewport of [
  { width: 768, height: 600 },
  { width: 1280, height: 560 },
  { width: 1280, height: 600 },
  { width: 1280, height: 620 },
]) {
  const size = `${viewport.width}x${viewport.height}`;

  test(`Glossar drawer: below the field "Jahr" at ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openPage(page, CALENDAR);
    const { open, panel } = glossary(page);
    await open.click();
    await expect.poll(async () => (await panel.boundingBox())!.x).toBe(0);
    const year = (await page.locator("#year-select").boundingBox())!;
    const box = (await panel.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(year.y + year.height);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  });
}

for (const viewport of NARROW_DRAWERS) {
  const size = `${viewport.width}x${viewport.height}`;

  test(`Glossar drawer: both buttons are 40 px, mouse and keyboard at ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openPage(page, CALENDAR);
    const { open, close } = glossary(page);
    const expectSize = async (button: Locator) => {
      const box = (await button.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(40);
      expect(box.height).toBeGreaterThanOrEqual(40);
    };

    await expectSize(open);
    await open.click();
    await expectDrawerInside(page);
    await expectSize(close);
    await close.click();
    await expectDrawerClosed(page);

    await open.focus();
    await page.keyboard.press("Enter");
    await expectDrawerInside(page);
    await expect(close).toBeFocused();
    await page.keyboard.press("Enter");
    await expectDrawerClosed(page);
  });
}

// The header is high and the screen low: the closed Glossar sits below the header.
for (const viewport of [
  { width: 568, height: 320 },
  { width: 667, height: 375 },
]) {
  test(`Glossar closed: label and button below the header at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openPage(page, CALENDAR);
    const { open } = glossary(page);
    const label = page.getByText("GLOSSAR");
    const header = (await page.locator("header").boundingBox())!;

    const labelBox = (await label.boundingBox())!;
    expect(labelBox.y).toBeGreaterThanOrEqual(header.y + header.height);
    expect(await uncovered(label)).toBe(true);
    await expect(open).toBeInViewport({ ratio: 1 });
    const button = (await open.boundingBox())!;
    expect(button.y).toBeGreaterThanOrEqual(labelBox.y + labelBox.height);

    await swipeToEnd(page);
    await expect(label).toBeInViewport({ ratio: 1 });
    await expect(open).toBeInViewport({ ratio: 1 });
    expect(await uncovered(open)).toBe(true);
  });
}

// From 800 px height the desktop drawer has its old geometry, clear of header and footer. It lies
// above them nevertheless: with enlarged text they reach it.
for (const viewport of [
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`Glossar drawer: unchanged on a high window at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openPage(page, CALENDAR);
    const { open, panel } = glossary(page);
    await open.click();
    await expect.poll(async () => (await panel.boundingBox())!.x).toBe(0);
    const box = (await panel.boundingBox())!;
    expect([box.y, box.height]).toEqual([(viewport.height - 500) / 2, 488]);
    expect(
      await panel.evaluate(
        (e) => getComputedStyle(e.closest(".fixed")!).zIndex,
      ),
    ).toBe("70");
  });
}

test("Glossar drawer: a swipe on the closed strip scrolls the page, not the drawer", async ({
  page,
}) => {
  await page.setViewportSize(SMALL_PHONE);
  await openPage(page, CALENDAR);
  const { panel } = glossary(page);
  const box = (await panel.boundingBox())!;
  await swipe(page, box.y + 200, box.y + 20, 10);
  await expect.poll(() => scrolled(page)).toBeGreaterThan(0);
  expect(await panel.evaluate((e) => e.scrollTop)).toBe(0);
});

test("Glossar drawer: 500 px wide, button unchanged from 768 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await openPage(page, CALENDAR);
  const { open, close, panel } = glossary(page);
  await open.click();
  await expect.poll(async () => (await panel.boundingBox())!.x).toBe(0);
  expect((await panel.boundingBox())!.width).toBe(500);
  // Away from the button, and polled: its hover scale takes a moment to run out.
  await page.mouse.move(700, 20);
  await expect
    .poll(async () => {
      const button = (await close.boundingBox())!;
      return [button.x, button.width];
    })
    .toEqual([484, 36]);
});

// The legal footer: stacked below md (logo above the text), a row from md.
const legalFooter = (page: Page) =>
  page.locator("footer", {
    has: page.getByRole("link", { name: "Impressum" }),
  });

async function expectFooterLinksTappable(page: Page) {
  if ((await leftToScroll(page)) >= 1) await swipeToEnd(page);
  const links = legalFooter(page).locator("a");
  expect(await links.count()).toBeGreaterThan(5);
  for (const link of await links.all()) await expectTappable(link);
}

const boxesOfFooter = async (page: Page) => ({
  footer: (await legalFooter(page).boundingBox())!,
  // The image itself: a margin on it would not move the link's box.
  logo: (await legalFooter(page).getByRole("img").first().boundingBox())!,
  text: (await legalFooter(page).locator("p").boundingBox())!,
});

for (const viewport of [...PHONES, { width: 767, height: 900 }]) {
  const size = `${viewport.width}x${viewport.height}`;

  test(`legal footer: stacked and inside the screen at ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openPage(page, "/");

    const { footer, logo, text } = await boxesOfFooter(page);
    expect(footer.height).toBeLessThanOrEqual(220);
    // Logo on its own line, centred, above the text.
    expect(logo.y + logo.height).toBeLessThanOrEqual(text.y);
    expect(Math.abs(logo.x + logo.width / 2 - viewport.width / 2)).toBeLessThan(
      1,
    );
    expect(
      await legalFooter(page)
        .locator("*")
        .evaluateAll(
          (elements, width) =>
            elements
              .filter((e) => {
                const box = e.getBoundingClientRect();
                return box.left < 0 || box.right > width;
              })
              .map((e) => e.outerHTML.slice(0, 80)),
          viewport.width,
        ),
    ).toEqual([]);
    await expectFooterLinksTappable(page);
  });

  for (const path of [CALENDAR, "/werktage/", "/mcp-info/", "/version/"]) {
    test(`legal footer: every link of ${path} can be tapped at ${size}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openPage(page, path);
      await expectFooterLinksTappable(page);
    });
  }

  // Signed out, with the login message stuck to the bottom of the screen.
  test(`legal footer: every link can be tapped below the login message at ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      window.__APP_CONFIG__ = { auth0ClientId: "test" };
    });
    await openPage(page, `${LANDING_URL}?code=x&state=y`);
    await expect(page.getByRole("alert")).toHaveText(RETURN_FAILED);
    await expectFooterLinksTappable(page);
    expect((await boxesOfFooter(page)).footer.height).toBeLessThanOrEqual(220);
  });
}

test("legal footer: one row from 768 px", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await openPage(page, "/");
  const { logo, text } = await boxesOfFooter(page);
  expect(logo.x + logo.width).toBeLessThanOrEqual(text.x);
});

// Short pages: the page fills the screen, the pills sit right on the legal footer.
const SHORT_PAGES = [
  { name: "calendar, empty answer", path: CALENDAR, fristen: [] },
  { name: "calendar, one row", path: CALENDAR, fristen: FRISTEN.slice(0, 1) },
  { name: "calendar, many rows", path: CALENDAR, fristen: FRISTEN },
  { name: "/werktage/", path: "/werktage/", fristen: [] },
];

for (const viewport of PHONES) {
  for (const { name, path, fristen } of SHORT_PAGES) {
    test(`${name}: no gap above the legal footer at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openPage(page, path, fristen);
      const pills = page.locator("footer", {
        has: page.getByRole("link", { name: "AHB-Tabellen" }),
      });
      await expect(async () => {
        const above = (await pills.boundingBox())!;
        const below = (await legalFooter(page).boundingBox())!;
        expect(Math.abs(below.y - above.y - above.height)).toBeLessThan(1);
        // Nothing is left over below the footer either.
        expect(
          below.y + below.height + (await scrolled(page)),
        ).toBeGreaterThanOrEqual(viewport.height - 1);
      }).toPass({ timeout: 5000 });
    });
  }
}

// Below md the small links and buttons have a tap area of 40 px.

// The fullest footer: a release tag, the backend version and the reach measurement.
async function fillFooter(page: Page) {
  await page.addInitScript(() => {
    window.__APP_CONFIG__ = {
      umamiWebsiteId: "11111111-2222-3333-4444-555555555555",
    };
  });
  // Nothing is measured or fetched from outside.
  await page.route(
    (url) => url.hostname !== "localhost",
    (route) => route.abort(),
  );
  await page.route(
    (url) => ["/version", "/version.json"].includes(url.pathname),
    (route) =>
      route.fulfill({
        json: { version_tag: "v0.12.0-rc2", tag: "v2.7.0" },
        headers: { "access-control-allow-origin": "*" },
      }),
  );
}

async function expectFortyHigh(target: Locator) {
  await expect(target).toBeVisible();
  expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(40);
}

async function expectFortySquare(target: Locator) {
  await expectFortyHigh(target);
  expect((await target.boundingBox())!.width).toBeGreaterThanOrEqual(40);
}

// Pairs of links in the footers whose tap areas lie on each other.
const overlappingFooterLinks = (page: Page) =>
  page.evaluate(() => {
    const links = [...document.querySelectorAll("footer a")].map(
      (e) => [e.textContent!.trim(), e.getBoundingClientRect()] as const,
    );
    return links.flatMap(([name, a], i) =>
      links
        .slice(i + 1)
        .filter(
          ([, b]) =>
            a.left < b.right - 0.5 &&
            b.left < a.right - 0.5 &&
            a.top < b.bottom - 0.5 &&
            b.top < a.bottom - 0.5,
        )
        .map(([other]) => `${name} / ${other}`),
    );
  });

for (const viewport of [...PHONES, SMALL_PHONE]) {
  const size = `${viewport.width}x${viewport.height}`;

  test(`tap targets: the legal footer of / at ${size}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await fillFooter(page);
    await openPage(page, "/");
    await expect(page.getByText("(API: v2.7.0)")).toBeVisible();

    const links = page.locator("footer a");
    await expect(links).toHaveCount(10);
    for (const link of await links.all()) await expectFortyHigh(link);
    await expectFortySquare(links.first());
    expect(await overlappingFooterLinks(page)).toEqual([]);
    expect((await legalFooter(page).boundingBox())!.height).toBeLessThanOrEqual(
      220,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(viewport.width);
  });

  test(`tap targets: pills, page links and logo at ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openPage(page, CALENDAR);
    for (const name of PILLS) {
      await expectFortyHigh(page.getByRole("link", { name, exact: true }));
    }
    expect(await overlappingFooterLinks(page)).toEqual([]);
    await expectFortyHigh(
      page.getByRole("link", { name: "Werktage berechnen" }),
    );
    const logo = page.locator('header a[title="landingpage"]');
    await expectFortySquare(logo);

    await openPage(page, "/werktage/");
    await expectFortySquare(logo);
    await expectFortyHigh(
      page.locator("header").getByRole("link", { name: "Fristenkalender" }),
    );
  });

  test(`tap targets: copy buttons at ${size}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openPage(page, "/mcp-info/");
    const copy = page.getByRole("button", { name: "Kopieren" });
    expect(await copy.count()).toBeGreaterThan(5);
    for (const button of await copy.all()) await expectFortySquare(button);
    expect(await outsideSideways(page)).toEqual([]);
  });
}

test("tap targets: sizes from 768 px are as before", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  const height = async (target: Locator) =>
    (await target.boundingBox())!.height;

  await openPage(page, CALENDAR);
  expect(
    await height(page.getByRole("link", { name: "Impressum" })),
  ).toBeLessThan(25);
  expect(
    await height(page.getByRole("link", { name: "MaKo-Prozesse" })),
  ).toBeLessThan(35);
  expect(
    await height(page.getByRole("link", { name: "Werktage berechnen" })),
  ).toBeLessThan(25);

  await openPage(page, "/mcp-info/");
  const copy = page.getByRole("button", { name: "Kopieren" }).first();
  expect((await copy.boundingBox())!.width).toBe(32);
});

// Below md the legal footer is high. The closed Glossar drawer keeps its place in
// the middle of the screen and lies above the footer, which leaves it a free strip.

// Around the points where the footer changes its height, and in between.
const SWEEP_WIDTHS = [
  479,
  480,
  499,
  500,
  539,
  540,
  564,
  565,
  767,
  ...Array.from({ length: 32 }, (_, i) => 320 + i * 14),
];
const SWEEP_HEIGHTS = [400, 434, 500, 584, 650, 768, 900];

// What is wrong with the closed Glossar at this scroll position.
const glossaryFaults = (page: Page, position: "start" | "end") =>
  page.evaluate(async (position) => {
    window.scrollTo(
      0,
      position === "start" ? 0 : document.documentElement.scrollHeight,
    );
    await new Promise(requestAnimationFrame);
    const faults: string[] = [];
    const button = document
      .querySelector('img[alt="Open glossary"]')!
      .closest("button")!;
    const label = [...document.querySelectorAll("span")].find(
      (e) => e.textContent!.trim() === "GLOSSAR",
    )!;
    const drawer = button.parentElement!;
    const headerEnd = document
      .querySelector("header")!
      .getBoundingClientRect().bottom;
    const visible = (element: Element, points: [number, number][]) => {
      const r = element.getBoundingClientRect();
      return points.every(([x, y]) => {
        const hit = document.elementFromPoint(
          r.x + r.width * x,
          r.y + r.height * y,
        );
        return element === button ? button.contains(hit) : drawer.contains(hit);
      });
    };
    const middle = (element: Element) => {
      const r = element.getBoundingClientRect();
      return r.y + r.height / 2;
    };
    // The label sits in the middle of the screen; a header reaching down to it hides it.
    if (Math.abs(middle(label) - window.innerHeight / 2) > 1) {
      faults.push("label moved");
    }
    if (
      headerEnd <= label.getBoundingClientRect().top &&
      !visible(label, [
        [0.5, 0.02],
        [0.5, 0.5],
        [0.5, 0.98],
      ])
    ) {
      faults.push("label covered");
    }
    if (
      headerEnd <= button.getBoundingClientRect().top &&
      !visible(button, [
        [0.5, 0.5],
        [0.5, 0.1],
        [0.5, 0.9],
        [0.1, 0.5],
        [0.9, 0.5],
      ])
    ) {
      faults.push("button covered");
    }
    // The strip must not lie on anything of the legal footer.
    const footer = [...document.querySelectorAll("footer")].pop()!;
    for (const link of footer.querySelectorAll("a")) {
      if (link.getBoundingClientRect().left < 40) {
        faults.push(`under the strip: ${link.textContent!.trim() || "logo"}`);
      }
    }
    return faults;
  }, position);

test("glossary: the closed button and label stay clear of header and footer below md", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await fillFooter(page);
  await openPage(page, CALENDAR);
  await expect(page.getByText("(API: v2.7.0)")).toBeVisible();

  const faults: string[] = [];
  for (const height of SWEEP_HEIGHTS) {
    for (const width of SWEEP_WIDTHS) {
      await page.setViewportSize({ width, height });
      for (const position of ["start", "end"] as const) {
        for (const fault of await glossaryFaults(page, position)) {
          faults.push(`${width}x${height} ${position}: ${fault}`);
        }
      }
    }
  }
  expect(faults).toEqual([]);
});

test("glossary: the legal footer leaves the strip free after navigating to the calendar", async ({
  page,
}) => {
  await openPage(page, "/werktage/");
  const logo = legalFooter(page).getByRole("link").first();
  const left = async () => (await logo.boundingBox())!.x;
  const before = await left();

  await page
    .locator("header")
    .getByRole("link", { name: "Fristenkalender" })
    .tap();
  await expect(
    page.getByRole("button", { name: "Open glossary" }),
  ).toBeVisible();
  // Centred in what the 40 px strip leaves over.
  await expect.poll(left).toBe(before + 20);
});

// The closed Glossar is a 40 px strip at the left edge, in the middle of the screen. On a page
// that does not scroll, a pill beside it cannot be moved out from under it.
const pill = (page: Page, name: string) =>
  page.locator("footer").getByRole("link", { name, exact: true });

// Every pill: right of the strip, inside the screen, 40 px high, hit at both ends.
async function expectPillsClear(page: Page) {
  const { width } = page.viewportSize()!;
  for (const name of PILLS) {
    const link = pill(page, name);
    await link.scrollIntoViewIfNeeded();
    const box = (await link.boundingBox())!;
    expect(box.x, name).toBeGreaterThanOrEqual(40);
    expect(box.x + box.width, name).toBeLessThanOrEqual(width);
    expect(box.height, name).toBeGreaterThanOrEqual(40);
    expect(
      await link.evaluate((e) => {
        const r = e.getBoundingClientRect();
        return [r.left + 3, r.right - 3].every((x) =>
          e.contains(document.elementFromPoint(x, r.y + r.height / 2)),
        );
      }),
      name,
    ).toBe(true);
  }
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 480, height: 800 },
  { width: 667, height: 900 },
]) {
  for (const [result, fristen] of [
    ["an empty", []],
    ["a short", FRISTEN.slice(0, 1)],
  ] as const) {
    test(`app pills: clear of the closed Glossar with ${result} result at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openPage(page, CALENDAR, [...fristen]);
      await expectPillsClear(page);
      // The order of ADR-0031, row by row.
      await expect(page.locator("footer").first().getByRole("link")).toHaveText(
        PILLS,
      );
    });
  }
}

test("app pills: never under the strip at any width below md", async ({
  page,
}) => {
  await openPage(page, CALENDAR, []);
  const under: string[] = [];
  for (let width = 320; width < 768; width += width < 753 ? 7 : 14) {
    await page.setViewportSize({ width, height: 844 });
    for (const name of PILLS) {
      const box = (await pill(page, name).boundingBox())!;
      if (box.x < 40) under.push(`${width}: ${name}`);
    }
  }
  expect(under).toEqual([]);
});

test("app pills: centred on the whole width without the Glossar and from 768 px", async ({
  page,
}) => {
  // Middle of the last pill row against the middle of the screen.
  const offCentre = async () => {
    const boxes = await Promise.all(
      PILLS.map(async (name) => (await pill(page, name).boundingBox())!),
    );
    const last = boxes.filter((box) => box.y === boxes.at(-1)!.y);
    const middle = (last[0].x + last.at(-1)!.x + last.at(-1)!.width) / 2;
    return Math.abs(middle - page.viewportSize()!.width / 2);
  };
  await openPage(page, "/werktage/");
  expect(await offCentre()).toBeLessThanOrEqual(1);
  await openPage(page, CALENDAR, []);
  await page.setViewportSize({ width: 768, height: 1024 });
  expect(await offCentre()).toBeLessThanOrEqual(1);
});

// Keeping clear of the strip must not cost a row at the common phone widths.
test("app pills: no more rows than without the Glossar on common phones", async ({
  page,
}) => {
  const rows = async () => {
    const tops = await Promise.all(
      PILLS.map(async (name) => (await pill(page, name).boundingBox())!.y),
    );
    return new Set(tops.map(Math.round)).size;
  };
  const widths = [390, 393, 412, 414, 430];
  const perWidth = async (path: string) => {
    await openPage(page, path, []);
    const counts: number[] = [];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 844 });
      counts.push(await rows());
    }
    return counts;
  };
  // /werktage/ has the same pills and no Glossar.
  const without = await perWidth("/werktage/");
  expect(await perWidth(CALENDAR)).toEqual(without);
});

// Text at 200 %: a root font size of 32 px.
async function openLargeText(page: Page, fristen = FRISTEN) {
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      document.documentElement.style.fontSize = "200%";
    });
  });
  await openPage(page, CALENDAR, fristen);
}

for (const viewport of [SMALL_PHONE, ...PHONES].reverse()) {
  test(`text at 200 %: the calendar does not scroll sideways at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openLargeText(page);
    await expect(page.getByRole("cell").first()).toBeVisible();
    // Under isMobile window.innerWidth grows with the page: compare with the configured width.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(viewport.width);
  });
}

test("text at 200 %: the calendar without Fristen does not scroll sideways", async ({
  page,
}) => {
  await page.setViewportSize(SMALL_PHONE);
  await openLargeText(page, []);
  await expect(page.getByText("Keine Fristen")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    SMALL_PHONE.width,
  );
});

for (const viewport of [
  ...PHONES,
  { width: 844, height: 390 },
  { width: 1024, height: 768 },
  { width: 1280, height: 720 },
]) {
  test(`text at 200 %: the Glossar opens and closes at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openLargeText(page);
    const { open, close } = glossary(page);
    // No scrolling first: the button is on the screen and nothing lies on it.
    await expect(open).toBeInViewport({ ratio: 1 });
    await expect.poll(() => uncovered(open)).toBe(true);
    // tap() waits until the drawer has slid in or out; it would also scroll, so see above.
    await open.tap();
    await expect(close).toBeInViewport({ ratio: 1 });
    await expect.poll(() => uncovered(close)).toBe(true);
    await close.tap();
    await expect(open).toBeInViewport({ ratio: 1 });
    await expect.poll(() => uncovered(open)).toBe(true);
  });
}

test("text at 200 %: the calendar can be read beside the footer at 844x390", async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openLargeText(page);
  const tableBox = page
    .locator("table", { has: page.getByRole("cell", { name: /./ }) })
    .first()
    .locator("xpath=..");
  // The date of the first Frist; the rest of a row scrolls sideways inside the table's box.
  const date = page.getByRole("cell").first();
  // The fonts decide the height of the header above the table.
  await expect(page.getByRole("cell").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  // A real wheel scroll beside the table, as a reader scrolls the page: its box to the top.
  await page.mouse.move(835, 10);
  await page.mouse.wheel(0, (await tableBox.boundingBox())!.y);
  await expect(date).toBeInViewport({ ratio: 1 });
  expect(await uncovered(date)).toBe(true);
  // The table's box is high enough for several rows.
  expect(await tableBox.evaluate((e) => e.clientHeight)).toBeGreaterThan(250);
});

// What a release shows: a full commit id and a branch name, neither with a place to break.
const BUILD = {
  build_date: "2026-12-23T10:00:00Z",
  commit_id: "d6404b6a1c9e4f0b8a7d2c3e5f6a7b8c9d0e1f2a",
  version_tag: "v0.12.0-rc2",
  build_branch: "dependabot_npm_and_yarn_sveltejs_vite_plugin_svelte_7",
};

for (const viewport of PHONES) {
  const size = `${viewport.width}x${viewport.height}`;

  test(`/version/ wraps a full-length commit id at ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.route(
      (url) => url.pathname === "/version.json",
      (route) => route.fulfill({ json: BUILD }),
    );
    await openPage(page, "/version/");

    for (const text of [BUILD.commit_id, BUILD.build_branch]) {
      const value = page.getByText(text, { exact: true });
      expect(await value.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(
        0,
      );
      const box = (await value.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    }
    // The labels beside the long values stay on one line. The box of the text: the
    // label's own box is stretched to the height of its row.
    for (const label of ["commit ID:", "build branch:"]) {
      const lines = await page.getByText(label).evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getClientRects().length;
      });
      expect(lines).toBe(1);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(viewport.width);
  });
}

// Number() writes a hand-made year in up to 24 characters without a space.
for (const viewport of PHONES) {
  test(`calendar title: a long ?jahr= does not widen the page at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openPage(page, "/fristenkalender/?jahr=-123456789012345680000");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "-123456789012345680000",
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(viewport.width);
  });
}

async function openWithText(page: Page, percent: number, url = CALENDAR) {
  await page.addInitScript((size) => {
    document.addEventListener("DOMContentLoaded", () => {
      document.documentElement.style.fontSize = `${size}%`;
    });
  }, percent);
  await openPage(page, url);
}

// From md the calendar is a fixed shell. Where header, title and footers would leave the table
// less than 12rem, the shell grows and the page scrolls.
for (const { width, height, text } of [
  { width: 768, height: 400, text: 100 },
  { width: 844, height: 390, text: 100 },
  { width: 1024, height: 500, text: 100 },
  { width: 768, height: 1024, text: 150 },
]) {
  test(`calendar page: the table keeps its height at ${width}x${height}, text ${text} %`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await openWithText(page, text);
    const frame = page.locator("table:has(thead)").locator("..");
    expect(await frame.evaluate((e) => e.clientHeight)).toBeGreaterThanOrEqual(
      (12 * 16 * text) / 100,
    );

    // A finger beside the table scrolls the page to its end.
    await expect(async () => {
      await swipe(page, height * 0.8, height * 0.2, width - 10);
      expect(await leftToScroll(page)).toBeLessThan(1);
    }).toPass({ timeout: 10000 });
    await expect(page.getByRole("link", { name: "Impressum" })).toBeInViewport({
      ratio: 1,
    });
  });
}

test("calendar page: no page scroll in a desktop window that has room for the table", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await openPage(page, CALENDAR);
  expect(await leftToScroll(page)).toBe(0);
});

// With enlarged text the header reaches down to the closed Glossar in these heights.
for (const viewport of [
  { width: 768, height: 610 },
  { width: 1280, height: 596 },
  { width: 1280, height: 610 },
  { width: 1280, height: 633 },
]) {
  test(`text at 200 %: the Glossar button is clear of the header at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openLargeText(page);
    const { open, close } = glossary(page);
    await expect(open).toBeInViewport({ ratio: 1 });
    await expect.poll(() => uncovered(open)).toBe(true);
    await tapHere(page, open);
    await expect(close).toBeInViewport({ ratio: 1 });
  });
}

// The other pages scroll inside a box above the app pills and the legal footer. With enlarged text
// those are higher than a low window: the box keeps 12rem and the document scrolls too.
for (const viewport of [
  { width: 768, height: 400 },
  { width: 844, height: 390 },
  { width: 1024, height: 500 },
]) {
  const { width, height } = viewport;
  for (const { path, name, target } of [
    {
      path: "/",
      name: "Jetzt öffnen",
      target: (page: Page) =>
        page.getByRole("button", { name: "Jetzt öffnen" }),
    },
    {
      path: "/werktage/",
      name: "the number field",
      target: (page: Page) =>
        page.getByRole("textbox", { name: "Anzahl Werktage" }),
    },
    {
      path: "/mcp-info/",
      name: "the heading",
      target: (page: Page) =>
        page.getByRole("heading", { name: "MCP-Integration" }),
    },
    {
      path: "/version/",
      name: "the build branch",
      target: (page: Page) => page.getByText("build branch:"),
    },
  ]) {
    test(`text at 200 %: ${path} reaches ${name} at ${width}x${height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openWithText(page, 200, path);
      const element = target(page);

      // Swipes of a finger towards the element, at the left edge, where no control is, and in the
      // upper part of the window: there they scroll the box the element lies in.
      await expect(async () => {
        const box = (await element.boundingBox())!;
        const up = box.y + box.height / 2 > height / 2;
        const seen = await element.evaluate(
          (e) =>
            new Promise<number>((resolve) =>
              new IntersectionObserver(([entry]) =>
                resolve(entry.intersectionRatio),
              ).observe(e),
            ),
        );
        if (seen < 1) {
          await swipe(
            page,
            height * (up ? 0.6 : 0.1),
            height * (up ? 0.1 : 0.6),
            10,
          );
        }
        await expect(element).toBeInViewport({ ratio: 1, timeout: 500 });
      }).toPass({ timeout: 15000 });
      expect(await uncovered(element)).toBe(true);

      await expect(async () => {
        await swipe(page, height * 0.8, height * 0.2, 10);
        expect(await leftToScroll(page)).toBeLessThan(1);
      }).toPass({ timeout: 15000 });
      await expect(
        page.getByRole("link", { name: "Impressum" }),
      ).toBeInViewport({ ratio: 1 });
    });
  }
}

for (const path of ["/", "/werktage/", "/mcp-info/", "/version/"]) {
  test(`no page scroll of ${path} in a desktop window at 100 % text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await openPage(page, path);
    expect(await leftToScroll(page)).toBe(0);
  });
}

// Every visible control of the calendar header: inside the screen, on no other one, and each
// select wide enough for its value.
const headerFaults = (page: Page) =>
  page.evaluate(() => {
    const header = document.querySelector("header")!;
    const width = document.documentElement.clientWidth;
    const title = document.createRange();
    title.selectNodeContents(
      [...header.querySelectorAll("span")].find(
        (e) => e.textContent!.trim() === "Digitaler Fristenkalender",
      )!,
    );
    const controls: [string, DOMRect][] = [
      ["title", title.getBoundingClientRect()],
      ...[...header.querySelectorAll("a, button, select")]
        .filter((e) => !e.closest("#mcp-panel") && e.getClientRects().length)
        .map((e): [string, DOMRect] => [
          e.id || e.getAttribute("aria-label") || e.getAttribute("title")!,
          e.getBoundingClientRect(),
        ]),
    ];
    const faults: string[] = [];
    controls.forEach(([name, a], i) => {
      if (a.left < 0 || a.right > width) faults.push(`${name} outside`);
      for (const [other, b] of controls.slice(i + 1)) {
        if (
          a.left < b.right - 0.5 &&
          b.left < a.right - 0.5 &&
          a.top < b.bottom - 0.5 &&
          b.top < a.bottom - 0.5
        ) {
          faults.push(`${name} on ${other}`);
        }
      }
    });
    for (const select of header.querySelectorAll("select")) {
      // The width the select would take for its value alone.
      const clone = select.cloneNode(false) as HTMLSelectElement;
      clone.removeAttribute("id");
      clone.append(select.selectedOptions[0].cloneNode(true));
      clone.style.cssText = "width:auto;position:absolute";
      select.parentElement!.append(clone);
      const needed = clone.getBoundingClientRect().width;
      clone.remove();
      if (needed > select.getBoundingClientRect().width + 0.5) {
        faults.push(`${select.id} cut off`);
      }
    }
    return faults;
  });

// The longest month and topic.
const LONG_VALUES =
  "/fristenkalender/?jahr=2026&monat=september&netzzugangsthemen=geli-gas";

for (const viewport of [
  { width: 320, height: 640 },
  { width: 360, height: 640 },
  { width: 768, height: 400 },
  { width: 768, height: 1024 },
  { width: 844, height: 390 },
  { width: 1024, height: 768 },
  { width: 1280, height: 600 },
  { width: 1920, height: 1080 },
]) {
  const size = `${viewport.width}x${viewport.height}`;

  test(`text at 200 %: all header controls can be used at ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openWithText(page, 200, LONG_VALUES);
    await expect(page.locator("#month-select")).toHaveValue("09");
    expect(await headerFaults(page)).toEqual([]);
  });
}

for (const viewport of [
  { width: 320, height: 640 },
  { width: 768, height: 1024 },
  { width: 1280, height: 600 },
]) {
  const size = `${viewport.width}x${viewport.height}`;

  test(`text at 200 %: the open Glossar has each term above its text at ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openWithText(page, 200);
    const { open, panel, lastRow } = glossary(page);
    await open.click();
    await expect.poll(async () => (await panel.boundingBox())!.x).toBe(0);
    expect(await panel.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
    const table = (await panel.locator("table").boundingBox())!;
    const term = (await lastRow.boundingBox())!;
    const text = (await panel
      .getByRole("cell", { name: "Übertragungsnetzbetreiber" })
      .boundingBox())!;
    expect(text.width).toBe(table.width);
    expect(text.y).toBeGreaterThanOrEqual(term.y + term.height);
  });
}

// The closed Glossar button on load: below the header, with nothing on it.
for (const { width, height, text } of [
  { width: 320, height: 480, text: 200 },
  { width: 375, height: 548, text: 200 },
  { width: 500, height: 500, text: 200 },
  { width: 768, height: 640, text: 200 },
  { width: 800, height: 640, text: 175 },
  { width: 768, height: 360, text: 200 },
  { width: 912, height: 390, text: 200 },
  { width: 912, height: 660, text: 200 },
  { width: 900, height: 650, text: 200 },
  { width: 920, height: 660, text: 200 },
  { width: 920, height: 700, text: 200 },
]) {
  test(`text at ${text} %: the closed Glossar button is free at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await openWithText(page, text);
    const { open } = glossary(page);
    await expect(async () => {
      const header = (await page.locator("header").boundingBox())!;
      const button = (await open.boundingBox())!;
      expect(button.y).toBeGreaterThanOrEqual(header.y + header.height - 0.5);
      expect(button.y + button.height).toBeLessThanOrEqual(height);
      expect(await uncovered(open)).toBe(true);
    }).toPass({ timeout: 5000 });
  });
}

// Widths at which "September" was cut off just above the narrowest phones.
for (const { width, text } of [
  { width: 338, text: 125 },
  { width: 375, text: 140 },
  { width: 405, text: 150 },
  { width: 461, text: 175 },
]) {
  test(`text at ${text} %: all header controls can be used at ${width}x740`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 740 });
    await openWithText(page, text, LONG_VALUES);
    expect(await headerFaults(page)).toEqual([]);
  });
}

for (const text of [160, 170]) {
  test(`text at ${text} %: the open Glossar does not scroll sideways at 768x1024`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await openWithText(page, text);
    const { open, panel } = glossary(page);
    await open.click();
    await expect.poll(async () => (await panel.boundingBox())!.x).toBe(0);
    expect(await panel.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
  });
}

// A classic scroll bar takes about 17 px of the header's width, not of the media query's.
test("calendar header: one row of selects at 768 px with a classic scroll bar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await openPage(page, CALENDAR);
  await page.addStyleTag({ content: "body { margin-right: 17px !important }" });
  const top = async (id: string) => (await page.locator(id).boundingBox())!.y;
  await expect.poll(() => top("#type-select")).toBe(await top("#year-select"));
});

// From 856 px the selects shrink (down to 8.5rem) to keep the buttons beside them.
for (const width of [856, 900, 1024, 1100]) {
  test(`calendar header: one row at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 768 });
    await openPage(page, LONG_VALUES);
    await expect
      .poll(async () => (await page.locator("header").boundingBox())!.height)
      .toBe(80);
    expect(await headerFaults(page)).toEqual([]);
  });
}

// Enlarged text on a phone: long words break, nothing is wider than the screen. With a website ID
// the footer has its longest word, "Reichweitenmessung" (fillFooter).
const expectNotSideways = async (page: Page) => {
  const { width } = page.viewportSize()!;
  // Under isMobile window.innerWidth grows with the page: compare with the configured width.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    width,
  );
  expect(await outsideSideways(page)).toEqual([]);
};

for (const viewport of [SMALL_PHONE, ...PHONES, { width: 520, height: 800 }]) {
  const size = `${viewport.width}x${viewport.height}`;

  for (const path of ["/", "/mcp-info/", "/reichweitenmessung/", CALENDAR]) {
    test(`text at 200 %: ${path.split("?")[0]} does not scroll sideways with a website ID at ${size}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await fillFooter(page);
      await openWithText(page, 200, path);
      await expect(page.getByText("(API: v2.7.0)")).toBeVisible();
      await expectNotSideways(page);
    });
  }
}

for (const width of [320, 338]) {
  test(`/reichweitenmessung/ does not scroll sideways at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 640 });
    await fillFooter(page);
    await openPage(page, "/reichweitenmessung/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNotSideways(page);
  });
}

// Chrome < 129, Firefox < 133 and Safari < 18.4 apply layout containment to a size container:
// a fixed panel inside one hangs from it and scrolls away with the page. Emulated here.
for (const { viewport, path } of [
  ...[...PHONES, { width: 375, height: 667 }].map((viewport) => ({
    viewport,
    path: CALENDAR,
  })),
  { viewport: { width: 375, height: 667 }, path: "/werktage/" },
]) {
  test(`MCP panel: stays fixed where a container contains its layout on ${path.split("?")[0]} at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const { dialog } = await openMcpPanel(page, path);
    await page.evaluate(() => {
      for (const e of document.querySelectorAll<HTMLElement>("body *")) {
        if (getComputedStyle(e).containerType !== "normal") {
          e.style.contain = "layout";
        }
      }
    });
    const before = (await dialog.boundingBox())!;
    await page.evaluate(() => window.scrollTo(0, 500));
    expect(await scrolled(page)).toBeGreaterThan(0);
    expect(await dialog.boundingBox()).toEqual(before);
  });
}

// With enlarged text the header reaches down over the middle of the screen: the closed label sits
// below it too, not only the button.
for (const { width, height, text } of [
  { width: 360, height: 640, text: 150 },
  { width: 360, height: 640, text: 200 },
  { width: 375, height: 667, text: 150 },
  { width: 375, height: 667, text: 200 },
]) {
  test(`text at ${text} %: the closed Glossar label is below the header at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await openWithText(page, text);
    const { open } = glossary(page);
    const label = page.getByText("GLOSSAR");
    await expect(async () => {
      const header = (await page.locator("header").boundingBox())!;
      const box = (await label.boundingBox())!;
      // 1 px: at 360x640 the button is at the bottom of the screen and cannot give more.
      expect(box.y).toBeGreaterThanOrEqual(header.y + header.height - 1);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      await expect(open).toBeInViewport({ ratio: 1 });
      expect(await uncovered(open)).toBe(true);
    }).toPass({ timeout: 5000 });
  });
}

// Enlarged text makes the open drawer and the MCP panel larger than many windows.
for (const { width, height, text } of [
  { width: 768, height: 400, text: 175 },
  { width: 768, height: 400, text: 200 },
  { width: 768, height: 1024, text: 150 },
  { width: 768, height: 1024, text: 200 },
  { width: 1280, height: 600, text: 200 },
  { width: 1920, height: 1080, text: 150 },
  { width: 1920, height: 1080, text: 200 },
]) {
  const size = `${width}x${height}, text ${text} %`;

  test(`open Glossar: inside the window down to its last row at ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await openWithText(page, text);
    const { open, panel } = glossary(page);
    await open.click();
    await expect.poll(async () => (await panel.boundingBox())!.x).toBe(0);
    const box = (await panel.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    await panel.evaluate((e) => (e.scrollTop = e.scrollHeight));
    const lastText = panel.getByRole("cell", {
      name: "Übertragungsnetzbetreiber",
    });
    await expect(lastText).toBeInViewport({ ratio: 1 });
    expect(await uncovered(lastText)).toBe(true);
  });

  for (const url of [CALENDAR, "/werktage/"]) {
    test(`MCP panel: every control can be reached on ${url.split("?")[0]} at ${size}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openWithText(page, text, url);
      await page
        .getByRole("button", { name: "Mit KI-Agent verbinden" })
        .press("Enter");
      const dialog = page.getByRole("dialog", {
        name: "Mit KI-Agent verbinden",
      });
      const box = (await dialog.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      for (const item of await dialog.locator("button:visible, a").all()) {
        // The first line of a link that wraps: the middle of its whole box may be beside it.
        const hit = await item.evaluate((e) => {
          e.scrollIntoView({ block: "center" });
          const r = e.getClientRects()[0];
          const at = document.elementFromPoint(
            r.x + r.width / 2,
            r.y + r.height / 2,
          );
          return (
            r.x >= 0 &&
            r.right <= innerWidth &&
            !!at &&
            (e === at || e.contains(at))
          );
        });
        expect(hit).toBe(true);
      }
    });
  }
}

test("/version/ at 300 % text: the last line can be reached in a low window", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 400 });
  await page.route(
    (url) => url.pathname === "/version.json",
    (route) => route.fulfill({ json: BUILD }),
  );
  await openWithText(page, 300, "/version/");
  const last = page.getByText(BUILD.build_branch, { exact: true });
  await last.scrollIntoViewIfNeeded();
  await expect.poll(() => uncovered(last)).toBe(true);
});
