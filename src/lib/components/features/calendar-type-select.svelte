<script lang="ts">
  import { typeNames, type TypeValue } from "#lib/types/calendar-type.ts";

  export let selectedType: TypeValue = "ALL";
</script>

<div
  class="flex flex-col items-start w-full relative md:mt-2 md:w-48 md:min-w-[8.5rem]"
>
  <select
    id="type-select"
    bind:value={selectedType}
    class="inline-block border-2 border-white rounded-lg bg-fristenkalender_secondary text-black/70 py-2 px-2 ps-3 pe-4 focus:outline-0 w-full cursor-pointer leading-relaxed"
  >
    {#each typeNames as type}
      <option value={type.value}>{type.label}</option>
    {/each}
  </select>
  <label
    for="type-select"
    class="absolute top-0.5 left-3 -translate-y-1/2 text-xs text-slate-500 bg-white px-1 rounded"
  >
    Netzzugangsthemen
  </label>
</div>
