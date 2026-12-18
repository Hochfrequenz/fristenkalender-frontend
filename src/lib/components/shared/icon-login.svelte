<script lang="ts">
  import { asset } from "$app/paths";

  export let width = "18";
  export let height = "18";
  export let stroke = "currentColor";
</script>

<img
  src={asset("companystylesheet/icons/login.svg")}
  {width}
  {height}
  alt="Square arrow icon"
  style="stroke: {stroke}"
/>
