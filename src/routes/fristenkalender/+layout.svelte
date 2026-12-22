<script lang="ts">
  import "#src/app.scss";

  import { FooterTools } from "#lib/components/index.ts";
</script>

<div class="flex flex-col max-md:flex-1 md:h-full">
  <main class="flex-1 max-md:flex max-md:flex-col md:min-h-0">
    <slot />
  </main>
  <FooterTools />
</div>
