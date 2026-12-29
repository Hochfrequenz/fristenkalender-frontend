<script lang="ts">
  import { asset } from "$app/paths";

  export let headerHeight = 0;

  let isOpen = false;
  let panel: HTMLDivElement;

  function toggleSidebar() {
    isOpen = !isOpen;
    // Below md the drawer scrolls; closed, its label has to be in the strip again.
    if (!isOpen) panel.scrollTop = 0;
  }
</script>

<!-- The box is as wide as the drawer, also while that is shifted out of the screen: only the
  drawer and its button take touches and clicks.

  The open drawer lies above header and footer, which would cover its rows. It is never higher
  than the screen minus 6rem and scrolls inside itself; at 100 % text that limit only bites
  below 596 px of height (phone held sideways, zoomed browser). From md and below 624 px of
  height it sits 14px lower, or it would cover the lower edge of the field "Jahr". Closed, it must not scroll:
  content higher than the drawer (enlarged text) would also move its button off the screen.

  Below md and 400 px of height the closed drawer sits lower, or the header would hide its label.
  The inner min() keeps its button on the screen. From md and below 640 px of height it sits lower
  only with enlarged text, by 9px for every pixel of font size above 16, to clear the higher
  header. Where that is not enough, the style below moves button and label under the header. -->
<div
  class="pointer-events-none fixed left-0 -translate-y-1/2 flex h-[500px] {isOpen
    ? 'top-1/2 z-[70] md:[@media(max-height:623px)]:mt-[14px]'
    : 'closed z-50 [--top:50%] [@media(max-height:399px)]:[--top:min(13rem,calc(100%-6rem))] md:[@media(max-height:639px)]:[--top:calc(50%+max(0px,(1rem-16px)*9))]'}"
  style:--header="{headerHeight}px"
>
  <div
    class="relative self-center md:self-auto [@media(max-height:595px)]:self-center"
  >
    <div
      class="flex transition-transform duration-300 ease-in-out"
      class:translate-x-0={isOpen}
      class:-translate-x-[calc(100%-2.5rem)]={!isOpen}
    >
      <!-- No max-md: variants here: Tailwind drops them because the screens mix px and rem.
        Below md no wider than the screen. It has its own background: the one below does not
        scroll along. -->
      <div
        bind:this={panel}
        class:open-drawer={isOpen}
        class="pointer-events-auto [container-type:inline-size] relative shadow-lg p-3 rounded-r-lg h-full w-[calc(100vw-3rem)] max-w-[500px] max-h-[calc(100dvh-6rem)] bg-fristenkalender_primary md:w-[500px] md:max-w-none {isOpen
          ? 'overflow-y-auto overscroll-contain'
          : 'overflow-hidden'}"
      >
        <div
          class="absolute top-1/2 -translate-y-1/2 transition-opacity duration-300 right-4 z-20"
          class:opacity-0={isOpen}
          class:opacity-100={!isOpen}
        >
          <span
            class="block -rotate-180 font-medium text-black/70"
            style="writing-mode: vertical-rl; margin-left: -20px;"
          >
            GLOSSAR
          </span>
        </div>

        <div
          class="absolute inset-0 bg-fristenkalender_primary transition-opacity duration-300 rounded-r-lg"
          class:opacity-99={isOpen}
          class:opacity-100={!isOpen}
        ></div>

        <div
          class="flex flex-col justify-center relative z-10 transition-opacity duration-300 h-full"
          class:opacity-0={!isOpen}
          class:opacity-100={isOpen}
        >
          <div class="px-0 py-4 md:px-4 h-full flex items-center">
            <!-- Below md long words are hyphenated; "anywhere" only where that is not enough. -->
            <table
              lang="de"
              class="w-full hyphens-auto [overflow-wrap:anywhere] md:hyphens-manual md:[overflow-wrap:normal]"
            >
              <tbody>
                <tr>
                  <td
                    class="py-2 pr-2 md:pr-4 align-top font-medium whitespace-nowrap md:whitespace-normal"
                  >
                    1 WT
                  </td>
                  <td class="py-2">1. Werktag im Monat (nach BDEW)</td>
                </tr>
                <tr>
                  <td
                    class="py-2 pr-2 md:pr-4 align-top font-medium whitespace-nowrap md:whitespace-normal"
                  >
                    3LWT
                  </td>
                  <td class="py-2">3. letzter Werktag im Monat (nach BDEW)</td>
                </tr>
                <tr>
                  <td
                    class="py-2 pr-2 md:pr-4 align-top font-medium whitespace-nowrap md:whitespace-normal"
                  >
                    MaBiS
                  </td>
                  <td class="py-2">
                    Marktregeln für die Durchführung der Bilanzkreisabrechnung
                    Strom
                  </td>
                </tr>
                <tr>
                  <td
                    class="py-2 pr-2 md:pr-4 align-top font-medium whitespace-nowrap md:whitespace-normal"
                  >
                    GPKE
                  </td>
                  <td class="py-2">
                    Geschäftsprozesse zur Kundenbelieferung mit Elektrizität
                  </td>
                </tr>
                <tr>
                  <td
                    class="py-2 pr-2 md:pr-4 align-top font-medium whitespace-nowrap md:whitespace-normal"
                  >
                    GeLi Gas
                  </td>
                  <td class="py-2">Geschäftsprozesse Lieferantenwechsel Gas</td>
                </tr>
                <tr>
                  <td
                    class="py-2 pr-2 md:pr-4 align-top font-medium whitespace-nowrap md:whitespace-normal"
                  >
                    KOV
                  </td>
                  <td class="py-2">Kooperationsvereinbarung Gas</td>
                </tr>
                <tr>
                  <td
                    class="py-2 pr-2 md:pr-4 align-top font-medium whitespace-nowrap md:whitespace-normal"
                  >
                    BKV
                  </td>
                  <td class="py-2">Bilanzkreisverantwortlicher</td>
                </tr>
                <tr>
                  <td
                    class="py-2 pr-2 md:pr-4 align-top font-medium whitespace-nowrap md:whitespace-normal"
                  >
                    MGV
                  </td>
                  <td class="py-2">Marktgebietsverantwortlicher</td>
                </tr>
                <tr>
                  <td
                    class="py-2 pr-2 md:pr-4 align-top font-medium whitespace-nowrap md:whitespace-normal"
                  >
                    ÜNB
                  </td>
                  <td class="py-2">Übertragungsnetzbetreiber</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Closed and below md, the button stays inside the 40 px strip, under the label: half
        outside, it would hide the first digits of the dates. -->
      <button
        on:click={toggleSidebar}
        class="pointer-events-auto absolute -translate-y-1/2 {isOpen
          ? 'top-1/2 -right-5'
          : 'z-20 top-[calc(50%+4.5rem)] right-0 md:z-auto md:top-1/2 md:-right-5'} bg-fristenkalender_secondary rounded-full p-1.5 md:p-1 hover:scale-110 transition-transform duration-200"
      >
        {#if isOpen}
          <!-- toggle off -->
          <img
            src={asset("companystylesheet/icons/glossar_links.svg")}
            width="28"
            height="28"
            alt="Close glossary"
            style="stroke: currentColor"
          />
        {:else}
          <!-- toggle on -->
          <img
            src={asset("companystylesheet/icons/glossar_rechts.svg")}
            width="28"
            height="28"
            alt="Open glossary"
            style="stroke: currentColor"
          />
        {/if}
      </button>
    </div>
  </div>
</div>

<style>
  /* Closed, button and label start below the header as measured, as far as the screen allows.
    offset: from the drawer's middle to the button's; half: half the button; label: from the
    drawer's middle to the label's (2.25rem is half its height), which in a low window stays on
    the screen rather than clear of the header. The last term is zero at 100 % text, so nothing
    moves there. */
  .closed {
    --offset: 4.5rem;
    --half: calc(14px + 0.375rem);
    --label: 0px;
    top: max(
      var(--top),
      min(
        max(
          var(--header) - var(--offset) + var(--half),
          min(var(--header) + 2.25rem, 100% - 2.25rem) - var(--label)
        ),
        100% - var(--offset) - var(--half),
        var(--top) + (1rem - 16px) * 999
      )
    );
  }

  @media (min-width: 768px) {
    .closed {
      --offset: 0px;
      --half: calc(14px + 0.25rem);
      /* The label sits at the button's height, not at the drawer's middle. */
      --label: var(--offset);
    }
  }

  /* From 596 px of height the drawer's content starts at the top of its 500 px box, so where the
    screen leaves it less than 500 px, its middle is higher. */
  @media (min-width: 768px) and (min-height: 596px) {
    .closed {
      --offset: min(0px, (100dvh - 6rem - 500px) / 2);
    }

    /* The drawer starts 250 px above the middle of the screen, so with enlarged text 6rem less
      than the screen still reaches below it. At 100 % this limit is above 500 px. */
    .open-drawer {
      max-height: min(100dvh - 6rem, 50dvh + 250px - 1rem);
    }
  }

  /* With enlarged text two columns leave a few letters per line (narrow drawer) or push the table
    out of the 500 px drawer: each term then stands above its text. rem in a container query is
    the root font size. Measured without the drawer's padding: 440 px and more is the 500 px drawer.
    At 100 % text this applies only below 273 px of window width. */
  @container (max-width: 12.5rem) or ((min-width: 440px) and (max-width: 18.5rem)) {
    table {
      hyphens: auto;
      overflow-wrap: anywhere;
    }

    td {
      display: block;
    }

    td:first-child {
      padding-bottom: 0;
    }

    td:last-child {
      padding-top: 0;
    }
  }
</style>
