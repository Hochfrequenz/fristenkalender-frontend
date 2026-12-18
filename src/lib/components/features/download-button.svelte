<script lang="ts">
  import { onDestroy } from "svelte";

  import { IconDownload, IconSpinner } from "#lib/components/index.ts";
  import { downloadCalendar } from "#lib/services/download-ics.ts";

  export let background = "bg-fristenkalender_secondary";
  export let textColor = "text-black";
  export let selectedYear: number;

  let isDownloading = false;
  // The visible words give way to the icon on a narrow header; the name stays.
  $: label = isDownloading
    ? "Download gestartet"
    : "Download Jahreskalender ICS";
  let cooldownInterval: number | null = null;

  onDestroy(() => {
    if (cooldownInterval) {
      window.clearInterval(cooldownInterval);
    }
  });

  async function handleDownload() {
    if (isDownloading) return;

    try {
      isDownloading = true;
      await downloadCalendar(selectedYear);
    } catch (error) {
      console.error("Error in download handler:", error);
    } finally {
      setTimeout(() => {
        // 3 seconds cooldown timer
        isDownloading = false;
      }, 3000);
    }
  }
</script>

<div class="flex items-center gap-4">
  <button
    on:click={handleDownload}
    disabled={isDownloading}
    aria-label={label}
    title={label}
    class="
      flex
      items-center
      justify-center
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
      btnwords:min-w-[290px]
      {isDownloading ? 'opacity-60 cursor-not-allowed' : 'hover:scale-105'}"
  >
    {#if isDownloading}
      <IconSpinner size={25} fillColor="fill-white" />
      <span class="hidden btnwords:inline">Download gestartet</span>
    {:else}
      <IconDownload />
      <span class="hidden btnwords:inline">Download Jahreskalender ICS</span>
    {/if}
  </button>
</div>
