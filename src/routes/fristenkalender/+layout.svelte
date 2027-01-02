<script lang="ts">
  import "#src/app.scss";

  import { FooterTools } from "#lib/components/index.ts";
</script>

<div class="flex flex-col flex-1 md:flex-initial md:h-full">
  <main class="flex-1 flex flex-col md:block md:min-h-0">
    <slot />
  </main>
  <FooterTools />
</div>
