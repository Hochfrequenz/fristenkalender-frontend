<script lang="ts">
  import "#src/app.scss";

  import { onDestroy } from "svelte";

  import { IconLogin } from "#lib/components/index.ts";
  import auth from "#src/auth/authService.ts";
  import { error, isAuthenticated } from "#src/store.ts";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";

  // A login message belongs to this visit. Cleared on leaving, not on mount: a failed return
  // sets it before the page is mounted.
  onDestroy(() => error.set(null));

  // Kept once a message has appeared: a retry clears the message for a moment, and its space
  // must stay, so that the button neither leaves the screen nor moves under the finger.
  let lastError = "";
  $: if ($error) lastError = $error;

  async function checkAuthentication() {
    if ($isAuthenticated) {
      goto(resolve("fristenkalender/"));
    } else {
      await auth.loginWithRedirect();
    }
  }
</script>

<!-- A scroll box only from md: below, it would stop the button from sticking to the screen.
  Container: rem in a container query is the root font size, so up to 17rem means a narrow screen
  with enlarged text (or one under 273 px). There words break and the card gets less padding. -->
<section
  class="bg-fristenkalender_primary flex-grow flex flex-col md:overflow-y-auto [container-type:inline-size]"
>
  <div
    lang="de"
    class="rounded-3xl bg-fristenkalender_secondary
    w-[calc(100%-2rem)] max-w-md mx-auto my-auto p-6
    md:w-1/3 md:min-w-80 md:max-w-none md:p-12
    [@container(max-width:17rem)]:p-3 [@container(max-width:17rem)]:hyphens-auto [@container(max-width:17rem)]:[overflow-wrap:anywhere]
    shadow-lg
    transition-all
    duration-300
    ring-1
    ring-black/5
    hover:ring-black/10
    relative
    before:absolute
    before:inset-0
    before:rounded-3xl
    before:pointer-events-none
    after:absolute
    after:inset-0
    after:rounded-3xl
    after:pointer-events-none"
  >
    <h1 class="text-3xl text-black/70 pb-5">Digitaler Fristenkalender</h1>
    <h2
      class="flex text-lg border-b-2 border-fristenkalender_tone text-black/70 pb-3 mb-5 uppercase"
    >
      Fristen im Blick und Zukunft im Griff
    </h2>
    <h3
      class="text-black/70 space-y-3 border-b-2 border-dashed border-fristenkalender_tone pb-5"
    >
      Der digitale Fristenkalender bringt den bewährten
      Hochfrequenz-Fristenkalender vom Wandformat direkt in Ihre Kalender-App.
      So können alle offiziellen Fristen, beispielsweise der GeLi Gas und MaBiS,
      in Ihre Kalender importiert und dort als Ereignisse angezeigt werden.
    </h3>
    <div class="text-hf-weiches-schwarz text-sm mt-5 opacity-50 italic">
      <span class="font-medium">DISCLAIMER:</span> Wir geben unser Bestes, dass alle
      Daten korrekt und vollständig sind – können aber trotzdem nicht ausschließen,
      dass sich vereinzelt Fehler einschleichen.
    </div>
    <!-- With a message, it and the button stick to the bottom of the screen: visible without
      scrolling, also when fonts or the footer arrive late. -->
    <div
      class="z-10 flex flex-col items-center {lastError
        ? 'sticky bottom-0 -mx-4 rounded-2xl bg-fristenkalender_secondary px-4 pb-2'
        : 'relative mt-10'}"
    >
      {#if $error}
        <p role="alert" class="my-4 text-center text-sm text-red-800">
          {$error}
        </p>
      {:else if lastError}
        <p aria-hidden="true" class="invisible my-4 text-center text-sm">
          {lastError}
        </p>
      {/if}
      <button
        on:click={checkAuthentication}
        class="flex flex-row items-center gap-2 rounded-full bg-fristenkalender_primary text-weichesschwarz text-lg px-5 py-2
          ring-1
          ring-black/5
          hover:ring-black/10
          transition-all
          duration-300
          ease-in-out"
      >
        <IconLogin /> Jetzt öffnen
      </button>
    </div>
  </div>
</section>
