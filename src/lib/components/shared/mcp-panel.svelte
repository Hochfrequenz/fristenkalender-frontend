<script lang="ts">
  import { CopyButton } from "#lib/components/index.ts";
  import { MCP_FAMILY, OWN_SLUG } from "#lib/config/mcp-family.ts";
  import { mcpQuestionForMonth } from "#lib/config/mcp-questions.ts";
  import type { MonthValue } from "#lib/types/calendar-month.ts";
  import { beforeNavigate } from "$app/navigation";
  import { asset, resolve } from "$app/paths";

  export let selectedMonth: MonthValue;
  export let selectedYear: number;

  // static/icons/ai.svg is icons/ai.svg of Hochfrequenz/companystylesheet (0ef9d69), copied
  // byte for byte: the pinned stylesheet commit predates it, and this PR does not bump the submodule.
  const LABEL = "Mit KI-Agent verbinden";
  const own = MCP_FAMILY.find((entry) => entry.slug === OWN_SLUG)!;
  const panelId = "mcp-panel";
  /** What a press may hand the focus to. A press on anything else returns it to the control. */
  const FOCUSABLE =
    'a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"])';

  let open = false;
  let root: HTMLDivElement;
  let button: HTMLButtonElement;

  $: question = mcpQuestionForMonth(selectedMonth, selectedYear);

  function closeToButton() {
    open = false;
    button?.focus();
  }

  // On the document, not the root: after a click on plain text in the panel the focus is on body.
  function onKeydown(e: KeyboardEvent) {
    if (open && e.key === "Escape" && !e.defaultPrevented) {
      e.preventDefault();
      closeToButton();
    }
  }

  // Focus moving on to anything outside the control and the panel closes it.
  function onFocusout(e: FocusEvent) {
    if (
      open &&
      e.relatedTarget instanceof Node &&
      !root.contains(e.relatedTarget)
    ) {
      open = false;
    }
  }

  // pointerdown, not click: a tap on something that is not clickable sends no click on iOS.
  // A press on a control keeps its claim on the focus, plain content hands it back to the control.
  function onPointerDown(e: PointerEvent) {
    if (!open) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target && root.contains(target)) return;
    open = false;
    if (target?.closest(FOCUSABLE)) return;
    // After the press: the mousedown that follows moves the focus to body. preventDefault would
    // stop that, but also cancel mousedown for the content, e.g. dragging a diagram.
    setTimeout(() => {
      if (document.activeElement === document.body) button?.focus();
    });
  }

  // Any in-app navigation closes the panel (the header stays mounted when only the query changes).
  beforeNavigate(() => {
    open = false;
  });

  const link =
    "underline rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-fristenkalender_tone";
</script>

<svelte:document on:pointerdown={onPointerDown} on:keydown={onKeydown} />

<!-- From md in a header of at most 28rem (enlarged text) the panel does not fit left of its
  control: it then hangs from the header's right edge, at most as wide as the header. -->
<div
  class="relative flex-none mcppanel:[@container(max-width:28rem)]:static"
  bind:this={root}
  on:focusout={onFocusout}
  role="presentation"
>
  <button
    bind:this={button}
    type="button"
    aria-expanded={open}
    aria-controls={panelId}
    aria-label={LABEL}
    title={LABEL}
    on:click={() => (open = !open)}
    class="flex items-center justify-center gap-2 h-12 rounded-full bg-fristenkalender_secondary
      text-black/70 text-[16px] py-3 px-3 mcpword:px-5 shadow-md ring-1 ring-black/5
      transition-all duration-300 ease-in-out hover:scale-105"
  >
    <img
      src={asset("icons/ai.svg")}
      alt=""
      width="18"
      height="18"
      aria-hidden="true"
    />
    <span class="sr-only mcpword:not-sr-only">MCP</span>
  </button>
  <div
    id={panelId}
    role="dialog"
    aria-label={LABEL}
    hidden={!open}
    class="fixed inset-x-4 top-16 z-30 space-y-3 rounded-lg border border-fristenkalender_tone bg-white p-3 shadow-lg
      max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain scroll-pt-11
      mcppanel:absolute mcppanel:inset-x-auto mcppanel:right-0 mcppanel:top-full mcppanel:mt-2 mcppanel:w-[26rem]
      mcppanel:max-h-none mcppanel:overflow-visible mcppanel:overscroll-auto
      mcppanel:[@container(max-width:28rem)]:right-3 mcppanel:[@container(max-width:28rem)]:max-w-[calc(100%-1.5rem)]"
  >
    <!-- Below md the panel can lie on its own control, so it needs a way to close it. Sticky: it
         stays when the panel scrolls. Sizes in px, so that enlarged text leaves room. -->
    <div class="sticky -top-3 -my-3 flex justify-end bg-white mcppanel:hidden">
      <button
        type="button"
        aria-label="Schließen"
        on:click={closeToButton}
        class="flex h-[44px] w-[44px] items-center justify-center rounded-full text-black/70
          focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-fristenkalender_tone"
      >
        <svg
          class="h-[20px] w-[20px]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
    <div class="flex items-center gap-3 mcppanel:!mt-0">
      <code class="min-w-0 flex-1 break-all font-mono text-xs text-black/80">
        {own.mcpUrl}
      </code>
      <CopyButton text={own.mcpUrl} />
    </div>
    <div class="flex items-center gap-3">
      <p class="min-w-0 flex-1 text-sm text-black/80">{question}</p>
      <CopyButton text={question} />
    </div>
    <nav
      aria-label="MCP-Server der Familie"
      class="flex gap-3 text-xs text-black/80"
    >
      <p class="min-w-0 flex-1">
        {#each MCP_FAMILY as entry, i (entry.slug)}<span>
            {#if i > 0}<span aria-hidden="true">
                {" · "}
              </span>{/if}{#if entry.slug === OWN_SLUG}<span
                aria-current="page"
                class="font-semibold"
              >
                {entry.label}
              </span>{:else}<a
                href={entry.infoUrl}
                target="_blank"
                rel="noopener noreferrer"
                class={link}
              >
                {entry.label}
              </a>{/if}
          </span>{/each}
      </p>
      <a
        href={resolve("mcp-info/")}
        target="_blank"
        rel="noopener noreferrer"
        class="flex-none self-end font-medium {link}"
      >
        Einrichten →
      </a>
    </nav>
  </div>
</div>
