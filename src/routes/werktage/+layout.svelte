<script lang="ts">
  import "#src/app.scss";

  import { FooterTools } from "#lib/components/index.ts";
</script>

<!-- Unlike the calendar, this page has no table that fills the screen: page and footer scroll
     together (below md as part of the document) instead of the footer squeezing the page. -->
<div class="flex flex-col flex-1 md:flex-initial md:h-full md:overflow-y-auto">
  <main class="flex-1 flex flex-col md:block">
    <slot />
  </main>
  <FooterTools />
</div>
