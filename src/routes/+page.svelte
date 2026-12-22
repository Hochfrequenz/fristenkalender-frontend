<script lang="ts">
  import "#src/app.scss";

  import { onDestroy } from "svelte";

  import { IconLogin } from "#lib/components/index.ts";
  import auth from "#src/auth/authService.ts";
  import { error, isAuthenticated } from "#src/store.ts";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";

  // On small phones the message could otherwise end up outside the visible part
  // of the section: bring it into view together with the button to try again.
  // Fonts that arrive later reflow the card, and the footer takes height from the section once
  // it has loaded the versions: follow both until the user scrolls.
  function bringIntoView(message: HTMLElement) {
    const block = message.parentElement!;
    const section = message.closest("section")!;
    const observer = new window.ResizeObserver(() =>
      block.scrollIntoView({ block: "nearest" }),
    );
    const stop = () => observer.disconnect();
    observer.observe(section);
    observer.observe(section.firstElementChild!);
    section.addEventListener("touchstart", stop, { passive: true });
    section.addEventListener("wheel", stop, { passive: true });
    return {
      destroy() {
        stop();
        section.removeEventListener("touchstart", stop);
        section.removeEventListener("wheel", stop);
      },
    };
  }

  // A login message belongs to this visit. Cleared on leaving, not on mount: a failed return
  // sets it before the page is mounted.
  onDestroy(() => error.set(null));

  async function checkAuthentication() {
    if ($isAuthenticated) {
      goto(resolve("fristenkalender/"));
    } else {
      await auth.loginWithRedirect();
    }
  }
</script>

<section
  class="bg-fristenkalender_primary flex-grow flex flex-col overflow-y-auto"
>
  <div
    class="rounded-3xl bg-fristenkalender_secondary
    w-[calc(100%-2rem)] max-w-md mx-auto my-auto p-6
    md:w-1/3 md:max-w-none md:p-12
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
      So können alle offiziellen Fristen, beispielsweise der GPKE und MaBiS, in
      Ihre Kalender importiert und dort als Ereignisse angezeigt werden.
    </h3>
    <div class="text-hf-weiches-schwarz text-sm mt-5 opacity-50 italic">
      <span class="font-medium">DISCLAIMER:</span> Wir geben unser Bestes, dass alle
      Daten korrekt und vollständig sind – können aber trotzdem nicht ausschließen,
      dass sich vereinzelt Fehler einschleichen.
    </div>
    <div class="mt-10 flex scroll-my-4 flex-col items-center relative z-10">
      {#if $error}
        <p
          role="alert"
          use:bringIntoView
          class="my-4 text-center text-sm text-red-800"
        >
          {$error}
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
