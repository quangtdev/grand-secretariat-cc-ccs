// Whether the roster rail starts hidden: the stored choice is tri-state ('1' hidden, '0' shown,
// absent = never chose). Without a choice, windows at or below the registry width start hidden.
// Any other stored value is a legacy or foreign one: builds that only knew '1' treated it as shown.
import { BREAKPOINTS } from './layout-breakpoints.js';

/** @param {string|null} stored  the stored value  @param {number} windowWidth  window.innerWidth */
export function railCollapsedAtLoad(stored, windowWidth) {
  if (stored === null) return windowWidth <= BREAKPOINTS.shell.railCollapsedDefaultAtOrBelow;
  return stored === '1';
}
