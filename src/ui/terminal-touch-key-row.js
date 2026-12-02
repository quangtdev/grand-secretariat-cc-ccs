// A row of keys under the dock's terminal for phones and tablets. An on-screen keyboard has no
// Tab, Esc or arrow keys, so a completion could not be accepted, a suggestion list not walked and
// a menu not left. The row shows under a coarse pointer only (court-shell-touch-and-safe-area.css).

/** The keys, in the order shown. `sequence` is what a real keyboard would send to the program. */
export const TOUCH_KEYS = [
  { id: 'escape', label: 'Esc', name: 'Escape', sequence: '\x1b' },
  { id: 'tab', label: 'Tab', name: 'Tab', sequence: '\t' },
  { id: 'shift-tab', label: '⇧Tab', name: 'Shift+Tab', sequence: '\x1b[Z' },
  { id: 'left', label: '←', name: 'Left arrow', arrow: 'D' },
  { id: 'up', label: '↑', name: 'Up arrow', arrow: 'A' },
  { id: 'down', label: '↓', name: 'Down arrow', arrow: 'B' },
  { id: 'right', label: '→', name: 'Right arrow', arrow: 'C' },
  { id: 'ctrl-c', label: '^C', name: 'Control+C', sequence: '\x03' },
];

/**
 * The bytes one key sends. Arrows follow the terminal's cursor key mode, as a real keyboard's do:
 * a full-screen program that asked for application mode expects ESC O, everything else ESC [.
 * @param {string} id  a key id from TOUCH_KEYS
 * @param {{applicationCursor?: boolean}} [modes]
 * @returns {string|null} null for an unknown key
 */
export function touchKeySequence(id, { applicationCursor = false } = {}) {
  const key = TOUCH_KEYS.find((candidate) => candidate.id === id);
  if (!key) return null;
  return key.arrow ? `\x1b${applicationCursor ? 'O' : '['}${key.arrow}` : key.sequence;
}

/** The row's markup. The buttons stay out of the tab order: a real keyboard has these keys already. */
export function terminalTouchKeyRowHtml() {
  const buttons = TOUCH_KEYS.map((key) => (
    `<button type="button" class="terminal-key" tabindex="-1" data-key="${key.id}" aria-label="${key.name}">${key.label}</button>`
  )).join('');
  return `<div class="terminal-keys" id="terminal-keys" role="group" aria-label="Terminal keys">${buttons}</div>`;
}

/**
 * Makes the row type into the terminal.
 * @param {HTMLElement} row   the element from terminalTouchKeyRowHtml()
 * @param {import('@xterm/xterm').Terminal} term
 */
export function wireTerminalTouchKeyRow(row, term) {
  // A press must not take focus from the terminal: on a phone that would close the keyboard.
  // Focus moves on mousedown (the one a tap is followed by, too), so that is the one to cancel.
  row.addEventListener('mousedown', (event) => event.preventDefault());
  // A browser that moves focus all the same gets it put back, but only if the terminal had it:
  // a key pressed while the keyboard is down must not raise it.
  let hadFocus = false;
  row.addEventListener('pointerdown', () => { hadFocus = Boolean(term.textarea) && document.activeElement === term.textarea; });
  row.addEventListener('click', (event) => {
    const id = event.target.closest?.('[data-key]')?.dataset.key;
    const sequence = id && touchKeySequence(id, { applicationCursor: term.modes.applicationCursorKeysMode });
    if (!sequence) return;
    // As typed input: it takes the same road as a real key (term.onData), order tracking included.
    term.input(sequence, true);
    if (hadFocus && document.activeElement !== term.textarea) term.focus(); // still inside the tap, so the keyboard returns
  });
}
