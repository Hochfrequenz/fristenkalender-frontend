// @vitest-environment happy-dom
import { get } from "svelte/store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import auth from "#src/auth/authService.ts";
import { error, isAuthenticated } from "#src/store.ts";

// The login service is simulated: no request leaves the test.
const client = vi.hoisted(() => ({
  loginWithRedirect: vi.fn(),
  handleRedirectCallback: vi.fn(),
  logout: vi.fn(),
  isAuthenticated: vi.fn(),
  getUser: vi.fn(),
}));

vi.mock("@auth0/auth0-spa-js", () => ({
  Auth0Client: class {},
  createAuth0Client: async () => client,
}));

const denied = () => {
  throw new window.DOMException("The operation is insecure.", "SecurityError");
};

// The two ways a browser refuses: no access to the storage at all, or a full or read-only one.
const BLOCKED = {
  "reading window.localStorage and window.sessionStorage throws": () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(denied);
    vi.spyOn(window, "sessionStorage", "get").mockImplementation(denied);
  },
  "setItem and removeItem throw": () => {
    // A stand-in: happy-dom's Storage is a proxy, and spies on its methods outlive restoreAllMocks.
    const full = { getItem: () => null, setItem: denied, removeItem: denied };
    for (const storage of ["localStorage", "sessionStorage"] as const) {
      vi.spyOn(window, storage, "get").mockReturnValue(
        full as unknown as typeof window.localStorage,
      );
    }
  },
};

beforeEach(async () => {
  client.isAuthenticated.mockResolvedValue(true);
  client.getUser.mockResolvedValue({ email: "someone@example.com" });
  client.handleRedirectCallback.mockResolvedValue({
    appState: { returnTo: "/werktage/" },
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  await auth.createClient();
  error.set(null);
  isAuthenticated.set(false);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe.each(Object.entries(BLOCKED))("when %s", (_, block) => {
  beforeEach(block);

  it("does not throw when the return path cannot be remembered", () => {
    expect(() => auth.rememberReturnTo("/werktage/")).not.toThrow();
  });

  it("starts the login", async () => {
    await auth.loginWithRedirect();

    expect(client.loginWithRedirect).toHaveBeenCalledOnce();
    expect(get(error)).toBeNull();
  });

  it("completes a return from the login", async () => {
    await expect(auth.handleRedirectCallback()).resolves.toBe("/werktage/");

    expect(get(isAuthenticated)).toBe(true);
    expect(get(error)).toBeNull();
  });

  it("logs out", async () => {
    await auth.logout();

    expect(client.logout).toHaveBeenCalledOnce();
  });

  it("checks the session without throwing", async () => {
    await expect(auth.checkAuth()).resolves.toBe(false);
  });
});

const START_FAILED =
  "Die Anmeldung konnte nicht gestartet werden. Bitte laden Sie die Seite neu und versuchen Sie es erneut.";
const STORAGE_BLOCKED =
  "Die Anmeldung konnte nicht gestartet werden, weil Ihr Browser das Speichern von Website-Daten blockiert. Bitte erlauben Sie Cookies und Website-Daten für diese Seite und versuchen Sie es erneut.";

// The login keeps its transaction in sessionStorage: without it, no reload helps.
describe("when the login cannot be started", () => {
  beforeEach(() => {
    client.loginWithRedirect.mockRejectedValue(new Error("failed"));
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it.each(Object.entries(BLOCKED))(
    "names the browser storage as the cause: %s",
    async (_, block) => {
      block();

      await auth.loginWithRedirect();

      expect(get(error)).toBe(STORAGE_BLOCKED);
    },
  );

  it.each([
    ["the storage works", () => {}],
    [
      // The login does not need window.localStorage to start.
      "only window.localStorage throws",
      () => {
        vi.spyOn(window, "localStorage", "get").mockImplementation(denied);
      },
    ],
  ])("advises a reload when %s", async (_, block) => {
    block();

    await auth.loginWithRedirect();

    expect(get(error)).toBe(START_FAILED);
  });
});
