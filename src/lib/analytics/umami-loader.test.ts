// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";

import {
  beforeSend,
  getUmamiWebsiteId,
  initUmami,
  UMAMI_SCRIPT_URL,
} from "#lib/analytics/umami.ts";

const trackerScripts = () =>
  document.querySelectorAll(`script[src="${UMAMI_SCRIPT_URL}"]`);

afterEach(() => {
  trackerScripts().forEach((script) => script.remove());
  delete window.__APP_CONFIG__;
  delete window.umamiBeforeSend;
});

// getUmamiWebsiteId gates the tracker and all Reichweitenmessung UI (footer link, opt-out page).
describe("getUmamiWebsiteId", () => {
  it.each([
    ["no runtime config", undefined],
    ["no website ID", {}],
    ["an empty website ID", { umamiWebsiteId: "" }],
    ["a blank website ID", { umamiWebsiteId: "   " }],
    ["a non-string website ID", { umamiWebsiteId: 42 as unknown as string }],
  ])("is empty with %s", (_, config) => {
    window.__APP_CONFIG__ = config;

    expect(getUmamiWebsiteId()).toBe("");
  });

  it("returns the trimmed website ID", () => {
    window.__APP_CONFIG__ = { umamiWebsiteId: "  website-id-123 " };

    expect(getUmamiWebsiteId()).toBe("website-id-123");
  });
});

describe("initUmami", () => {
  it.each([
    ["no runtime config", undefined],
    ["no website ID", {}],
    ["an empty website ID", { umamiWebsiteId: "" }],
    ["a blank website ID", { umamiWebsiteId: "   " }],
  ])("loads nothing with %s", (_, config) => {
    window.__APP_CONFIG__ = config;

    initUmami();

    expect(trackerScripts()).toHaveLength(0);
    expect(window.umamiBeforeSend).toBeUndefined();
  });

  it("adds the tracker with the agreed attributes and exposes the hook first", () => {
    window.__APP_CONFIG__ = { umamiWebsiteId: "website-id-123" };

    initUmami();

    const scripts = trackerScripts();
    expect(scripts).toHaveLength(1);
    const script = scripts[0];
    expect(script.hasAttribute("defer")).toBe(true);
    expect(script.getAttribute("data-website-id")).toBe("website-id-123");
    expect(script.getAttribute("data-before-send")).toBe("umamiBeforeSend");
    expect(script.getAttribute("data-do-not-track")).toBe("true");
    expect(script.getAttribute("data-exclude-hash")).toBe("true");
    expect(script.hasAttribute("data-exclude-search")).toBe(false);
    expect(script.hasAttribute("data-host-url")).toBe(false);
    expect(window.umamiBeforeSend).toBe(beforeSend);
  });

  it("adds the tracker only once", () => {
    window.__APP_CONFIG__ = { umamiWebsiteId: "website-id-123" };

    initUmami();
    initUmami();

    expect(trackerScripts()).toHaveLength(1);
  });
});
