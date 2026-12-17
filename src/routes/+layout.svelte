<script lang="ts">
  import "$src/app.scss";

  import { onMount } from "svelte";

  import { goto } from "$app/navigation";
  import { base } from "$app/paths";
  import { page } from "$app/stores";
  import { initUmami } from "$lib/analytics/umami";
  import { Footer } from "$lib/components";
  import auth from "$src/auth/authService";
  import { isAuthenticated } from "$src/store";

  const exposedEndpoints = [
    `${base}/`,
    `${base}/version/`,
    `${base}/mcp-info/`,
    // Opt-out page of the reach measurement: must be reachable without a login.
    `${base}/reichweitenmessung/`,
    // Old path: kept so a logged-out visitor reaches the redirect to /mcp-info/.
    `${base}/mcp-integration/`,
  ];

  // Until the session is known, $isAuthenticated is false for everyone: without this gate the
  // guard below sends logged-in users to the landing page and drops their deep link.
  let isLoading = true;

  function sendToLandingPage() {
    const { pathname, search, hash } = window.location;
    if (pathname !== `${base}/`) {
      auth.rememberReturnTo(pathname + search + hash);
    }
    goto(`${base}/`);
  }

  onMount(async () => {
    // No-op unless APP_UMAMI_WEBSITE_ID is set (see src/lib/analytics/umami.ts).
    initUmami();

    let returnTo: string | undefined;
    try {
      await auth.createClient();

      if (
        window.location.search.includes("code=") ||
        window.location.search.includes("state=")
      ) {
        returnTo = await auth.handleRedirectCallback();
        window.history.replaceState(
          {},
          document.title,
          window.location.pathname,
        );
      }

      await auth.checkAuth();
    } catch (e) {
      // A failed auth init counts as logged out: the guard still protects private routes, and
      // public pages render instead of hanging on "Loading...".
      console.error(e);
    } finally {
      isLoading = false;
    }

    if (returnTo && $isAuthenticated) {
      await goto(returnTo, { replaceState: true });
    }

    isAuthenticated.subscribe((value: boolean) => {
      const isExposedEndpoint = exposedEndpoints.includes($page.url.pathname);
      if (!value && !isLoading && !isExposedEndpoint) {
        sendToLandingPage();
      }
    });
  });

  $: {
    const isExposedEndpoint = exposedEndpoints.includes($page.url.pathname);
    if (!$isAuthenticated && !isLoading && !isExposedEndpoint) {
      sendToLandingPage();
    }
  }
</script>

<div class="flex flex-col h-screen overflow-hidden">
  <main class="flex-grow flex flex-col min-h-0">
    {#if isLoading}
      <div class="flex flex-grow items-center justify-center">
        <p>Loading...</p>
      </div>
    {:else}
      <slot />
    {/if}
  </main>
  <Footer />
</div>

<style>
  :global(body) {
    margin: 0;
    padding: 0;
    overflow: hidden;
  }
</style>
