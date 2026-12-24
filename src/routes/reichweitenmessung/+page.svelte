<script lang="ts">
  import { onMount } from "svelte";

  import {
    getUmamiWebsiteId,
    isOptedOut,
    setOptedOut,
  } from "#lib/analytics/umami.ts";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";

  const link = "text-[#1f5f55] font-medium underline hover:no-underline";
  const h2 =
    "flex text-lg border-b-2 border-fristenkalender_tone text-black/70 pb-3 mb-5 uppercase";

  // null until mounted, and when the browser blocks localStorage (e.g. strict privacy modes).
  let optedOut: boolean | null = null;
  let storageUnavailable = false;
  // Without a valid website ID there is no measurement, so the page has nothing to say: it stays
  // empty and sends the visitor to the start page. False until checked, so nothing flashes.
  let measurementConfigured = false;
  let doNotTrack = false;

  onMount(() => {
    if (getUmamiWebsiteId() === "") {
      // replace: the redirect replaces this history entry, so the back button does not land
      // on it again.
      goto(resolve("/"), { replace: true });
      return;
    }
    measurementConfigured = true;
    doNotTrack = window.navigator.doNotTrack === "1";
    try {
      optedOut = isOptedOut(window.localStorage);
    } catch {
      storageUnavailable = true;
    }
  });

  function toggle() {
    try {
      setOptedOut(window.localStorage, !optedOut);
      optedOut = isOptedOut(window.localStorage);
    } catch {
      storageUnavailable = true;
    }
  }
</script>

<svelte:head>
  <title>Reichweitenmessung – Fristenkalender</title>
</svelte:head>

{#if measurementConfigured}
  <!-- Container: rem in a container query is the root font size. The title needs 339 px of window
    at 100 % text; up to 338 px (21.125rem) words break, up to 17rem also with less padding. -->
  <section
    class="bg-fristenkalender_primary flex-grow md:overflow-y-auto [container-type:inline-size]"
  >
    <div
      class="flex justify-center px-4 py-10 [@container(max-width:17rem)]:px-2"
    >
      <div
        lang="de"
        class="rounded-3xl w-full max-w-2xl min-w-0 bg-fristenkalender_secondary p-8 md:p-12
      shadow-lg ring-1 ring-black/5 text-black/70 [@container(max-width:17rem)]:p-3
      [@container(max-width:21.125rem)]:hyphens-auto [@container(max-width:21.125rem)]:[overflow-wrap:anywhere]"
      >
        <h1 class="text-3xl pb-5">Reichweitenmessung</h1>

        <h2 class={h2}>Was wir messen</h2>
        <ul class="list-disc pl-5 space-y-2 pb-8">
          <li>
            Um den Fristenkalender zu verbessern, zählen wir, welche Seiten wie
            oft aufgerufen werden. Dafür nutzen wir Umami, selbst betrieben auf
            Servern in Deutschland.
          </li>
          <li>Es werden keine Cookies gesetzt.</li>
          <li>Ihre IP-Adresse wird nicht gespeichert.</li>
          <li>
            Besuche werden über eine pseudonyme Kennung zusammengefasst, die
            sich täglich ändert. Sie lässt keinen Rückschluss auf Ihre Person
            zu.
          </li>
          <li>
            Bildschirmauflösung und Spracheinstellung werden nicht übertragen.
          </li>
          <li>Die Daten werden nicht an Dritte weitergegeben.</li>
          <li>Wir werten die Daten nur zusammengefasst (aggregiert) aus.</li>
          <li>
            Wenn Ihr Browser „Do Not Track“ sendet, findet keine Messung statt.
          </li>
        </ul>

        <h2 class={h2}>Messung in diesem Browser</h2>
        {#if storageUnavailable}
          <p class="pb-4" data-testid="opt-out-status">
            Ihr Browser erlaubt dieser Seite keinen Zugriff auf den lokalen
            Speicher. Der Schalter ist deshalb nicht verfügbar.
          </p>
        {:else if optedOut !== null}
          <p class="pb-4" data-testid="opt-out-status">
            Die Reichweitenmessung ist in diesem Browser
            <strong>{optedOut ? "deaktiviert" : "aktiv"}</strong>.
          </p>
          <button
            type="button"
            on:click={toggle}
            data-testid="opt-out-toggle"
            class="rounded-full bg-fristenkalender_primary text-weichesschwarz px-5 py-2
            ring-1 ring-black/5 hover:ring-black/10 transition-all duration-300 ease-in-out"
          >
            {optedOut
              ? "Reichweitenmessung in diesem Browser aktivieren"
              : "Reichweitenmessung in diesem Browser deaktivieren"}
          </button>
        {/if}
        {#if doNotTrack}
          <p class="pt-4 text-sm">
            Ihr Browser sendet „Do Not Track“, daher wird ohnehin nicht
            gemessen.
          </p>
        {/if}
        <p class="pt-4 pb-8 text-sm">
          Die Einstellung gilt nur für diese App und nur für diesen Browser.
          Wenn Sie Ihre Browserdaten löschen, ist die Messung wieder aktiv.
        </p>

        <h2 class={h2}>Mehr erfahren</h2>
        <p>
          Weitere Informationen finden Sie in unserer
          <a
            class={link}
            target="_blank"
            rel="noopener noreferrer"
            href="https://www.hochfrequenz.de/datenschutz/"
          >
            Datenschutzerklärung
          </a>.
        </p>
      </div>
    </div>
  </section>
{/if}
