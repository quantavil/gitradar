<script module lang="ts">
  // Circles are drawn as two arcs so every icon is plain path data.
  function circle(cx: number, cy: number, r: number): string {
    return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
  }

  const ICONS: Record<string, string[]> = {
    save: ['M6 3.5h12v17l-6-4.5-6 4.5z'],
    sun: [
      circle(12, 12, 4),
      'M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
    ],
    moon: ['M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z'],
    settings: ['M4 7h9M17 7h3M4 17h3M11 17h9', circle(15, 7, 2), circle(9, 17, 2)],
    chevron: ['M6 9l6 6 6-6'],
    check: ['M5 12.5l4.5 4.5L19 7'],
    close: ['M6 6l12 12M18 6L6 18'],
    spark: ['M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z'],
    star: ['M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9-4.3-4.1 5.9-.8z'],
  }
</script>

<script lang="ts">
  let { name, size = 16, filled = false }: { name: string; size?: number; filled?: boolean } = $props()

  const paths = $derived(ICONS[name] ?? [])
</script>

<svg class="i" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" stroke-width="1.6">
  {#each paths as d (d)}
    <path {d} fill={filled ? 'currentColor' : 'none'} />
  {/each}
</svg>

<style>
  .i {
    flex: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
