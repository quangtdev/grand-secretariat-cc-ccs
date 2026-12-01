// Where keyboard focus goes when the tile that held it is gone (its agent was dismissed, or it was
// the presenter of the shared screen and the call returns to the grid): the nearest enabled button
// in a seat that is not leaving, never <body>. The Invite tile is hidden in the filmstrip, so only
// visible buttons count; the header's "your turn" pill is the last resort.

/**
 * @param {{grid: HTMLElement, turnPill: () => HTMLElement | null}} options
 */
export function createFocusHeir({ grid, turnPill }) {
  const heirs = new WeakMap(); // a seat that left -> the button chosen for it when it left
  const visible = (element) => element.offsetParent !== null;
  const candidates = () => [...grid.querySelectorAll(':scope > .call-seat:not(.is-leaving) button:not(:disabled)')].filter(visible);

  /** Nearest by position in the grid; the next seat wins a tie (as the old "next, else previous" did). */
  function nearest(seat) {
    const list = candidates().filter((button) => button.closest('.call-seat') !== seat); // never the seat that is going
    const position = [...grid.children].indexOf(seat);
    if (position < 0) return list[0] ?? null;
    let best = null;
    let bestDistance = Infinity;
    for (const button of list) {
      const offset = [...grid.children].indexOf(button.closest('.call-seat')) - position;
      const distance = Math.abs(offset) * 2 + (offset < 0 ? 1 : 0);
      if (distance < bestDistance) { best = button; bestDistance = distance; }
    }
    return best;
  }

  return {
    /** Call while `seat` is still in the grid, just before it leaves. */
    remember(seat) { heirs.set(seat, nearest(seat)); },
    /** The button to focus for `seat` (possibly already removed), or the header's turn pill, or null. */
    find(seat) {
      const remembered = heirs.get(seat);
      const heir = remembered?.isConnected && !remembered.disabled && visible(remembered) && !remembered.closest('.is-leaving') ? remembered : nearest(seat);
      return heir ?? turnPill();
    },
  };
}
