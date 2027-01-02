<script lang="ts">
  import { asset } from "$app/paths";

  export let width = "16";
  export let height = "16";
  export let stroke = "rgb(0 0 0 / 0.7)";
</script>

<img
  src={asset("companystylesheet/icons/herz.svg")}
  {width}
  {height}
  alt="Heart icon"
  style="stroke: {stroke}"
  class="mx-1 inline align-middle md:block"
/>
