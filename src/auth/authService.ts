import type { LogoutOptions } from "@auth0/auth0-spa-js";
import { Auth0Client, createAuth0Client, User } from "@auth0/auth0-spa-js";
import { get } from "svelte/store";

import config from "#src/auth/auth_config.ts";
import { error, isAuthenticated, user } from "#src/store.ts";

let auth0Client: Auth0Client;

// Where a logged-out visitor was headed before the auth guard sent them to the landing page.
// sessionStorage, not appState alone: the guard runs before the user clicks "log in".
const RETURN_TO_KEY = "auth:returnTo";

type AppState = { returnTo?: string };

/** Accepts only in-app paths, so a crafted value cannot redirect off-site. */
function isSafeReturnTo(path: unknown): path is string {
  if (
    typeof path !== "string" ||
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.startsWith("/\\")
  ) {
    return false;
  }
  // The URL parser drops tabs and newlines, so "/\t/evil.example" would become "//evil.example":
  // only accept paths that really stay on this origin.
  try {
    return (
      new URL(path, window.location.origin).origin === window.location.origin
    );
  } catch {
    return false;
  }
}

// Set once logout starts: the store change makes the guard try to remember the page being left,
// and the next login should not return to it. The page navigates away, so it never resets.
let isLoggingOut = false;

/**
 * For storage accesses the app can do without. A browser that blocks storage throws, already on
 * reading `window.localStorage`; that must not stop the guard, the login or the logout.
 */
function bestEffort<T>(access: () => T): T | undefined {
  try {
    return access();
  } catch (e) {
    console.warn(e);
    return undefined;
  }
}

function rememberReturnTo(path: string): void {
  if (!isLoggingOut && isSafeReturnTo(path)) {
    bestEffort(() => window.sessionStorage.setItem(RETURN_TO_KEY, path));
  }
}

/** The login keeps its transaction in sessionStorage: without it, no reload helps. */
function canStartLoginWithStorage(): boolean {
  const probe = "auth:probe";
  return (
    bestEffort(() => {
      window.sessionStorage.setItem(probe, probe);
      window.sessionStorage.removeItem(probe);
      return true;
    }) ?? false
  );
}

function isDevelopmentEnvironment(): boolean {
  return import.meta.env.DEV || window.location.hostname === "localhost";
}

async function createClient(): Promise<Auth0Client> {
  // set status = "authenticated" for local development
  if (isDevelopmentEnvironment()) {
    isAuthenticated.set(true);
    user.set({ email: "local@development.com" });
  }

  auth0Client = await createAuth0Client({
    domain: config.domain,
    clientId: config.clientId,
    authorizationParams: {
      redirect_uri: window.location.origin,
    },
    cacheLocation: "localstorage",
    useRefreshTokens: true,
  });

  return auth0Client;
}

/** Redirects to the login provider; if that cannot be started, the `error` store says so. */
async function loginWithRedirect(): Promise<void> {
  const isRetry = get(error) !== null;
  error.set(null);
  // A retry can fail at once with the same text: leave the gap long enough to be seen.
  if (isRetry) {
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  try {
    // Creating the client at page load may have failed; try again.
    if (!auth0Client) {
      await createClient();
    }
    const returnTo =
      bestEffort(() => window.sessionStorage.getItem(RETURN_TO_KEY)) ??
      undefined;
    await auth0Client.loginWithRedirect<AppState>({ appState: { returnTo } });
  } catch (e) {
    console.error(e);
    error.set(
      canStartLoginWithStorage()
        ? "Die Anmeldung konnte nicht gestartet werden. Bitte laden Sie die Seite neu und versuchen Sie es erneut."
        : "Die Anmeldung konnte nicht gestartet werden, weil Ihr Browser das Speichern von Website-Daten blockiert. Bitte erlauben Sie Cookies und Website-Daten für diese Seite und versuchen Sie es erneut.",
    );
  }
}

/** Says in the `error` store that the return from the login failed. */
function reportFailedReturn(): void {
  error.set("Die Anmeldung ist fehlgeschlagen. Bitte versuchen Sie es erneut.");
}

/** Completes the login and returns the in-app path the user originally asked for, if any. */
async function handleRedirectCallback(): Promise<string | undefined> {
  try {
    const { appState } = await auth0Client.handleRedirectCallback<AppState>();
    await updateAuthStore();
    bestEffort(() => window.sessionStorage.removeItem(RETURN_TO_KEY));
    return isSafeReturnTo(appState?.returnTo) ? appState.returnTo : undefined;
  } catch (e) {
    console.error(e);
    reportFailedReturn();
    return undefined;
  }
}

async function logout(): Promise<void> {
  const logoutOptions: LogoutOptions = {
    logoutParams: {
      returnTo: window.location.origin,
    },
  };
  isLoggingOut = true;
  bestEffort(() => window.sessionStorage.removeItem(RETURN_TO_KEY));
  await auth0Client.logout(logoutOptions);
  user.set({});
  isAuthenticated.set(false);
}

async function updateAuthStore(): Promise<void> {
  const authenticated = await auth0Client.isAuthenticated();
  isAuthenticated.set(authenticated);

  if (authenticated) {
    const userData = await auth0Client.getUser();
    user.set(userData as User);
    bestEffort(() => window.localStorage.setItem("isLoggedIn", "true"));
  } else {
    user.set({});
    bestEffort(() => window.localStorage.removeItem("isLoggedIn"));
  }
}

async function checkAuth(): Promise<boolean> {
  const isLoggedIn =
    bestEffort(() => window.localStorage.getItem("isLoggedIn")) === "true";
  if (isLoggedIn) {
    await updateAuthStore();
  }
  return isLoggedIn;
}

const auth = {
  createClient,
  loginWithRedirect,
  handleRedirectCallback,
  reportFailedReturn,
  rememberReturnTo,
  logout,
  updateAuthStore,
  checkAuth,
};

export default auth;
