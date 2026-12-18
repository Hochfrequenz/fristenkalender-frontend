// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  beforeSend,
  getUmamiWebsiteId,
  initUmami,
  UMAMI_OPT_OUT_KEY,
  UMAMI_SCRIPT_URL,
} from "#lib/analytics/umami.ts";

const WEBSITE_ID = "00000000-0000-4000-8000-000000000000";

const trackerScripts = () =>
  document.querySelectorAll(`script[src="${UMAMI_SCRIPT_URL}"]`);

afterEach(() => {
  trackerScripts().forEach((script) => script.remove());
  delete window.__APP_CONFIG__;
  delete window.umamiBeforeSend;
  vi.restoreAllMocks();
  window.localStorage.removeItem(UMAMI_OPT_OUT_KEY);
});

// getUmamiWebsiteId gates the tracker and all Reichweitenmessung UI (footer link, opt-out page).
describe("getUmamiWebsiteId", () => {
  it.each([
    ["no runtime config", undefined],
    ["no website ID", {}],
    ["an empty website ID", { umamiWebsiteId: "" }],
    ["a blank website ID", { umamiWebsiteId: "   " }],
    ["a non-string website ID", { umamiWebsiteId: 42 as unknown as string }],
    ["a website ID that is not a UUID", { umamiWebsiteId: "website-id-123" }],
    ["a UUID with extra text", { umamiWebsiteId: `${WEBSITE_ID}x` }],
    ["a UUID without dashes", { umamiWebsiteId: WEBSITE_ID.replace(/-/g, "") }],
    ["a placeholder", { umamiWebsiteId: "${APP_UMAMI_WEBSITE_ID}" }],
  ])("is empty with %s", (_, config) => {
    window.__APP_CONFIG__ = config;

    expect(getUmamiWebsiteId()).toBe("");
  });

  it("returns the trimmed website ID", () => {
    window.__APP_CONFIG__ = { umamiWebsiteId: `  ${WEBSITE_ID} ` };

    expect(getUmamiWebsiteId()).toBe(WEBSITE_ID);
  });
});

describe("initUmami", () => {
  it.each([
    ["no runtime config", undefined],
    ["no website ID", {}],
    ["an empty website ID", { umamiWebsiteId: "" }],
    ["a blank website ID", { umamiWebsiteId: "   " }],
    ["a website ID that is not a UUID", { umamiWebsiteId: "website-id-123" }],
  ])("loads nothing with %s", (_, config) => {
    window.__APP_CONFIG__ = config;

    initUmami();

    expect(trackerScripts()).toHaveLength(0);
    expect(window.umamiBeforeSend).toBeUndefined();
  });

  it("adds the tracker with the agreed attributes and exposes the hook first", () => {
    window.__APP_CONFIG__ = { umamiWebsiteId: WEBSITE_ID };

    initUmami();

    const scripts = trackerScripts();
    expect(scripts).toHaveLength(1);
    const script = scripts[0];
    expect(script.hasAttribute("defer")).toBe(true);
    expect(script.getAttribute("data-website-id")).toBe(WEBSITE_ID);
    expect(script.getAttribute("data-before-send")).toBe("umamiBeforeSend");
    expect(script.getAttribute("data-do-not-track")).toBe("true");
    expect(script.getAttribute("data-exclude-hash")).toBe("true");
    expect(script.hasAttribute("data-exclude-search")).toBe(false);
    expect(script.hasAttribute("data-host-url")).toBe(false);
    expect(window.umamiBeforeSend).toBe(beforeSend);
  });

  it("adds the tracker only once", () => {
    window.__APP_CONFIG__ = { umamiWebsiteId: WEBSITE_ID };

    initUmami();
    initUmami();

    expect(trackerScripts()).toHaveLength(1);
  });

  it("loads nothing when the browser has opted out on the opt-out page", () => {
    window.__APP_CONFIG__ = { umamiWebsiteId: WEBSITE_ID };
    window.localStorage.setItem(UMAMI_OPT_OUT_KEY, "1");

    initUmami();

    expect(trackerScripts()).toHaveLength(0);
    expect(window.umamiBeforeSend).toBeUndefined();
  });

  it("loads nothing when the browser sends Do Not Track", () => {
    window.__APP_CONFIG__ = { umamiWebsiteId: WEBSITE_ID };
    vi.spyOn(window.navigator, "doNotTrack", "get").mockReturnValue("1");

    initUmami();

    expect(trackerScripts()).toHaveLength(0);
  });

  it("still loads when localStorage is blocked", () => {
    window.__APP_CONFIG__ = { umamiWebsiteId: WEBSITE_ID };
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("SecurityError");
    });

    initUmami();

    expect(trackerScripts()).toHaveLength(1);
  });
});
