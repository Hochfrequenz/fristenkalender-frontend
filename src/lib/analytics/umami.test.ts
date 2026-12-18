import { describe, expect, it } from "vitest";

import {
  beforeSend,
  isOptedOut,
  type OptOutStorage,
  sanitizeUrl,
  setOptedOut,
  UMAMI_OPT_OUT_KEY,
} from "#lib/analytics/umami.ts";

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
    expect(
      sanitizeUrl(
        "https://fristenkalender.hochfrequenz.app/fristenkalender/?jahr=2026&foo=bar",
      ),
    ).toBe(
      "https://fristenkalender.hochfrequenz.app/fristenkalender/?jahr=2026",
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
    expect(sanitizeUrl("https://example.org/a?jahr=2026#x?code=1")).toBe(
      "https://example.org/a?jahr=2026",
    );
  });

  it.each([
    ["an e-mail address", "max.mustermann@example.com"],
    ["a MaLo-ID", "51238696781"],
    ["a MeLo-ID", "DE0001234567890123456789012345678"],
    ["a lowercase MeLo-ID", "de0001234567890123456789012345678"],
    ["a value longer than 100 characters", "a".repeat(101)],
    ["a bare @", "foo@bar"],
    ["a MaLo-ID glued to letters", "malo51238696781"],
    ["a MaLo-ID split by spaces", "512 386 967 81"],
    ["a MaLo-ID split by dots", "512.3869.6781"],
    ["a MaLo-ID split by dashes and underscores", "512-386_967/81"],
    ["a MeLo-ID with spaces", "DE 00012 34567 89012 34567 89012 345678"],
    ["a MeLo-ID glued to letters", "meloDE0001234567890123456789012345678"],
    ["ten digits in a row", "1234567890"],
    ["a NeLo-ID", "E1234567890"],
    ["a double-encoded e-mail address", "max%40example.com"],
    ["a double-encoded MaLo-ID", "%35%31%32%33%38%36%39%36%37%38%31"],
  ])("drops an allowlisted parameter holding %s", (_, value) => {
    expect(
      sanitizeUrl(
        `/fristenkalender/?monat=${encodeURIComponent(value)}&jahr=2026`,
      ),
    ).toBe("/fristenkalender/?jahr=2026");
  });

  it("keeps short numbers such as the year", () => {
    expect(sanitizeUrl("/?jahr=2026&monat=m%C3%A4rz")).toBe(
      "/?jahr=2026&monat=m%C3%A4rz",
    );
  });

  it("keeps a value of exactly 100 characters", () => {
    const value = "a".repeat(100);
    expect(sanitizeUrl(`/?monat=${value}`)).toBe(`/?monat=${value}`);
  });

  it("leaves an empty string empty", () => {
    expect(sanitizeUrl("")).toBe("");
  });

  it("drops a dangling question mark", () => {
    expect(sanitizeUrl("/fristenkalender/?")).toBe("/fristenkalender/");
  });
});

describe("beforeSend", () => {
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
      referrer: "https://www.google.com/search",
    });
    expect(result).not.toHaveProperty("screen");
    expect(result).not.toHaveProperty("language");
  });

  it("copes with an empty or missing referrer", () => {
    expect(beforeSend("event", { url: "/", referrer: "" })).toEqual({
      url: "/",
      referrer: "",
    });
    expect(beforeSend("event", { url: "/" })).toEqual({ url: "/" });
  });

  it("returns the payload, never null", () => {
    const payload = { url: "/" };
    expect(beforeSend("event", payload)).toBe(payload);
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
