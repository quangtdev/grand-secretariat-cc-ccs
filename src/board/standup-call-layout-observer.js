// Keeps `data-call-view` on #shell in step with the window: the one input of the standup call's
// shell layer (styles/standup-call-shared-screen.css) and of its grid modes (standup-call-
// responsive-grid.css). It watches the shell and the rail (their sizes) and the shell's class
// (shared screen on or off, popup dock, rail hidden). It writes a data attribute and watches only
// `class`, and neither the shell nor the rail changes size with the view, so it cannot trigger
// itself. All changes of one frame collapse into one measurement, written only when it differs;
// `refresh()` measures synchronously for the callers that cannot wait a frame.
import { callViewFor, measureMainArea } from './standup-call-shared-screen-view.js';

/**
 * @param {{shell: HTMLElement, rail: HTMLElement}} elements
 * @returns {{refresh: () => void, stop: () => void}} `refresh` re-measures NOW (call it right after
 *   flipping `.is-sharing-screen`, before anything reads layout); `stop` stops watching
 */
export function watchCallView({ shell, rail }) {
  let frame = 0;
  const apply = () => {
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    const view = callViewFor({
      sharing: shell.classList.contains('is-sharing-screen'),
      popup: shell.classList.contains('is-dock-popup'),
      ...measureMainArea(shell, rail),
    });
    if (shell.dataset.callView !== view) shell.dataset.callView = view;
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(apply); };

  apply(); // first paint already has its view: no flash of the wrong layout
  const resize = new ResizeObserver(schedule);
  resize.observe(shell);
  resize.observe(rail);
  const classes = new MutationObserver(schedule);
  classes.observe(shell, { attributes: true, attributeFilter: ['class'] });
  // The rail's `hidden` attribute changes its width (observed), not the shell's class: covered by `resize`.
  return {
    // The observers are the backstop; a caller that just changed the shell's class refreshes at once, so the
    // scroll-into-view and the terminal's first fit already see the new layout (not one frame later).
    refresh: apply,
    stop() {
      resize.disconnect();
      classes.disconnect();
      if (frame) cancelAnimationFrame(frame);
    },
  };
}
