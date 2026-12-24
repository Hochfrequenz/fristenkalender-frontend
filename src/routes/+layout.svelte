<script lang="ts">
  import "#src/app.scss";

  import { onMount } from "svelte";
  import { toStore } from "svelte/store";

  import { initUmami } from "#lib/analytics/umami.ts";
  import { Footer } from "#lib/components/index.ts";
  import auth from "#src/auth/authService.ts";
  import { error, isAuthenticated } from "#src/store.ts";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";

  const exposedEndpoints: string[] = [
    resolve("/"),
    resolve("version/"),
    resolve("mcp-info/"),
    // Opt-out page of the reach measurement: must be reachable without a login.
    // Without a website ID it redirects to the start page itself.
    resolve("reichweitenmessung/"),
    // Old path: kept so a logged-out visitor reaches the redirect to /mcp-info/.
    resolve("mcp-integration/"),
  ];

  // Until the session is known, $isAuthenticated is false for everyone: without this gate the
  // guard below sends logged-in users to the landing page and drops their deep link.
  let isLoading = true;

  // `$app/state` is rune-based, which the legacy `$:` block below does not track; as a store, the
  // guard re-runs on every navigation like it did with the `$app/stores` page store. Track the URL
  // object, not its pathname: kit assigns a new URL on every navigation, while a pathname store would
  // stay silent on query-only navigations (e.g. the calendar's own goto on mount cancelling the redirect).
  const currentUrl = toStore(() => page.url);

  function sendToLandingPage() {
    const { pathname, search, hash } = window.location;
    if (pathname !== resolve("/")) {
      auth.rememberReturnTo(pathname + search + hash);
    }
    goto(resolve("/"));
  }

  // The provider answers with `state` plus `code` or `error`; other parameters are not ours.
  function isLoginReturn(): boolean {
    const params = new URLSearchParams(window.location.search);
    return params.has("state") && (params.has("code") || params.has("error"));
  }

  // Also after a failure: a used or bogus return must not stay in the URL. The history state
  // belongs to the router; without it, Back to this entry would not render the page.
  function removeLoginParameters() {
    window.history.replaceState(
      window.history.state,
      document.title,
      window.location.pathname,
    );
  }

  onMount(async () => {
    // No-op unless APP_UMAMI_WEBSITE_ID is set (see src/lib/analytics/umami.ts).
    initUmami();

    let returnTo: string | undefined;
    // True while a return from the login still has to be dealt with.
    let returnPending = isLoginReturn();
    try {
      await auth.createClient();

      if (returnPending) {
        returnTo = await auth.handleRedirectCallback();
        returnPending = false;
        removeLoginParameters();
      }

      await auth.checkAuth();
    } catch (e) {
      // A failed auth init counts as logged out: the guard still protects private routes, and
      // public pages render instead of hanging on "Loading...".
      console.error(e);
      if (returnPending) {
        auth.reportFailedReturn();
        removeLoginParameters();
      }
    } finally {
      isLoading = false;
    }

    // A stale return URL (bookmark, history) also fails for a user who is logged in.
    if ($isAuthenticated) {
      error.set(null);
    }

    if (returnTo && $isAuthenticated) {
      // SvelteKit 3 rejects goto() to a path without a route; stay on the current page then.
      await goto(returnTo, { replace: true }).catch(console.error);
    }

    isAuthenticated.subscribe((value: boolean) => {
      const isExposedEndpoint = exposedEndpoints.includes(page.url.pathname);
      if (!value && !isLoading && !isExposedEndpoint) {
        sendToLandingPage();
      }
    });
  });

  $: {
    const isExposedEndpoint = exposedEndpoints.includes($currentUrl.pathname);
    if (!$isAuthenticated && !isLoading && !isExposedEndpoint) {
      sendToLandingPage();
    }
  }
</script>

<!-- From md a fixed shell; below, the page scrolls as a document.

  With enlarged text, header and footers of the calendar are higher than many screens. Its shell
  is then at least 120px high for every pixel of font size above 16 (1920px at 200 %), and the
  document scrolls. At 100 % this adds nothing. A media query cannot do this: rem there is not
  the root font size.

  In a low window the calendar's table still gets 12rem (min-h-min: the shell grows by what the
  rest needs, and the document scrolls). -->
<div
  class="flex flex-col min-h-screen md:overflow-hidden md:min-h-min {page.route
    .id === '/fristenkalender'
    ? 'md:h-[max(100vh,calc((1rem-16px)*120))]'
    : 'md:h-screen'}"
>
  <!-- The other pages scroll inside main. Where the footers would leave it less than 12rem (low
    window, enlarged text), it keeps those, the shell grows and the document scrolls too.
    contain: the content of main does not count for the height of the page. -->
  <main
    class="flex-grow flex flex-col {page.route.id === '/fristenkalender'
      ? 'md:min-h-0'
      : 'md:min-h-[12rem] md:[contain:size]'}"
  >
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
  }

  @media (min-width: 768px) {
    /* Scrolls only if the shell is higher than the screen. */
    :global(body) {
      overflow-x: hidden;
    }
  }
</style>
