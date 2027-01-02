<script lang="ts">
  import { page } from "$app/state";

  export let background = "bg-white";

  $: besideGlossar = page.route.id === "/fristenkalender";
</script>

<!-- Below md the calendar has the closed Glossar drawer as a 40 px strip at the left edge. pl-9
  and the pills' own mx-1 keep every pill clear of it; the row gives up its side padding and the
  pills half of their margin, so that common phones need no further row of pills. -->
<footer
  class="flex items-center {background} {besideGlossar ? 'pl-9 md:pl-0' : ''}"
>
  <div
    class="min-w-0 flex-1 flex justify-center p-[0.5em] {besideGlossar
      ? 'px-0 md:px-[0.5em]'
      : ''}"
  >
    <div
      class="flex min-w-0 flex-wrap items-center justify-center text-sm text-black/70 text-center {besideGlossar
        ? '[&>a]:mx-1 [&>a]:max-w-[calc(100%-0.5rem)] md:[&>a]:mx-2 md:[&>a]:max-w-none'
        : ''}"
    >
      <a
        href="https://ahb-tabellen.hochfrequenz.app"
        target="_blank"
        rel="noopener noreferrer"
        style="font:14px/22px Roboto, sans-serif; line-height:1.5;"
        class="flex flex-row items-center rounded-full bg-ahb_tone text-white text-lg px-2 py-1 m-2 min-h-10 md:min-h-0
            ring-1
            ring-black/5
            hover:ring-black/10
            transition-all
            duration-300
            ease-in-out"
      >
        AHB-Tabellen
      </a>
      <a
        href="https://fristenkalender.hochfrequenz.app"
        target="_blank"
        rel="noopener noreferrer"
        style="font:14px/22px Roboto, sans-serif; line-height:1.5;"
        class="flex flex-row items-center rounded-full bg-fristenkalender_primary text-white text-lg px-2 py-1 m-2 min-h-10 md:min-h-0
            ring-1
            ring-black/5
            hover:ring-black/10
            transition-all
            duration-300
            ease-in-out"
      >
        Fristenkalender
      </a>
      <a
        href="https://bedingungsbaum.hochfrequenz.app"
        target="_blank"
        rel="noopener noreferrer"
        style="font:14px/22px Roboto, sans-serif; line-height:1.5;"
        class="flex flex-row items-center rounded-full bg-bedingungsbaum_primary text-white text-lg px-2 py-1 m-2 min-h-10 md:min-h-0
            ring-1
            ring-black/5
            hover:ring-black/10
            transition-all
            duration-300
            ease-in-out"
      >
        Bedingungsbaum
      </a>
      <a
        href="https://ebd.hochfrequenz.app"
        target="_blank"
        rel="noopener noreferrer"
        style="font:14px/22px Roboto, sans-serif; line-height:1.5;"
        class="flex flex-row items-center rounded-full bg-ebd_primary text-white text-lg px-2 py-1 m-2 min-h-10 md:min-h-0
            ring-1
            ring-black/5
            hover:ring-black/10
            transition-all
            duration-300
            ease-in-out"
      >
        Entscheidungsbaumdiagramme
      </a>
      <a
        href="https://mako-prozesse.hochfrequenz.app"
        target="_blank"
        rel="noopener noreferrer"
        style="font:14px/22px Roboto, sans-serif; line-height:1.5;"
        class="flex flex-row items-center rounded-full bg-mako_primary text-white text-lg px-2 py-1 m-2 min-h-10 md:min-h-0
            ring-1
            ring-black/5
            hover:ring-black/10
            transition-all
            duration-300
            ease-in-out"
      >
        MaKo-Prozesse
      </a>
    </div>
  </div>
</footer>
