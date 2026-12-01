// Which layout the standup call takes, from the size of the MAIN AREA (the shell minus a side
// rail), never from the stage: while the screen is shared the stage IS the filmstrip, so reading it
// would feed the answer back into itself. Pure functions, no DOM at import (node-testable).
//   grid          the call as a grid (nothing shared, popup dock, too small, or the rail is a top strip)
//   film-strip    shared screen above a full-size filmstrip (today's look)
//   film-compact  the same with a shorter strip (tiles at 7rem)
//   film-side     the strip becomes a column beside the screen (wide landscape)
// Thresholds come from the one registry, src/ui/layout-breakpoints.js.
import { BREAKPOINTS } from '../ui/layout-breakpoints.js';

const { filmMinWidth, filmMinHeight, filmFullStripFrom, filmSideFrom } = BREAKPOINTS.standupCall;

/**
 * @param {{sharing: boolean, popup: boolean, railStacked: boolean, width: number, height: number}} input
 * @returns {'grid'|'film-strip'|'film-compact'|'film-side'}
 */
export function callViewFor({ sharing, popup, railStacked, width, height }) {
  if (!sharing || popup || railStacked) return 'grid'; // popup mode never re-grids; a top-strip rail leaves the dock an overlay
  if (width < filmMinWidth || height < filmMinHeight) return 'grid'; // no room for a screen and a strip: the dock overlays
  if (width >= filmSideFrom && width > height) return 'film-side';
  if (width < filmFullStripFrom) return 'film-compact';
  return 'film-strip';
}

/**
 * The main area is the shell's content box minus the rail when the rail is a side column.
 * A rail as wide as the shell (the top strip below 820px) is "stacked": it takes height, not width.
 * @param {HTMLElement} shell
 * @param {HTMLElement} rail
 * @returns {{width: number, height: number, railStacked: boolean}}
 */
export function measureMainArea(shell, rail) {
  const style = getComputedStyle(shell);
  const px = (value) => Number.parseFloat(value) || 0;
  const width = shell.clientWidth - px(style.paddingLeft) - px(style.paddingRight);
  const height = shell.clientHeight - px(style.paddingTop) - px(style.paddingBottom);
  const railWidth = rail.hidden ? 0 : rail.getBoundingClientRect().width; // a hidden rail takes nothing
  const railStacked = railWidth > 0 && railWidth >= width - 1;
  return { width: railStacked ? width : width - railWidth, height, railStacked };
}
