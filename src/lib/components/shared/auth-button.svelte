<script lang="ts">
  import { onMount } from "svelte";

  import { IconLogout } from "#lib/components/index.ts";
  import auth from "#src/auth/authService.ts";
  import { isAuthenticated } from "#src/store.ts";

  export let background = "bg-white";
  export let textColor = "text-black/70";

  onMount(async () => {
    if (
      window.location.search.includes("code=") ||
      window.location.search.includes("state=")
    ) {
      await auth.handleRedirectCallback();
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    await auth.checkAuth();
  });

  async function logout() {
    await auth.logout();
  }
</script>

<div class="flex items-center gap-4">
  {#if $isAuthenticated}
    <button
      on:click={logout}
      aria-label="Abmelden"
      title="Abmelden"
      class="
        flex
        items-center
        gap-2
        rounded-full
        {background}
        {textColor}
        text-[16px]
        h-12
        py-3
        px-3
        btnwords:px-5
        shadow-md
        ring-1
        ring-black/5
        transition-all
        duration-300
        ease-in-out
        hover:scale-105"
    >
      <span class="hidden btnwords:inline">Abmelden</span>
      <IconLogout />
    </button>
  {/if}
</div>
