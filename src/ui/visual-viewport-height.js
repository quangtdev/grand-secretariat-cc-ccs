// Keeps the shell above the on-screen keyboard on iOS Safari, which ignores the viewport meta's
// `interactive-widget=resizes-content` and shrinks only the *visual* viewport. While the keyboard is up
// (visual viewport shorter than the window, not zoomed), `--app-height` on <html> carries its height;
// the shell and the overlay dock read it (court-shell.css, court-dock.css). Otherwise the property is
// removed and the stylesheet falls back to 100dvh. Android Chrome resizes the layout viewport natively.

const SETTLE_MS = 120; // the keyboard animates for ~250ms; refitting the terminal (a pty resize) per frame would flood the server
const ZOOM_TOLERANCE = 0.01; // pinch zoom also shrinks the visual viewport: that must not shrink the shell
const KEYBOARD_MIN_PX = 1; // anything smaller is rounding

/**
 * The height the shell should have, or null to use the stylesheet default (100dvh).
 * @param {{height: number, innerHeight: number, scale: number}} viewport
 * @returns {number | null}
 */
export function appHeightFor({ height, innerHeight, scale }) {
  const finite = [height, innerHeight, scale].every(Number.isFinite);
  if (!finite || height <= 0) return null;
  if (Math.abs(scale - 1) > ZOOM_TOLERANCE) return null;
  return height < innerHeight - KEYBOARD_MIN_PX ? Math.round(height) : null;
}

/** Starts tracking; returns a stop function. A no-op where `visualViewport` does not exist. */
export function trackVisualViewportHeight(win = window, root = document.documentElement) {
  const viewport = win.visualViewport;
  if (!viewport) return () => {};
  let timer = null;
  const apply = () => {
    timer = null;
    const height = appHeightFor({ height: viewport.height, innerHeight: win.innerHeight, scale: viewport.scale });
    if (height === null) root.style.removeProperty('--app-height');
    else root.style.setProperty('--app-height', `${height}px`);
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(apply, SETTLE_MS);
  };
  viewport.addEventListener('resize', schedule);
  viewport.addEventListener('scroll', schedule);
  win.addEventListener('resize', schedule); // rotation: recompute against the new window height
  return () => {
    clearTimeout(timer);
    viewport.removeEventListener('resize', schedule);
    viewport.removeEventListener('scroll', schedule);
    win.removeEventListener('resize', schedule);
    root.style.removeProperty('--app-height');
  };
}
