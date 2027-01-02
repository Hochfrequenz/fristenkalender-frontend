<script lang="ts">
  import { months } from "#lib/config/months.ts";
  import type { MonthValue } from "#lib/types/calendar-month.ts";

  export let selectedMonth: MonthValue = (new Date().getMonth() + 1)
    .toString()
    .padStart(2, "0") as MonthValue;
</script>

<div
  class="flex flex-col items-start w-full relative md:mt-2 md:w-48 md:min-w-[8.5rem]"
>
  <select
    id="month-select"
    bind:value={selectedMonth}
    class="inline-block border-2 border-white rounded-lg bg-fristenkalender_secondary text-black/70 py-2 px-2 ps-3 pe-4 focus:outline-0 w-full cursor-pointer leading-relaxed"
  >
    {#each months as month}
      <option value={month.value}>{month.label}</option>
    {/each}
  </select>
  <label
    for="month-select"
    class="absolute top-0.5 left-3 -translate-y-1/2 text-xs text-slate-500 bg-white px-1 rounded"
  >
    Monat
  </label>
</div>
