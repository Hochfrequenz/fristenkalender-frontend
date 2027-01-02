import type { Page } from "@playwright/test";

import { expect, test } from "../fixtures/test-fixtures";

// localhost counts as logged in, so these open 127.0.0.1.
const APP = "http://127.0.0.1:4173";
const LANDING_URL = `${APP}/`;
// The login service is simulated: no request reaches a real tenant.
const PROVIDER = "login.invalid";
const DEEP_LINKS = ["/fristenkalender/", "/werktage/"];
// No advice to reload: that cannot help while the browser refuses to store.
const STORAGE_BLOCKED =
  "Die Anmeldung konnte nicht gestartet werden, weil Ihr Browser das Speichern von Website-Daten blockiert. Bitte erlauben Sie Cookies und Website-Daten für diese Seite und versuchen Sie es erneut.";

type Blocked = "everything" | "localStorage" | "writing";

// The three ways a browser refuses:
// - cookies and website data blocked: reading window.localStorage already throws, no cookies;
// - only window.localStorage throws;
// - storage full or read-only: only writing throws.
async function block(page: Page, what: Blocked) {
  await page.addInitScript((what) => {
    const denied = () => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    };
    if (what === "writing") {
      Storage.prototype.setItem = denied;
      return;
    }
    Object.defineProperty(window, "localStorage", { get: denied });
    if (what === "everything") {
      Object.defineProperty(window, "sessionStorage", { get: denied });
      Object.defineProperty(document, "cookie", {
        get: () => "",
        set: () => {},
      });
    }
  }, what);
}

/** Records page errors and the visits of the login service, which answers with an empty page. */
async function watch(page: Page) {
  const seen = { errors: [] as string[], logins: [] as string[] };
  page.on("pageerror", (e) => seen.errors.push(e.message));
  await page.addInitScript((domain) => {
    window.__APP_CONFIG__ = { auth0Domain: domain, auth0ClientId: "test" };
  }, PROVIDER);
  await page.route(`https://${PROVIDER}/**`, async (route) => {
    seen.logins.push(route.request().url());
    await route.fulfill({ contentType: "text/html", body: "Login" });
  });
  return seen;
}

async function expectLandingPage(page: Page) {
  await expect(
    page.getByRole("button", { name: "Jetzt öffnen" }),
  ).toBeVisible();
  await expect(page).toHaveURL(LANDING_URL);
  await expect(page.getByText("Loading...")).toHaveCount(0);
}

for (const [what, canStartLogin] of [
  ["everything", false],
  ["writing", false],
  ["localStorage", true],
] as const) {
  for (const path of DEEP_LINKS) {
    test(`blocked storage (${what}): ${path} ends on the landing page`, async ({
      page,
    }) => {
      await block(page, what);
      const seen = await watch(page);
      await page.goto(APP + path);

      await expectLandingPage(page);
      await expect(page.getByRole("alert")).toHaveCount(0);
      // No login by itself, so no loop.
      expect(seen.logins).toEqual([]);

      await page.getByRole("button", { name: "Jetzt öffnen" }).click();
      if (canStartLogin) {
        await page.waitForURL(`https://${PROVIDER}/authorize?**`);
      } else {
        await expect(page.getByRole("alert")).toHaveText(STORAGE_BLOCKED);
        expect(seen.logins).toEqual([]);
      }
      expect(seen.errors).toEqual([]);
    });
  }
}

test("blocked storage: a return from the login says that it failed", async ({
  page,
}) => {
  await block(page, "everything");
  const seen = await watch(page);
  await page.goto(`${LANDING_URL}?code=x&state=y`);

  await expectLandingPage(page);
  await expect(page.getByRole("alert")).toHaveText(
    "Die Anmeldung ist fehlgeschlagen. Bitte versuchen Sie es erneut.",
  );
  expect(seen.logins).toEqual([]);
  expect(seen.errors).toEqual([]);
});

const base64url = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

test("working storage: the deep link opens after the login and stays open", async ({
  page,
}) => {
  const seen = await watch(page);
  await page.route("**/api/**", (route) => route.fulfill({ json: [] }));
  // Registered after watch(), so it answers first: a login service that signs everybody in.
  let nonce = "";
  await page.route(`https://${PROVIDER}/**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/authorize") {
      seen.logins.push(url.href);
      nonce = url.searchParams.get("nonce")!;
      const back = `${url.searchParams.get("redirect_uri")}/?code=c&state=${encodeURIComponent(url.searchParams.get("state")!)}`;
      await route.fulfill({ status: 302, headers: { location: back } });
      return;
    }
    const now = Math.floor(Date.now() / 1000);
    // The browser SDK checks the claims of the ID token, not its signature.
    const idToken = [
      base64url({ alg: "RS256", typ: "JWT" }),
      base64url({
        iss: `https://${PROVIDER}/`,
        aud: "test",
        sub: "test|1",
        nonce,
        iat: now,
        exp: now + 3600,
      }),
      "signature",
    ].join(".");
    await route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: {
        id_token: idToken,
        access_token: "access",
        refresh_token: "refresh",
        expires_in: 3600,
        token_type: "Bearer",
      },
    });
  });

  await page.goto(`${APP}/werktage/`);
  await expectLandingPage(page);
  await page.getByRole("button", { name: "Jetzt öffnen" }).click();

  await expect(page).toHaveURL(`${APP}/werktage/`);
  await page.goto(`${APP}/fristenkalender/`);
  await expect(page.locator("#month-select")).toBeVisible();
  await expect(page).toHaveURL(/\/fristenkalender\//);
  expect(seen.logins).toHaveLength(1);
  expect(seen.errors).toEqual([]);
});
