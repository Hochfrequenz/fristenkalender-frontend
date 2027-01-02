<script lang="ts">
  import { onDestroy, onMount } from "svelte";

  import { AuthButton, IconSymbol, McpPanel } from "#lib/components/index.ts";
  import { API_BASE_URL } from "#lib/config/api.ts";
  import type { MonthValue } from "#lib/types/calendar-month.ts";
  import { formatResult, isValidStart, parseTage } from "#lib/werktage.ts";
  import { afterNavigate, goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";

  const DEBOUNCE_MS = 300;

  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = (today.getMonth() + 1)
    .toString()
    .padStart(2, "0") as MonthValue;

  // The raw texts, as typed or as found in the URL.
  let startText = "";
  let tageText = "";
  // Nothing is validated, requested or written to the URL before onMount has read the URL.
  let ready = false;

  let result = "";
  let unavailable = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let latestRequest = 0;

  // True while the reader types in the number field: a lone sign is then on its way to a
  // valid number. Text that comes from the URL never counts as typing.
  let typing = false;

  function readUrl() {
    const params = page.url.searchParams;
    startText = (params.get("start") ?? "").trim();
    tageText = (params.get("tage") ?? "").trim();
    typing = false;
  }

  onMount(() => {
    readUrl();
    ready = true;
  });

  // SvelteKit reuses this component when only the query changes: a link to /werktage/?...
  // clicked here, or back/forward. The page's own writes are goto() navigations and are
  // ignored, so they cannot loop or move the caret.
  afterNavigate(({ type }) => {
    if (ready && (type === "link" || type === "popstate")) readUrl();
  });

  onDestroy(() => {
    clearTimeout(timer);
    latestRequest++;
  });

  $: startValid = isValidStart(startText);
  $: tage = parseTage(tageText);
  $: startError =
    startText !== "" && !startValid
      ? `„${startText}“ ist kein gültiges Startdatum (JJJJ-MM-TT).`
      : "";
  // "-" and "+" are on the way to a valid number: no message while typing them.
  $: tageError =
    tageText !== "" && tage === null && !(typing && /^[-+]$/.test(tageText))
      ? `„${tageText}“ ist keine gültige Anzahl Werktage (ganze Zahl von -999 bis 999, nicht 0).`
      : "";
  $: if (ready) schedule(startValid, startText, tage);

  function schedule(valid: boolean, start: string, days: number | null) {
    clearTimeout(timer);
    // An answer to an older input must never be shown: invalidate all requests in flight.
    latestRequest++;
    result = "";
    unavailable = false;
    if (!valid || days === null) return;
    timer = setTimeout(() => calculate(start, days), DEBOUNCE_MS);
  }

  async function calculate(start: string, days: number) {
    const mine = ++latestRequest;
    try {
      // Workaround for Hochfrequenz/fristenkalender-functions#426: AddWorkingDays with -1
      // and end_date_type=inclusive answers the NEXT Werktag. PreviousWorkingDay gives the
      // same date as "-1 Werktag, inclusive" should (checked for weekend, Feiertag and
      // year-end starts). Remove this branch once #426 is fixed.
      const url =
        days === -1
          ? `${API_BASE_URL}/api/PreviousWorkingDay/${start}`
          : `${API_BASE_URL}/api/AddWorkingDays/${start}/${days}?end_date_type=inclusive`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = await response.json();
      if (mine !== latestRequest) return;
      result = formatResult(
        days === -1 ? body.previous_working_day : body.result_date,
      );
    } catch (error) {
      if (mine !== latestRequest) return;
      console.error(error);
      unavailable = true;
    }
  }

  function updateUrl() {
    const params = new URLSearchParams();
    if (startText !== "") params.set("start", startText);
    if (tageText !== "") params.set("tage", tageText);
    const query = params.toString();
    goto(query ? resolve(`werktage/?${query}`) : resolve("werktage/"), {
      replace: true,
      reset: false,
    });
  }

  function onStartInput(event: Event) {
    startText = (event.currentTarget as HTMLInputElement).value;
    updateUrl();
  }

  function onTageInput(event: Event) {
    tageText = (event.currentTarget as HTMLInputElement).value.trim();
    typing = true;
    updateUrl();
  }
</script>

<svelte:head>
  <title>Werktage berechnen</title>
</svelte:head>

<div
  class="flex flex-col flex-1 md:flex-initial md:min-h-full bg-fristenkalender_secondary relative"
>
  <!-- With the MCP panel open above the footer: the panel is inside.
    From md a size container, as the calendar's header: with enlarged text the panel hangs from
    its right edge (see mcp-panel.svelte). Not below md, where the panel is fixed: older browsers
    would hang it from a container. -->
  <header
    class="flex items-center justify-between gap-4 bg-fristenkalender_primary px-3 py-2 z-[60] md:relative md:[container-type:inline-size]
      has-[#mcp-panel:not([hidden])]:z-[80]"
  >
    <div class="flex items-center gap-x-3 gap-y-1 flex-wrap min-w-0">
      <div class="flex-none pl-1 sm:pl-3">
        <a
          href={resolve("/")}
          title="landingpage"
          class="inline-flex items-center justify-center min-w-10 min-h-10 md:inline md:min-w-0 md:min-h-0"
        >
          <IconSymbol size={23} />
        </a>
      </div>
      <span class="text-lg sm:text-xl text-black/70">Werktage berechnen</span>
      <a
        href={resolve("fristenkalender/")}
        class="inline-flex items-center min-h-10 md:inline md:min-h-0 text-black/70 underline sm:ml-2 whitespace-nowrap"
      >
        Fristenkalender
      </a>
    </div>
    <div class="flex-none sm:py-2 sm:pr-3">
      <div class="flex items-center gap-4">
        <McpPanel selectedMonth={currentMonth} selectedYear={currentYear} />
        <AuthButton
          background="bg-fristenkalender_secondary"
          textColor="text-black/70"
        />
      </div>
    </div>
  </header>

  <div class="flex-1">
    <div
      class="flex flex-col gap-4 md:gap-6 px-4 py-4 md:px-24 md:py-12 max-w-3xl"
    >
      <h1 class="text-2xl font-medium text-black/70">Werktage berechnen</h1>

      <div class="grid grid-cols-2 gap-4 sm:flex sm:flex-wrap">
        <label class="flex flex-col gap-1 text-black/70">
          Startdatum
          <input
            type="date"
            aria-describedby={startError ? "start-error" : undefined}
            aria-invalid={startError ? "true" : undefined}
            class="rounded border border-black/30 bg-white px-2 py-1"
            value={startValid ? startText : ""}
            on:input={onStartInput}
          />
        </label>
        <div class="flex flex-col gap-1 text-black/70">
          <label class="flex flex-col gap-1">
            Anzahl Werktage
            <input
              type="text"
              inputmode="numeric"
              autocomplete="off"
              class="rounded border border-black/30 bg-white px-2 py-1"
              value={tageText}
              aria-describedby={tageError
                ? "tage-hint tage-error"
                : "tage-hint"}
              aria-invalid={tageError ? "true" : undefined}
              on:input={onTageInput}
            />
          </label>
          <span id="tage-hint" class="text-sm text-black/60">
            negativ: Werktage davor
          </span>
        </div>
      </div>

      <!-- The messages quote the input: a long one without a space has to wrap. -->
      <div
        aria-live="polite"
        class="flex flex-col gap-1 [overflow-wrap:anywhere]"
      >
        {#if startError}<p id="start-error" class="text-red-700">
            {startError}
          </p>{/if}
        {#if tageError}<p id="tage-error" class="text-red-700">
            {tageError}
          </p>{/if}
        {#if unavailable}
          <p class="text-red-700">
            Die Berechnung ist gerade nicht erreichbar.
          </p>
        {/if}
        {#if result}
          <p class="text-xl font-medium text-black/80">Ergebnis: {result}</p>
        {/if}
      </div>

      <p class="text-black/70">
        Der Starttag zählt nicht mit, der letzte Tag der Frist schon: 3 Werktage
        ab Montag enden am Donnerstag. Werktage sind keine Samstage, Sonntage,
        gesetzlichen Feiertage und weder der 24. noch der 31. Dezember.
      </p>
      <p class="text-black/70">
        nWT-Fristen eines Monats: Startdatum ist der letzte Tag des Vormonats.
        LWT und 3LWT werden vom Monatsende gezählt und lassen sich hier nicht
        berechnen; sie stehen im
        <a href={resolve("fristenkalender/")} class="underline">
          Fristenkalender
        </a>.
      </p>
    </div>
  </div>
</div>
