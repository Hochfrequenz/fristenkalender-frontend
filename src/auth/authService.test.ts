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
    for (const storage of [window.localStorage, window.sessionStorage]) {
      vi.spyOn(storage, "setItem").mockImplementation(denied);
      vi.spyOn(storage, "removeItem").mockImplementation(denied);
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
