<script>
  import { asset } from "$app/paths";

  export let size = 24;
</script>

<img
  class="me-5"
  style:width="{size}px"
  style:height="{size}px"
  width={size}
  height={size}
  src={asset("icon.svg")}
  alt="Hochfrequenz-Icon"
/>
