<script lang="ts">
  import { onMount } from "svelte";

  import { getUmamiWebsiteId } from "#lib/analytics/umami.ts";
  import { IconHeart, IconLogo } from "#lib/components/index.ts";
  import { API_BASE_URL } from "#lib/config/api.ts";
  import { asset, resolve } from "$app/paths";
  import { page } from "$app/state";

  export let background = "bg-fristenkalender_secondary";

  type FrontendVersionInfo = {
    version_tag: string;
  };

  type BackendVersionInfo = {
    tag: string;
    commit_hash: string;
    build_date: string;
  };

  let currentYear = new Date().getFullYear();
  let frontendVersion: string | null = null;
  let backendVersion: string | null = null;
  // The reach measurement and everything about it only exist with a website ID (runtime config).
  let reachMeasurementConfigured = false;

  onMount(async () => {
    reachMeasurementConfigured = getUmamiWebsiteId() !== "";

    // Fetch frontend version
    try {
      const response = await fetch(asset("version.json"));
      const data: FrontendVersionInfo = await response.json();
      frontendVersion = data.version_tag;
    } catch {
      // Ignore errors fetching frontend version
    }

    // Fetch backend version
    try {
      const response = await fetch(`${API_BASE_URL}/version`);
      if (response.ok) {
        const data: BackendVersionInfo = await response.json();
        backendVersion = data.tag;
      }
    } catch {
      // Ignore errors fetching backend version (endpoint may not exist)
    }
  });
</script>

<!-- Below md the footer is high and reaches the closed Glossar drawer of the calendar:
  there it lies under the drawer and leaves it a 40 px strip on the left. -->
<footer
  class="flex flex-col md:flex-row items-center {background} md:px-3 md:py-2 {page
    .route.id === '/fristenkalender'
    ? 'pl-10 z-40 md:z-[60]'
    : 'px-2 z-[60]'}"
>
  <div class="flex-none">
    <a
      href="https://hochfrequenz.de"
      title="landingpage"
      class="inline-flex items-center justify-center min-w-10 min-h-10 align-top md:inline md:min-w-0 md:min-h-0 md:align-baseline"
    >
      <IconLogo />
    </a>
  </div>

  <!-- min-w-0 and break-words: with enlarged text "Reichweitenmessung" is wider than a phone. -->
  <div class="w-full min-w-0 md:w-auto md:flex-1 flex justify-center">
    <div
      class="flex min-w-0 items-center text-sm text-black/70 space-x-1 text-center [overflow-wrap:anywhere] [@media(max-width:359px)]:text-xs"
    >
      <p class="min-w-0 md:flex md:items-center md:flex-wrap md:justify-center">
        © {currentYear}
        {#if frontendVersion || backendVersion}
          -
          {#if frontendVersion}
            <a
              href={resolve("version/")}
              class="hover:underline font-bold mx-1 inline-flex items-center min-h-10 md:block md:min-h-0"
              title="Frontend version"
            >
              {frontendVersion}
            </a>
          {/if}
          {#if backendVersion}
            <span class="text-black/50 mx-1" title="Backend version">
              (API: {backendVersion})
            </span>
          {/if}
        {/if}
        - made with
        <IconHeart />
        by
        <a
          class="ml-1 mr-2 hover:underline font-bold inline-flex items-center min-h-10 md:block md:min-h-0"
          target="_blank"
          rel="noopener noreferrer"
          href="https://hochfrequenz.de"
        >
          Hochfrequenz
        </a>
        |
        <a
          class="font-bold ml-2 hover:underline inline-flex items-center min-h-10 md:block md:min-h-0"
          target="_blank"
          rel="noopener noreferrer"
          href="https://www.hochfrequenz.de/#fristenkalender"
        >
          hier klicken,
        </a>
        <span class="ml-1 mr-2">
          um unseren aktuellsten Fristenkalender als PDF anzufordern
        </span>
        |
        <!-- Below md the links get their own lines: 40 px high each, the footer
          stays within the height of #624. -->
        <br class="md:hidden" />
        <a
          class="mx-2 hover:underline inline-flex items-center min-h-10 md:block md:min-h-0"
          target="_blank"
          rel="noopener noreferrer"
          href="{API_BASE_URL}/docs"
        >
          API
        </a>
        |
        <a
          class="mx-2 hover:underline inline-flex items-center min-h-10 md:block md:min-h-0"
          href={resolve("mcp-info/")}
        >
          MCP
        </a>
        |
        <a
          class="mx-2 hover:underline inline-flex items-center min-h-10 md:block md:min-h-0"
          target="_blank"
          rel="noopener noreferrer"
          href="https://github.com/Hochfrequenz/fristenkalender-frontend/"
        >
          GitHub
        </a>
        |
        <a
          class="mx-2 hover:underline inline-flex items-center min-h-10 md:block md:min-h-0"
          target="_blank"
          rel="noopener noreferrer"
          href="https://www.hochfrequenz.de/datenschutz/"
        >
          Datenschutz
        </a>
        {#if reachMeasurementConfigured}
          |
          <a
            class="mx-2 hover:underline inline-flex items-center min-h-10 max-w-[calc(100%-1rem)] md:block md:min-h-0 md:max-w-none"
            href={resolve("reichweitenmessung/")}
          >
            Reichweitenmessung
          </a>
        {/if}
        |
        <a
          class="mx-2 hover:underline inline-flex items-center min-h-10 md:block md:min-h-0"
          target="_blank"
          rel="noopener noreferrer"
          href="https://www.hochfrequenz.de/impressum/"
        >
          Impressum
        </a>
      </p>
    </div>
  </div>

  <!-- to compensate the padding caused by the logo on the left -->
  <div class="hidden md:block flex-none w-[160px]"></div>
</footer>
