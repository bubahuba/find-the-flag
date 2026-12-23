<script lang="ts">
  import { flagSvgHost } from "$lib/flagSvg";

  interface Props {
    image: string;
    inspect?: boolean;
  }

  let { image, inspect = false }: Props = $props();
</script>

<span class="tile__flag-pan">
  <span
    class="tile__flag"
    data-src="/{image}"
    aria-hidden="true"
    use:flagSvgHost
  ></span>
</span>