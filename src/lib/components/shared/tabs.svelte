<script lang="ts">
  // Small accessible tab set (WAI-ARIA tabs pattern): Left/Right/Home/End move between tabs.
  // Usage: <Tabs {tabs} id="x" let:active>{#if active === "a"}...{/if}</Tabs>
  export let tabs: { id: string; label: string }[];
  export let id: string;
  export let label: string;

  let active = tabs[0]?.id ?? "";
  let tabButtons: { focus: () => void }[] = [];

  function select(index: number, focus = false) {
    active = tabs[index].id;
    if (focus) tabButtons[index]?.focus();
  }

  function onKeydown(
    event: { key: string; preventDefault: () => void },
    index: number,
  ) {
    const last = tabs.length - 1;
    let next: number | undefined;
    if (event.key === "ArrowRight") next = index === last ? 0 : index + 1;
    else if (event.key === "ArrowLeft") next = index === 0 ? last : index - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    if (next === undefined) return;
    event.preventDefault();
    select(next, true);
  }
</script>

<div
  role="tablist"
  aria-label={label}
  class="flex flex-wrap gap-1 border-b border-fristenkalender_tone"
>
  {#each tabs as tab, i (tab.id)}
    <button
      type="button"
      role="tab"
      id="{id}-tab-{tab.id}"
      aria-selected={active === tab.id}
      aria-controls="{id}-panel-{tab.id}"
      tabindex={active === tab.id ? 0 : -1}
      bind:this={tabButtons[i]}
      on:click={() => select(i)}
      on:keydown={(e) => onKeydown(e, i)}
      class="px-3 py-2 text-sm rounded-t-lg text-black/70 focus:outline-none
        focus-visible:ring-2 focus-visible:ring-fristenkalender_tone
        {active === tab.id
        ? 'bg-white/60 font-medium border-b-2 border-fristenkalender_tone'
        : 'hover:bg-black/5'}"
    >
      {tab.label}
    </button>
  {/each}
</div>
{#each tabs as tab (tab.id)}
  {#if active === tab.id}
    <div
      role="tabpanel"
      id="{id}-panel-{tab.id}"
      aria-labelledby="{id}-tab-{tab.id}"
      tabindex="0"
      class="pt-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-fristenkalender_tone rounded"
    >
      <slot {active} />
    </div>
  {/if}
{/each}
