// Umami reach measurement (Reichweitenmessung), self-hosted by Hochfrequenz.
//
// Contract of the platform (hf-apps-collection, stacks/umami/README.md):
//   - the tracker is https://analytics.hochfrequenz.app/script.js; it derives the collect host
//     from its own src, so no data-host-url is needed;
//   - the website ID comes ONLY from the runtime configuration (window.__APP_CONFIG__,
//     rendered by docker/entrypoint.sh from APP_UMAMI_WEBSITE_ID). There is deliberately no
//     build-time fallback: an empty ID means the tracker is never loaded and no Reichweitenmessung
//     UI is shown (footer link, opt-out page). That is the on/off switch — production gets the ID
//     only after the data protection officer has signed off.
//
// beforeSend strips what the data protection officer asked us not to transmit (screen size and
// language) and reduces url/referrer to an allowlist of query parameters, so tokens from the
// Auth0 redirect or anything personal typed into a URL never reach the analytics server.

export const UMAMI_SCRIPT_URL = "https://analytics.hochfrequenz.app/script.js";

/** localStorage key the Umami tracker checks before sending anything. */
export const UMAMI_OPT_OUT_KEY = "umami.disabled";

/** Name under which the hook is exposed on window for data-before-send. */
const BEFORE_SEND_GLOBAL = "umamiBeforeSend";

/**
 * Query parameters kept in url and referrer. They are the app's own navigation state
 * (src/routes/fristenkalender/+page.svelte) and say which part of the calendar is used:
 *   - jahr:              year shown, e.g. 2026
 *   - monat:             month shown, e.g. "januar"
 *   - netzzugangsthemen: topic filter, e.g. "geli-gas"
 * Auth parameters (code, state, error, …) must never be added here.
 */
export const ALLOWED_QUERY_PARAMS: ReadonlySet<string> = new Set([
  "jahr",
  "monat",
  "netzzugangsthemen",
]);

const MAX_VALUE_LENGTH = 100;

/**
 * Checked on the NORMALISED value (see normaliseValue), without \b: a word boundary does not
 * fall between a letter and a digit, so "malo51238696781" would slip through.
 */
// No lookbehind `(?<!…)`: a SyntaxError in Safari before 16.4 that would break the whole bundle.
const SENSITIVE_VALUE_PATTERNS: readonly RegExp[] = [
  /(?:^|\D)\d{11}(?!\d)/, // MaLo-ID
  /DE[0-9A-Z]{31}/i, // Zählpunktbezeichnung / MeLo-ID
  // Any run of 10+ digits: catches split-up IDs ("512 386 967 81") and the 10-digit tail of
  // NeLo/TR/SR-IDs, which this app does not know but which must not leak either.
  /\d{10,}/,
];

/** Removes the separators people use to group IDs, so "512.3869.6781" is checked as digits. */
function normaliseValue(value: string): string {
  return value.replace(/[\s._/-]/g, "");
}

declare global {
  interface Window {
    umamiBeforeSend?: typeof beforeSend;
  }
}

export type UmamiPayload = {
  url?: string;
  referrer?: string;
  screen?: string;
  language?: string;
  [key: string]: unknown;
};

function isAllowedValue(value: string): boolean {
  if (
    value.length > MAX_VALUE_LENGTH ||
    value.includes("@") ||
    /%[0-9a-f]{2}/i.test(value)
  ) {
    // An "@" in the raw value is enough to treat it as an e-mail address. A value that is
    // still percent-encoded after decoding (e.g. "%2540") could hide one: fail closed.
    return false;
  }
  const normalised = normaliseValue(value);
  return !SENSITIVE_VALUE_PATTERNS.some((pattern) => pattern.test(normalised));
}

/** Drops everything from the first "?" or "#" on: the fallback when anything goes wrong. */
function stripQueryAndHash(url: string): string {
  return url.split(/[?#]/, 1)[0];
}

/**
 * Removes the hash and every query parameter outside the allowlist. Works on the string so a
 * relative url stays relative and an absolute one absolute, with nothing else normalised.
 */
export function sanitizeUrl(url: string): string {
  if (!url) {
    return url;
  }
  try {
    const withoutHash = url.split("#", 1)[0];
    const queryStart = withoutHash.indexOf("?");
    if (queryStart === -1) {
      return withoutHash;
    }
    const path = withoutHash.slice(0, queryStart);
    const params = new URLSearchParams(withoutHash.slice(queryStart + 1));
    const kept = new URLSearchParams();
    for (const [key, value] of params) {
      if (ALLOWED_QUERY_PARAMS.has(key) && isAllowedValue(value)) {
        kept.append(key, value);
      }
    }
    const query = kept.toString();
    return query ? `${path}?${query}` : path;
  } catch {
    return stripQueryAndHash(url);
  }
}

/** Hook for the tracker's data-before-send. Must never break the app, so it never throws. */
export function beforeSend(type: string, payload: UmamiPayload): UmamiPayload {
  if (!payload || typeof payload !== "object") {
    return payload;
  }
  try {
    delete payload.screen;
    delete payload.language;
    if (typeof payload.url === "string") {
      payload.url = sanitizeUrl(payload.url);
    }
    if (typeof payload.referrer === "string") {
      payload.referrer = sanitizeUrl(payload.referrer);
    }
  } catch {
    // sanitizeUrl does not throw; this only guards against exotic payload objects.
    if (typeof payload.url === "string") {
      payload.url = stripQueryAndHash(payload.url);
    }
    if (typeof payload.referrer === "string") {
      payload.referrer = stripQueryAndHash(payload.referrer);
    }
  }
  return payload;
}

/** The website ID from the runtime configuration, or "" when measurement is switched off. */
export function getUmamiWebsiteId(win: typeof window = window): string {
  const id = win.__APP_CONFIG__?.umamiWebsiteId;
  return typeof id === "string" ? id.trim() : "";
}

/**
 * Loads the tracker once, if a website ID is configured. Without one it does nothing at all:
 * no script tag, no request, no log line.
 */
export function initUmami(win: typeof window = window): void {
  const websiteId = getUmamiWebsiteId(win);
  if (!websiteId) {
    return;
  }
  const doc = win.document;
  if (doc.querySelector(`script[src="${UMAMI_SCRIPT_URL}"]`)) {
    return;
  }

  // Must exist before the tracker runs: it looks the function up by name when it loads.
  win[BEFORE_SEND_GLOBAL] = beforeSend;

  const script = doc.createElement("script");
  script.defer = true;
  script.src = UMAMI_SCRIPT_URL;
  script.setAttribute("data-website-id", websiteId);
  script.setAttribute("data-before-send", BEFORE_SEND_GLOBAL);
  script.setAttribute("data-do-not-track", "true");
  script.setAttribute("data-exclude-hash", "true");
  // data-exclude-search is NOT set on purpose: beforeSend keeps the allowlisted parameters.
  doc.head.appendChild(script);
}

/** Minimal storage interface, so the opt-out helpers can be tested without a browser. */
export type OptOutStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

/**
 * Whether measurement is switched off in this browser (opt-out page). Mirrors the tracker,
 * which treats any non-empty value as "disabled".
 */
export function isOptedOut(storage: OptOutStorage): boolean {
  return Boolean(storage.getItem(UMAMI_OPT_OUT_KEY));
}

/** Switches measurement off (true) or back on (false) in this browser. */
export function setOptedOut(storage: OptOutStorage, optedOut: boolean): void {
  if (optedOut) {
    storage.setItem(UMAMI_OPT_OUT_KEY, "1");
  } else {
    storage.removeItem(UMAMI_OPT_OUT_KEY);
  }
}
