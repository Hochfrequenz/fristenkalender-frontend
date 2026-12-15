<script lang="ts">
  import CopyButton from "$lib/components/shared/copy-button.svelte";

  export let text: string;
</script>

<div class="flex items-start gap-2">
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <pre
    class="flex-1 min-w-0 overflow-x-auto bg-white/60 border border-fristenkalender_tone rounded-lg px-3 py-2 font-mono text-xs text-black/80"
    tabindex="0"><code>{text}</code></pre>
  <CopyButton {text} />
</div>
