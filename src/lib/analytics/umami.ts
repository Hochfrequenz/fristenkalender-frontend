// Umami reach measurement (Reichweitenmessung), self-hosted by Hochfrequenz.
//
// Contract of the platform (hf-apps-collection, stacks/umami/README.md):
//   - the tracker is https://analytics.hochfrequenz.app/script.js; it derives the collect host
//     from its own src, so no data-host-url is needed;
//   - the website ID comes ONLY from the runtime configuration (window.__APP_CONFIG__,
//     rendered by docker/entrypoint.sh from APP_UMAMI_WEBSITE_ID). There is deliberately no
//     build-time fallback: an ID that is empty or not a UUID means the tracker is never loaded
//     and no Reichweitenmessung UI is shown (footer link, opt-out page). That is the on/off
//     switch — production gets the ID only after the data protection officer has signed off.
//
// beforeSend strips what the data protection officer asked us not to transmit (screen size and
// language) and reduces what is left to what the reach measurement needs:
//   - url: only the app's known pages (anything else becomes /404/), and only the query
//     parameters jahr/monat/netzzugangsthemen with values the calendar itself knows, so tokens
//     from the Auth0 redirect or anything personal typed into a URL never reach the server;
//   - referrer: an internal one is treated like url, an external one is cut to its origin;
//   - duplicate pageviews (same url twice, or the calendar writing its default query right after
//     opening it) are not sent.

import { monthNameMap } from "#lib/types/calendar-month.ts";
import { typeNameMap } from "#lib/types/calendar-type.ts";
import { resolve } from "$app/paths";

export const UMAMI_SCRIPT_URL = "https://analytics.hochfrequenz.app/script.js";

/** localStorage key the Umami tracker checks before sending anything. */
export const UMAMI_OPT_OUT_KEY = "umami.disabled";

/** Name under which the hook is exposed on window for data-before-send. */
const BEFORE_SEND_GLOBAL = "umamiBeforeSend";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MONTH_NAMES: ReadonlySet<string> = new Set(Object.values(monthNameMap));
const TOPIC_NAMES: ReadonlySet<string> = new Set(Object.values(typeNameMap));

/**
 * Query parameters kept in url and referrer, each with the check its value must pass. They are
 * the app's own navigation state (src/routes/fristenkalender/+page.svelte) and say which part
 * of the calendar is used:
 *   - jahr:              year shown, four digits from 2000 to 2100
 *   - monat:             month shown, one of monthNameMap, e.g. "januar" or "märz"
 *   - netzzugangsthemen: topic filter, one of typeNameMap, e.g. "geli-gas"
 * A value outside its set is dropped. Auth parameters (code, state, error, …) must never be
 * added here.
 */
export const ALLOWED_QUERY_PARAMS: Readonly<
  Record<string, (value: string) => boolean>
> = {
  jahr: (value) =>
    /^\d{4}$/.test(value) && Number(value) >= 2000 && Number(value) <= 2100,
  // URLSearchParams has already decoded the value, so "m%C3%A4rz" arrives as "märz".
  monat: (value) => MONTH_NAMES.has(value),
  netzzugangsthemen: (value) => TOPIC_NAMES.has(value),
};

/**
 * The app's pages (src/routes), without the base path. Any other path is reported as /404/:
 * a mistyped or pasted URL could carry personal data in the path itself.
 */
export const KNOWN_PATHS: ReadonlySet<string> = new Set([
  "/",
  "/fristenkalender/",
  "/werktage/",
  "/version/",
  "/mcp-info/",
  "/mcp-integration/",
  "/reichweitenmessung/",
]);

const UNKNOWN_PATH = "/404/";

const MAX_VALUE_LENGTH = 100;

/**
 * Checked on the value after NFKC normalisation and removal of everything that is not an ASCII
 * letter or digit (see isSafeValue), without \b: a word boundary does not fall between a letter
 * and a digit, so "malo51238696781" would slip through.
 */
// No lookbehind `(?<!…)`: a SyntaxError in Safari before 16.4 that would break the whole bundle.
const SENSITIVE_VALUE_PATTERNS: readonly RegExp[] = [
  /(?:^|\D)\d{11}(?!\d)/, // MaLo-ID
  // Zählpunktbezeichnung / MeLo-ID: DE, 11 digits (network operator + postcode), 20 characters.
  // The digits matter: "DE" plus any 31 letters would also match ordinary German text such as
  // "der Marktlokation zuordnen und abrechnen".
  /DE\d{11}[0-9A-Z]{20}/i,
  // Any run of 10+ digits: catches split-up IDs ("512 386 967 81") and the 10-digit tail of
  // NeLo/TR/SR-IDs, which this app does not know but which must not leak either.
  /\d{10,}/,
];

let lastPageviewUrl: string | null = null;
let lastPageviewAt = 0;

/** Window in which the calendar's default query (written via goto replace) is not counted. */
const DEFAULT_QUERY_WINDOW_MS = 2000;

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
  name?: string;
  [key: string]: unknown;
};

/**
 * Whether a query value may be transmitted at all, independent of its parameter: not too long,
 * no e-mail address, nothing still percent-encoded and nothing that looks like a market
 * location, metering location or other long ID.
 */
export function isSafeValue(value: string): boolean {
  if (value.length > MAX_VALUE_LENGTH) {
    return false;
  }
  // NFKC folds fullwidth and other look-alike characters to ASCII ("＠" → "@", "５" → "5").
  const nfkc = value.normalize("NFKC");
  if (nfkc.includes("@") || /%[0-9a-f]{2}/i.test(nfkc)) {
    // An "@" is enough to treat it as an e-mail address. A value that is still percent-encoded
    // after decoding (e.g. "%2540") could hide one: fail closed.
    return false;
  }
  // Removes every separator people use to group IDs ("512.3869.6781", "(512) 386,967+81").
  const alphanumeric = nfkc.replace(/[^0-9A-Za-z]/g, "");
  return !SENSITIVE_VALUE_PATTERNS.some((pattern) =>
    pattern.test(alphanumeric),
  );
}

/** Drops everything from the first "?" or "#" on: the fallback when anything goes wrong. */
function stripQueryAndHash(url: string): string {
  return url.split(/[?#]/, 1)[0];
}

/** The base path the app is served under ("" at the root), from $app/paths. */
function basePath(): string {
  try {
    return resolve("/").replace(/\/$/, "");
  } catch {
    return "";
  }
}

/** Whether a path (with the base path, if any) is one of KNOWN_PATHS. */
function isKnownPath(path: string): boolean {
  const base = basePath();
  let appPath = path || "/";
  if (base) {
    if (appPath !== base && !appPath.startsWith(`${base}/`)) {
      return false;
    }
    appPath = appPath.slice(base.length) || "/";
  }
  return KNOWN_PATHS.has(appPath);
}

/**
 * Reduces a url to a known page and the allowlisted query parameters, and removes the hash.
 * Works on the string so a relative url stays relative and an absolute one absolute, with
 * nothing else normalised. An unknown path becomes /404/ without any query.
 */
export function sanitizeUrl(url: string): string {
  if (!url) {
    return url;
  }
  try {
    const withoutHash = url.split("#", 1)[0];
    const queryStart = withoutHash.indexOf("?");
    const beforeQuery =
      queryStart === -1 ? withoutHash : withoutHash.slice(0, queryStart);
    // "https://host/path" → origin "https://host", path "/path"; a relative url has no origin.
    const originMatch = /^[a-z][a-z0-9+.-]*:\/\/[^/]*/i.exec(beforeQuery);
    const origin = originMatch ? originMatch[0] : "";
    const path = beforeQuery.slice(origin.length);
    if (!isKnownPath(path)) {
      return `${origin}${basePath()}${UNKNOWN_PATH}`;
    }
    if (queryStart === -1) {
      return beforeQuery;
    }
    const params = new URLSearchParams(withoutHash.slice(queryStart + 1));
    const kept = new URLSearchParams();
    for (const [key, value] of params) {
      const isAllowed = Object.prototype.hasOwnProperty.call(
        ALLOWED_QUERY_PARAMS,
        key,
      )
        ? ALLOWED_QUERY_PARAMS[key]
        : undefined;
      if (isAllowed && isAllowed(value) && isSafeValue(value)) {
        kept.append(key, value);
      }
    }
    const query = kept.toString();
    return query ? `${beforeQuery}?${query}` : beforeQuery;
  } catch {
    return stripQueryAndHash(url);
  }
}

/**
 * An internal referrer (the tracker strips our own origin, leaving "/…") is sanitised like a
 * url. An external one is cut to its origin: which site sent the visitor is useful, the path
 * and query on that site are none of our business.
 */
export function sanitizeReferrer(referrer: string): string {
  if (!referrer) {
    return "";
  }
  if (referrer.startsWith("/") && !referrer.startsWith("//")) {
    return sanitizeUrl(referrer);
  }
  try {
    const { origin } = new URL(referrer);
    return origin === "null" ? "" : origin;
  } catch {
    return "";
  }
}

/** Forgets the last pageview, so the next one is always sent. For tests. */
export function resetPageviewDedup(): void {
  lastPageviewUrl = null;
  lastPageviewAt = 0;
}

/** Path of a sanitised url, without origin and query. */
function pathOf(url: string): string {
  return stripQueryAndHash(url).replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, "");
}

/**
 * Whether this pageview repeats the last one and must not be counted: the same url again, or
 * /fristenkalender/ writing its default query (goto with replace) right after it was opened
 * without one — one visit, not two.
 */
function isDuplicatePageview(url: string, now: number): boolean {
  if (lastPageviewUrl === null) {
    return false;
  }
  if (url === lastPageviewUrl) {
    return true;
  }
  return (
    pathOf(url) === pathOf(lastPageviewUrl) &&
    !lastPageviewUrl.includes("?") &&
    url.includes("?") &&
    now - lastPageviewAt < DEFAULT_QUERY_WINDOW_MS
  );
}

/**
 * Hook for the tracker's data-before-send. Returns null for a payload that must not be sent
 * (the tracker then sends nothing). Must never break the app, so it never throws.
 */
export function beforeSend(
  type: string,
  payload: UmamiPayload,
): UmamiPayload | null {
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
      payload.referrer = sanitizeReferrer(payload.referrer);
    }
    // A pageview is an "event" without a name; named events are clicks and never deduplicated.
    if (type === "event" && !payload.name && typeof payload.url === "string") {
      const now = Date.now();
      const duplicate = isDuplicatePageview(payload.url, now);
      if (!duplicate) {
        lastPageviewAt = now;
      }
      lastPageviewUrl = payload.url;
      if (duplicate) {
        return null;
      }
    }
    return payload;
  } catch {
    // Only reachable with an exotic payload object (e.g. a throwing getter). Touching it again
    // could throw again, so send nothing rather than something unsanitised.
    return null;
  }
}

/**
 * The website ID from the runtime configuration, or "" when measurement is switched off.
 * Only a UUID counts: anything else (a typo, a placeholder) switches measurement off, too.
 */
export function getUmamiWebsiteId(win: typeof window = window): string {
  const id = win.__APP_CONFIG__?.umamiWebsiteId;
  if (typeof id !== "string") {
    return "";
  }
  const trimmed = id.trim();
  return UUID_PATTERN.test(trimmed) ? trimmed : "";
}

/** Whether the browser asks not to be measured: Do Not Track, or the opt-out on our page. */
function hasOptedOutInBrowser(win: typeof window): boolean {
  if (win.navigator?.doNotTrack === "1") {
    return true;
  }
  try {
    return Boolean(win.localStorage.getItem(UMAMI_OPT_OUT_KEY));
  } catch {
    // Storage blocked: no opt-out can have been stored in this browser.
    return false;
  }
}

/**
 * Loads the tracker once, if a valid website ID is configured and the browser has not opted
 * out (Do Not Track or localStorage['umami.disabled']). Otherwise it does nothing at all: no
 * script tag, no request, no log line. The tracker checks both again before every send, which
 * covers an opt-out made after the script was loaded.
 */
export function initUmami(win: typeof window = window): void {
  const websiteId = getUmamiWebsiteId(win);
  if (!websiteId) {
    return;
  }
  if (hasOptedOutInBrowser(win)) {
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
