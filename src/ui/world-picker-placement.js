// Where the world picker's popover goes, as a pure function of rectangles (no DOM, so it is unit
// tested). The popover opens ABOVE its button when it fits there (the button lives in the rail
// foot, close to the bottom edge). When it fits on neither side it takes the side with more room,
// and its height is capped to that room: the popover scrolls inside (CSS `overflow-y: auto`).
const MARGIN_PX = 8; // kept clear of the window edge
const GAP_PX = 6; // between the button and the popover

/**
 * @param {{top: number, bottom: number, left: number}} anchor  the button's client rect
 * @param {{width: number, height: number}} popover  its natural size
 * @param {{width: number, height: number}} viewport  the window's inner size
 * @returns {{left: number, side: 'above'|'below', edge: number, maxHeight: number}}
 *   `edge` is CSS `bottom` when above (the distance from the window's bottom) and CSS `top` when below.
 */
export function placeWorldPopover(anchor, popover, viewport) {
  const left = Math.max(MARGIN_PX, Math.min(anchor.left, viewport.width - popover.width - MARGIN_PX));
  const above = Math.max(0, anchor.top - GAP_PX - MARGIN_PX);
  const below = Math.max(0, viewport.height - anchor.bottom - GAP_PX - MARGIN_PX);
  if (popover.height <= above || above >= below) {
    return { left, side: 'above', edge: viewport.height - anchor.top + GAP_PX, maxHeight: above };
  }
  return { left, side: 'below', edge: anchor.bottom + GAP_PX, maxHeight: below };
}
