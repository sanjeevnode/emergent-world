<script lang="ts">
  import { sim } from '../sim.svelte.ts';

  // The tags are moved many times a second, so their places are written straight into the page, not through Svelte.
  const elements = new Map<string, HTMLElement>();

  // Remembers the element of the tag `key` while it is on the page.
  function hold(key: string) {
    return (node: HTMLElement) => {
      elements.set(key, node);
      return () => { elements.delete(key); };
    };
  }

  // Puts the tag `key` with its bottom middle at x, y (pixels from the top left of the island). shown: false hides it.
  export function place(key: string, x: number, y: number, shown: boolean): void {
    const el = elements.get(key);
    if (!el) return;
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
    el.style.visibility = shown ? 'visible' : 'hidden';
  }
</script>

<div id="tags" aria-hidden="true">
  {#each sim.tags as tag (tag.key)}
    <p class={['tag', 'panel', { creature: tag.slot >= 0 }]} {@attach hold(tag.key)} style:visibility="hidden">
      <b>{tag.title}</b>
      <span class="num">{tag.detail}</span>
    </p>
  {/each}
</div>

<style>
  #tags { position: fixed; inset: 0; z-index: 3; pointer-events: none; overflow: hidden; }
  .tag {
    position: absolute; left: 0; top: 0; display: flex; align-items: baseline; gap: 7px; padding: 4px 10px 5px;
    white-space: nowrap; font-size: 13.5px; line-height: 1.2; will-change: transform;
    box-shadow: var(--shadow), inset 0 -2px 0 var(--leaf);
  }
  .tag.creature { box-shadow: var(--shadow), inset 0 -2px 0 var(--person); }
  .tag b { font-weight: 600; text-transform: capitalize; }
  .tag span { color: var(--ink-2); }
</style>
