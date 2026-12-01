// Shared screen: while an agent's terminal is open in the docked panel, that terminal fills the
// main stage and the call shrinks to a filmstrip under it or a column beside it. The terminal is
// the existing dock (nothing is moved, no second terminal): the re-grid is pure CSS. This module
// only toggles `.is-sharing-screen` on #shell; whether the strip, the compact strip, the side
// column or nothing at all applies is decided from the main area's size by the layout observer
// (standup-call-layout-observer.js -> `data-call-view`, styles/standup-call-shared-screen.css).
// It also keeps the presenter's marks and the header's "Sharing screen" line in step with the dock,
// and gives focus back (to the presenter's tile, or its heir when the presenter was dismissed meanwhile).
import { still } from '../ui/reduced-motion.js';

/**
 * @param {{shell: HTMLElement, header: {setSharing: (ticket: string|null) => void, element: HTMLElement}, boardWords: Record<string, string>, tileOf: (id: string) => HTMLElement|undefined, heirOf: (seat: Element|null) => HTMLElement|null}} options
 */
export function createSharedScreen({ shell, header, boardWords, tileOf, heirOf }) {
  let presenterId = null;
  let presenterSeat = null; // kept: the tile is gone from the board if the presenter was dismissed

  const nameOf = (tile) => tile.querySelector('.call-name').textContent;
  const mark = (id, on) => {
    const tile = tileOf(id);
    if (!tile) return;
    tile.classList.toggle('is-presenting', on);
    const chip = tile.querySelector('.call-presenting');
    chip.hidden = !on;
    chip.title = boardWords.sharing;
  };
  /** The call and the terminal swap places: a short crossfade, none under reduced motion. */
  const fade = () => { if (!still()) header.element.parentElement.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' }); };

  return {
    /** A terminal opened (or switched) for agent `id`. */
    share(id) {
      const tile = tileOf(id);
      if (!tile) return;
      const wasSharing = presenterId !== null;
      if (wasSharing && presenterId !== id) mark(presenterId, false);
      presenterId = id;
      presenterSeat = tile.closest('.call-seat');
      mark(id, true);
      shell.classList.add('is-sharing-screen');
      header.setSharing(nameOf(tile));
      if (!wasSharing) fade();
    },
    /** The dock shows something else, or closed: the call returns to the grid. */
    stop() {
      if (presenterId === null) return;
      const id = presenterId;
      presenterId = null;
      mark(id, false);
      // Focus sat in the terminal or on "Stop sharing", both about to go away: hand it to the presenter's tile.
      const active = document.activeElement;
      const lost = !active || active === document.body || active.closest('#dock, .call-share');
      shell.classList.remove('is-sharing-screen');
      header.setSharing(null);
      fade();
      if (lost) {
        const tile = tileOf(id);
        (tile && !tile.disabled ? tile : heirOf(presenterSeat))?.focus({ preventScroll: true });
      }
    },
    /** The presenter may have been renamed. */
    refresh() {
      const tile = presenterId && tileOf(presenterId);
      if (tile) header.setSharing(nameOf(tile));
    },
  };
}
