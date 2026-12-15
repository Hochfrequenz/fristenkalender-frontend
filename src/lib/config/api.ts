// Backend base URL.
//
// Resolution order:
//   1. window.__APP_CONFIG__.apiUrl — written per environment by the container
//      entrypoint (hf-apps-collection ADR-0008).
//   2. import.meta.env.VITE_API_URL — the build-time value, used by `vite dev` and the
//      Azure Static Web Apps builds, which have no entrypoint.
//   3. DEFAULT_API_URL — last resort: the production API.
//
// The production API runs next to this app in hf-apps-collection (ADR-0028 there); stage
// has its own (https://fristenkalender-api-stage.hochfrequenz.app). A stage container that lost step 1
// would therefore talk to PRODUCTION's backend while looking fine, which is why the compose
// stacks mark APP_API_URL as required.
const DEFAULT_API_URL = "https://fristenkalender-api.hochfrequenz.app";

const runtimeApiUrl =
  typeof window !== "undefined" ? window.__APP_CONFIG__?.apiUrl : undefined;

export const API_BASE_URL =
  runtimeApiUrl || import.meta.env.VITE_API_URL || DEFAULT_API_URL;
