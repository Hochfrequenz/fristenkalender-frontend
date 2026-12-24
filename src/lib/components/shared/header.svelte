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

<!-- Container: media queries do not know the root font size, rem in a container query does. So the
  thresholds below follow enlarged text. They measure the header without its padding. At 100 %
  that is at least 45.5rem from md (768 px, also with a scrollbar) and more than 15.5rem from
  273 px of window width.

  With the MCP panel open above the footer and the open Glossar drawer: the panel is
  inside. -->
<header
  class="flex flex-wrap items-center gap-x-4 gap-y-2 {background} px-[12px] py-2 md:px-3 z-[60] [container-type:inline-size]
    has-[#mcp-panel:not([hidden])]:z-[80]"
>
  <!-- From md one unbreakable block: title and selects shrink before anything wraps. Where even
    then they do not fit (45.5rem: enlarged text), title, selects and buttons wrap as items of one
    row each (contents), so that the header stays low: the Glossar button has to stay clear. -->
  <div
    class="flex w-full flex-wrap items-center gap-[12px] md:gap-3 md:w-auto md:min-w-0 md:flex-nowrap md:[@container(max-width:45.5rem)]:contents"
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

    <!-- Up to 15.5rem, two selects beside each other cut off their values: one per row. -->
    <div
      class="grid w-full grid-cols-2 gap-3 [&>:last-child]:col-span-2 md:ml-4 md:flex md:w-auto md:min-w-0 md:gap-4 md:pb-1.5
        [@container(max-width:15.5rem)]:grid-cols-1 [@container(max-width:15.5rem)]:[&>:last-child]:col-span-1
        md:[@container(max-width:45.5rem)]:contents
        md:[@container(max-width:45.5rem)]:[&>*]:grow md:[@container(max-width:45.5rem)]:[&>*]:basis-[8.5rem]"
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
      : 'hidden'} w-full items-center justify-end gap-4 md:ml-auto md:flex md:w-auto md:py-2 md:pr-3 md:[@container(max-width:45.5rem)]:py-0"
  >
    <DownloadButton {selectedYear} />
    <McpPanel {selectedMonth} {selectedYear} />
    <AuthButton
      background="bg-fristenkalender_secondary"
      textColor="text-black/70"
    />
  </div>
</header>
