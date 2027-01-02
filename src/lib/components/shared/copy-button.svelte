<script lang="ts">
  export let text: string;

  let copied = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function copy() {
    try {
      await window.navigator.clipboard.writeText(text);
    } catch {
      // A failing clipboard call is ignored.
      return;
    }
    copied = true;
    clearTimeout(timer);
    timer = setTimeout(() => (copied = false), 2000);
  }
</script>

<button
  type="button"
  on:click={copy}
  aria-label={copied ? "Kopiert" : "Kopieren"}
  class="flex-none inline-flex items-center justify-center w-10 h-10 md:w-8 md:h-8 rounded-lg text-black/70
    hover:bg-black/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-fristenkalender_tone
    transition-colors duration-300"
>
  <svg
    class="w-4 h-4"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {#if copied}
      <path d="M5 13l4 4L19 7" />
    {:else}
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h9" />
    {/if}
  </svg>
</button>
