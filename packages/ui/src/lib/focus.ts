// packages/ui/src/lib/focus.ts

/** Move focus without the autofocus attribute, which the Svelte compiler rejects. */
export function focus(node: HTMLElement): { destroy: () => void } {
  const timer = setTimeout(() => node.focus(), 0);
  return {
    destroy() {
      clearTimeout(timer);
    },
  };
}
