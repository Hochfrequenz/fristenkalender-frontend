<script lang="ts">
  import { onMount } from "svelte";

  import CalendarTable from "#lib/components/features/calendar-table.svelte";
  import { GlossaryToggle, Header } from "#lib/components/index.ts";
  import { monthNameMap, type MonthValue } from "#lib/types/calendar-month.ts";
  import {
    typeNameMap,
    typeNames,
    type TypeValue,
  } from "#lib/types/calendar-type.ts";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";

  // default placeholders on inital page access (current year/month + "alle Netzzugangsthemen")
  let selectedYear = new Date().getFullYear();
  let selectedMonth: MonthValue = (new Date().getMonth() + 1)
    .toString()
    .padStart(2, "0") as MonthValue;
  let selectedType: TypeValue = "ALL";
  let headerHeight = 0;

  const reverseMonthNameMap: Record<string, MonthValue> = Object.fromEntries(
    Object.entries(monthNameMap).map(([k, v]) => [v, k as MonthValue]),
  );

  const reverseTypeNameMap: Record<string, TypeValue> = Object.fromEntries(
    Object.entries(typeNameMap).map(([k, v]) => [v, k as TypeValue]),
  );

  onMount(() => {
    const queryParams = page.url.searchParams;

    const urlYear = queryParams.get("jahr");
    if (urlYear && !isNaN(Number(urlYear))) {
      selectedYear = Number(urlYear);
    }

    const urlMonth = queryParams.get("monat");
    if (urlMonth && reverseMonthNameMap[urlMonth]) {
      selectedMonth = reverseMonthNameMap[urlMonth];
    }

    const urlType = queryParams.get("netzzugangsthemen");
    if (urlType && reverseTypeNameMap[urlType]) {
      selectedType = reverseTypeNameMap[urlType];
    }
  });

  $: {
    // dynamically update URL query parameters
    if (selectedYear && selectedMonth && selectedType) {
      const params = new URLSearchParams();
      params.set("jahr", selectedYear.toString());
      params.set("monat", monthNameMap[selectedMonth]);
      params.set("netzzugangsthemen", typeNameMap[selectedType]);

      goto(resolve(`fristenkalender/?${params.toString()}`), {
        replace: true,
      });
    }
  }
</script>

<div
  class="flex flex-col flex-1 md:flex-initial md:h-full bg-fristenkalender_secondary relative"
>
  <Header
    bind:selectedYear
    bind:selectedMonth
    bind:selectedType
    bind:height={headerHeight}
  />
  <div class="flex flex-row flex-wrap justify-between">
    <!-- With enlarged text "Netzzugangsthemen" is wider than a phone: the block may shrink below
      its longest word, which then breaks. -->
    <div
      lang="de"
      class="flex min-w-0 flex-col hyphens-auto break-words pl-12 pr-4 py-4 md:px-24 md:py-12"
    >
      <h1 class="text-2xl font-medium text-black/70">
        {monthNameMap[selectedMonth].charAt(0).toUpperCase() +
          monthNameMap[selectedMonth].slice(1)}
        {selectedYear}
      </h1>
      <h2 class="text-xl text-black/70">
        Netzzugangsthemen: {typeNames.find((t) => t.value === selectedType)
          ?.label || "alle"}
      </h2>
    </div>
    <div class="pl-12 pr-4 py-4 md:px-24 md:py-12">
      <a
        href={resolve("werktage/")}
        class="inline-flex items-center min-h-10 md:inline md:min-h-0 text-black/70 underline"
      >
        Werktage berechnen
      </a>
    </div>
  </div>
  <div class="pl-12 pr-4 py-4 md:flex-1 md:min-h-0 md:px-24 md:pt-0 md:pb-8">
    <CalendarTable {selectedYear} {selectedMonth} {selectedType} />
  </div>
  <GlossaryToggle {headerHeight} />
</div>
