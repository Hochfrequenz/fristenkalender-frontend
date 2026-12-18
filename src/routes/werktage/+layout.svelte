<script lang="ts">
  import "#src/app.scss";

  import { FooterTools } from "#lib/components/index.ts";
</script>

<!-- Unlike the calendar, this page has no table that fills the screen: on a small screen page
     and footer scroll together instead of the footer squeezing the page to nothing. -->
<div class="flex flex-col h-full overflow-y-auto">
  <main class="flex-1">
    <slot />
  </main>
  <FooterTools />
</div>
