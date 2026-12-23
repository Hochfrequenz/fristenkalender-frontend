import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  beforeSend,
  isOptedOut,
  isSafeValue,
  type OptOutStorage,
  resetPageviewDedup,
  sanitizeReferrer,
  sanitizeUrl,
  setOptedOut,
  UMAMI_OPT_OUT_KEY,
} from "#lib/analytics/umami.ts";

const BASE_URL = "https://fristenkalender.hochfrequenz.app";

describe("isSafeValue", () => {
  it.each([
    ["an e-mail address", "max.mustermann@example.com"],
    ["a bare @", "foo@bar"],
    ["a fullwidth ＠", "max＠example.com"],
    ["a MaLo-ID", "51238696781"],
    ["a MaLo-ID in fullwidth digits", "５１２３８６９６７８１"],
    ["a MeLo-ID", "DE0001234567890123456789012345678"],
    ["a lowercase MeLo-ID", "de0001234567890123456789012345678"],
    ["a value longer than 100 characters", "a".repeat(101)],
    ["a MaLo-ID glued to letters", "malo51238696781"],
    ["a MaLo-ID split by spaces", "512 386 967 81"],
    ["a MaLo-ID split by dots", "512.3869.6781"],
    ["a MaLo-ID split by dashes and underscores", "512-386_967/81"],
    ["a MaLo-ID split by commas", "512,386,967,81"],
    ["a MaLo-ID split by plus signs", "512+386+967+81"],
    ["a MaLo-ID with parentheses", "(512) 386 96781"],
    ["a MeLo-ID with spaces", "DE 00012 34567 89012 34567 89012 345678"],
    ["a MeLo-ID glued to letters", "meloDE0001234567890123456789012345678"],
    ["ten digits in a row", "1234567890"],
    ["a NeLo-ID", "E1234567890"],
    ["a double-encoded e-mail address", "max%40example.com"],
    ["a double-encoded MaLo-ID", "%35%31%32%33%38%36%39%36%37%38%31"],
  ])("rejects %s", (_, value) => {
    expect(isSafeValue(value)).toBe(false);
  });

  it.each([
    ["a year", "2026"],
    ["a month with an umlaut", "märz"],
    ["a topic", "geli-gas"],
    [
      "German text starting with 'de'",
      "der Marktlokation zuordnen und abrechnen",
    ],
    ["exactly 100 characters", "a".repeat(100)],
  ])("accepts %s", (_, value) => {
    expect(isSafeValue(value)).toBe(true);
  });
});

describe("sanitizeUrl", () => {
  it("keeps allowlisted parameters of a relative url", () => {
    expect(
      sanitizeUrl(
        "/fristenkalender/?jahr=2026&monat=januar&netzzugangsthemen=geli-gas",
      ),
    ).toBe(
      "/fristenkalender/?jahr=2026&monat=januar&netzzugangsthemen=geli-gas",
    );
  });

  it("keeps an absolute url absolute", () => {
    expect(sanitizeUrl(`${BASE_URL}/fristenkalender/?jahr=2026&foo=bar`)).toBe(
      `${BASE_URL}/fristenkalender/?jahr=2026`,
    );
  });

  it("removes parameters outside the allowlist", () => {
    expect(sanitizeUrl("/fristenkalender/?suche=x&utm_source=y")).toBe(
      "/fristenkalender/",
    );
  });

  it.each([
    "code",
    "state",
    "error",
    "error_description",
    "iss",
    "session_state",
  ])("removes the auth parameter %s", (param) => {
    expect(sanitizeUrl(`/?${param}=secret&jahr=2026`)).toBe("/?jahr=2026");
  });

  it("removes the hash, also when there is no query", () => {
    expect(sanitizeUrl("/fristenkalender/#access_token=abc")).toBe(
      "/fristenkalender/",
    );
    expect(sanitizeUrl(`${BASE_URL}/?jahr=2026#x?code=1`)).toBe(
      `${BASE_URL}/?jahr=2026`,
    );
  });

  it.each([
    "januar",
    "februar",
    "märz",
    "april",
    "mai",
    "juni",
    "juli",
    "august",
    "september",
    "oktober",
    "november",
    "dezember",
  ])("keeps the month %s", (month) => {
    const query = new URLSearchParams({ monat: month }).toString();
    expect(sanitizeUrl(`/fristenkalender/?${query}`)).toBe(
      `/fristenkalender/?${query}`,
    );
  });

  it("keeps the percent-encoded month märz", () => {
    expect(sanitizeUrl("/?jahr=2026&monat=m%C3%A4rz")).toBe(
      "/?jahr=2026&monat=m%C3%A4rz",
    );
  });

  it.each(["alle", "geli-gas", "kov", "mabis"])(
    "keeps the topic %s",
    (topic) => {
      expect(sanitizeUrl(`/fristenkalender/?netzzugangsthemen=${topic}`)).toBe(
        `/fristenkalender/?netzzugangsthemen=${topic}`,
      );
    },
  );

  it.each(["2000", "2026", "2100"])("keeps the year %s", (year) => {
    expect(sanitizeUrl(`/fristenkalender/?jahr=${year}`)).toBe(
      `/fristenkalender/?jahr=${year}`,
    );
  });

  it.each([
    ["jahr", "1999"],
    ["jahr", "2101"],
    ["jahr", "26"],
    ["jahr", "20260"],
    ["jahr", "2026a"],
    ["jahr", " 2026"],
    ["monat", "Januar"],
    ["monat", "maerz"],
    ["monat", "max mustermann"],
    ["monat", "51238696781"],
    ["netzzugangsthemen", "GELI"],
    ["netzzugangsthemen", "strom"],
    ["netzzugangsthemen", "max@example.com"],
  ])("drops %s=%s, which is not a known value", (param, value) => {
    const query = new URLSearchParams({ [param]: value }).toString();
    expect(sanitizeUrl(`/fristenkalender/?${query}&jahr=2026`)).toBe(
      "/fristenkalender/?jahr=2026",
    );
  });

  it.each([
    "/",
    "/fristenkalender/",
    "/werktage/",
    "/version/",
    "/mcp-info/",
    "/mcp-integration/",
    "/reichweitenmessung/",
  ])("keeps the known path %s", (path) => {
    expect(sanitizeUrl(path)).toBe(path);
    expect(sanitizeUrl(`${BASE_URL}${path}`)).toBe(`${BASE_URL}${path}`);
  });

  it("replaces an unknown relative path with /404/ and drops the query", () => {
    expect(sanitizeUrl("/max.mustermann@example.com/?jahr=2026#x")).toBe(
      "/404/",
    );
    expect(sanitizeUrl("/fristenkalender/51238696781/")).toBe("/404/");
  });

  it("replaces an unknown absolute path with /404/ and drops the query", () => {
    expect(sanitizeUrl(`${BASE_URL}/kunde/mustermann/?jahr=2026`)).toBe(
      `${BASE_URL}/404/`,
    );
  });

  it("leaves an empty string empty", () => {
    expect(sanitizeUrl("")).toBe("");
  });

  it("drops a dangling question mark", () => {
    expect(sanitizeUrl("/fristenkalender/?")).toBe("/fristenkalender/");
  });
});

describe("sanitizeReferrer", () => {
  it("sanitises an internal referrer like a url", () => {
    expect(sanitizeReferrer("/fristenkalender/?jahr=2026&code=x#y")).toBe(
      "/fristenkalender/?jahr=2026",
    );
    expect(sanitizeReferrer("/unbekannt/?jahr=2026")).toBe("/404/");
  });

  it("cuts an external referrer to its origin", () => {
    expect(
      sanitizeReferrer("https://www.google.com/search?q=max%40example.com"),
    ).toBe("https://www.google.com");
  });

  it("drops the path of an external referrer", () => {
    expect(
      sanitizeReferrer("https://intranet.example.org/kunden/51238696781/akte"),
    ).toBe("https://intranet.example.org");
  });

  it("drops a protocol-relative referrer, which has no origin of its own", () => {
    expect(sanitizeReferrer("//evil.example.org/path?x=1")).toBe("");
  });

  it.each([
    ["an empty referrer", ""],
    ["an unparseable referrer", "not a url"],
    ["an opaque origin", "data:text/plain,51238696781"],
  ])("returns an empty string for %s", (_, referrer) => {
    expect(sanitizeReferrer(referrer)).toBe("");
  });
});

describe("beforeSend", () => {
  beforeEach(() => {
    resetPageviewDedup();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("removes screen and language and sanitises url and referrer", () => {
    const payload = {
      website: "abc",
      hostname: "fristenkalender.hochfrequenz.app",
      screen: "1920x1080",
      language: "de-DE",
      title: "Fristenkalender",
      url: "/fristenkalender/?jahr=2026&code=xyz#top",
      referrer: "https://www.google.com/search?q=max%40example.com",
    };

    const result = beforeSend("event", payload);

    expect(result).toEqual({
      website: "abc",
      hostname: "fristenkalender.hochfrequenz.app",
      title: "Fristenkalender",
      url: "/fristenkalender/?jahr=2026",
      referrer: "https://www.google.com",
    });
    expect(result).not.toHaveProperty("screen");
    expect(result).not.toHaveProperty("language");
  });

  it("copes with an empty or missing referrer", () => {
    expect(beforeSend("event", { url: "/", referrer: "" })).toEqual({
      url: "/",
      referrer: "",
    });
    resetPageviewDedup();
    expect(beforeSend("event", { url: "/" })).toEqual({ url: "/" });
  });

  it("returns the same payload object for a pageview that is sent", () => {
    const payload = { url: "/" };
    expect(beforeSend("event", payload)).toBe(payload);
  });

  it("drops a pageview whose sanitised url equals the last one", () => {
    expect(beforeSend("event", { url: "/werktage/" })).not.toBeNull();
    // Differs only in what sanitising removes.
    expect(beforeSend("event", { url: "/werktage/?code=abc#x" })).toBeNull();
    expect(beforeSend("event", { url: "/werktage/" })).toBeNull();
  });

  it("sends the same url again after another page", () => {
    expect(beforeSend("event", { url: "/werktage/" })).not.toBeNull();
    expect(beforeSend("event", { url: "/version/" })).not.toBeNull();
    expect(beforeSend("event", { url: "/werktage/" })).not.toBeNull();
  });

  it("never drops named events", () => {
    expect(beforeSend("event", { url: "/werktage/" })).not.toBeNull();
    const click = { url: "/werktage/", name: "download" };
    expect(beforeSend("event", click)).toBe(click);
    expect(beforeSend("event", { ...click })).not.toBeNull();
    // A named event does not count as the last pageview either.
    expect(beforeSend("event", { url: "/werktage/" })).toBeNull();
  });

  it("does not deduplicate other payload types", () => {
    expect(beforeSend("identify", { url: "/werktage/" })).not.toBeNull();
    expect(beforeSend("identify", { url: "/werktage/" })).not.toBeNull();
  });

  it("drops the calendar's default query written right after opening it", () => {
    vi.useFakeTimers();
    expect(
      beforeSend("event", { url: `${BASE_URL}/fristenkalender/` }),
    ).not.toBeNull();
    vi.advanceTimersByTime(300);
    expect(
      beforeSend("event", {
        url: `${BASE_URL}/fristenkalender/?jahr=2026&monat=januar&netzzugangsthemen=alle`,
      }),
    ).toBeNull();
    // The next change of month is a real pageview.
    vi.advanceTimersByTime(300);
    expect(
      beforeSend("event", {
        url: `${BASE_URL}/fristenkalender/?jahr=2026&monat=februar&netzzugangsthemen=alle`,
      }),
    ).not.toBeNull();
  });

  it("sends a query added 2000 ms or more after opening the page", () => {
    vi.useFakeTimers();
    expect(beforeSend("event", { url: "/fristenkalender/" })).not.toBeNull();
    vi.advanceTimersByTime(2000);
    expect(
      beforeSend("event", { url: "/fristenkalender/?jahr=2026" }),
    ).not.toBeNull();
  });

  it("sends a query on another path right away", () => {
    vi.useFakeTimers();
    expect(beforeSend("event", { url: "/" })).not.toBeNull();
    vi.advanceTimersByTime(100);
    expect(
      beforeSend("event", { url: "/fristenkalender/?jahr=2026" }),
    ).not.toBeNull();
  });

  it("returns null without touching the payload when sanitising throws", () => {
    const payload = {
      get url(): string {
        throw new Error("exotic payload");
      },
      set url(_: string) {
        throw new Error("must not be written");
      },
    };

    expect(beforeSend("event", payload)).toBeNull();
  });
});

function memoryStorage(): OptOutStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe("opt-out", () => {
  it("sets and removes localStorage['umami.disabled']", () => {
    const storage = memoryStorage();
    expect(isOptedOut(storage)).toBe(false);

    setOptedOut(storage, true);
    expect(storage.data.get(UMAMI_OPT_OUT_KEY)).toBe("1");
    expect(isOptedOut(storage)).toBe(true);

    setOptedOut(storage, false);
    expect(storage.data.has(UMAMI_OPT_OUT_KEY)).toBe(false);
    expect(isOptedOut(storage)).toBe(false);
  });
});
