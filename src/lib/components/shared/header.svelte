<script lang="ts">
  import {
    AuthButton,
    CalendarMonthSelect,
    CalendarTypeSelect,
    CalendarYearSelect,
    DownloadButton,
    IconSymbol,
    McpPanel,
  } from "#lib/components/index.ts";
  import type { MonthValue } from "#lib/types/calendar-month.ts";
  import type { TypeValue } from "#lib/types/calendar-type.ts";
  import { beforeNavigate } from "$app/navigation";
  import { resolve } from "$app/paths";

  export let background = "bg-fristenkalender_primary";
  export let selectedYear: number;
  export let selectedMonth: MonthValue;
  export let selectedType: TypeValue;
  // For the closed Glossar button, which has to stay below the header.
  export let height = 0;

  // Below md, Download, MCP and Abmelden sit in a menu; the selects stay in the header.
  let menuOpen = false;
  let menuButton: HTMLButtonElement;

  beforeNavigate(() => {
    menuOpen = false;
  });

  // On the window, so that it runs after the MCP panel's document listener: that one closes
  // its own dialog first and marks the key as used.
  function onKeydown(e: KeyboardEvent) {
    if (menuOpen && e.key === "Escape" && !e.defaultPrevented) {
      menuOpen = false;
      menuButton.focus();
    }
  }
</script>

<svelte:window on:keydown={onKeydown} />

<!-- Below md the row with title and selects is the container, not the header: Chrome < 129,
  Firefox < 133 and Safari < 18.4 apply layout containment to a container, and the MCP panel,
  fixed there, would hang from the header and scroll away. Both are equally wide.

  Container: media queries do not know the root font size, rem in a container query does. So the
  thresholds below follow enlarged text. They measure the header without its padding. At 100 %
  that is at least 45rem from md (768 px, also with a scrollbar) and more than 15.5rem from
  273 px of window width.

  With the MCP panel open above the footer and the open Glossar drawer: the panel is
  inside. -->
<header
  bind:offsetHeight={height}
  class="flex flex-wrap items-center gap-x-4 gap-y-2 {background} px-[12px] py-2 md:px-3 z-[60] md:relative md:[container-type:inline-size]
    has-[#mcp-panel:not([hidden])]:z-[80]"
>
  <!-- From md one unbreakable block. The header wraps by its basis, not by the width of its
    content: the buttons stay beside it while 40.5rem are left for it (at 100 % from 856 px of
    window), and title and selects (down to 8.5rem) shrink to make that room. Where the header
    itself is too narrow (45rem: enlarged text), title, selects and buttons wrap as items of one
    row each (contents), so that the header stays low: the Glossar button has to stay clear. Not
    under 352 px of height, where even that header would leave the button no room. -->
  <div
    class="flex w-full flex-wrap items-center gap-[12px] [container-type:inline-size] md:[container-type:normal] md:gap-3 md:grow md:basis-[40.5rem] md:min-w-0 md:flex-nowrap md:[@media(min-height:352px)]:[@container(max-width:45rem)]:contents"
  >
    <div class="flex-none pl-[12px] md:pl-3">
      <a
        href={resolve("/")}
        title="landingpage"
        class="inline-flex items-center justify-center min-w-[40px] min-h-10 md:inline md:min-w-0 md:min-h-0"
      >
        <IconSymbol size={23} />
      </a>
    </div>

    <!-- Below md, with enlarged text, "Fristenkalender" at full size is wider than the room between
      logo and menu button, and a title on a line of its own makes the header cover the closed
      Glossar. So the title grows only as far as the screen allows, and the spacing beside it not
      at all. At 100 % text nothing differs. -->
    <span
      class="min-w-0 flex-1 text-[min(1.25rem,6.5vw)] leading-[1.4] text-black/70 md:flex-initial md:text-xl"
    >
      Digitaler Fristenkalender
    </span>

    <button
      bind:this={menuButton}
      type="button"
      aria-label="Menü"
      aria-expanded={menuOpen}
      aria-controls="header-menu"
      on:click={() => (menuOpen = !menuOpen)}
      class="flex h-[44px] w-[44px] flex-none items-center justify-center rounded-full bg-fristenkalender_secondary
        text-black/70 shadow-md ring-1 ring-black/5 md:hidden"
    >
      <svg
        class="h-5 w-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M4 6h16M4 12h16M4 18h16" />
      </svg>
    </button>

    <!-- Narrow with enlarged text, two selects beside each other cut off their values: one per row.
      The limit is 15.5rem at 100 % (which no phone reaches) and 16.25rem above. Not in windows
      under 465 px of height: there a header this high could not leave room for the Glossar button. -->
    <div
      class="grid w-full grid-cols-2 gap-3 [&>:last-child]:col-span-2 md:ml-4 md:flex md:w-auto md:min-w-[27.5rem] md:gap-4 md:pb-1.5
        [@media(min-height:465px)]:[@container(max-width:min(16.25rem,calc(15.5rem+(1rem-16px)*99)))]:grid-cols-1 [@media(min-height:465px)]:[@container(max-width:min(16.25rem,calc(15.5rem+(1rem-16px)*99)))]:[&>:last-child]:col-span-1
        md:[@media(min-height:352px)]:[@container(max-width:45rem)]:contents
        md:[@media(min-height:352px)]:[@container(max-width:45rem)]:[&>*]:grow md:[@media(min-height:352px)]:[@container(max-width:45rem)]:[&>*]:basis-[8.5rem]"
    >
      <CalendarYearSelect bind:selectedYear />
      <CalendarMonthSelect bind:selectedMonth />
      <CalendarTypeSelect bind:selectedType />
    </div>
  </div>

  <!-- Hidden with CSS, so that the controls keep their state. -->
  <div
    id="header-menu"
    class="{menuOpen
      ? 'flex'
      : 'hidden'} w-full items-center justify-end gap-4 md:ml-auto md:flex md:w-auto md:py-2 md:pr-3 md:[@media(min-height:352px)]:[@container(max-width:45rem)]:py-0 md:[@media(min-height:352px)]:[@container(max-width:45rem)]:pr-0 md:[@media(min-height:352px)]:[@container(max-width:45rem)]:gap-2"
  >
    <DownloadButton {selectedYear} />
    <McpPanel {selectedMonth} {selectedYear} />
    <AuthButton
      background="bg-fristenkalender_secondary"
      textColor="text-black/70"
    />
  </div>
</header>
