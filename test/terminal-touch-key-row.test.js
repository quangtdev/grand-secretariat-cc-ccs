// The key row under the dock's terminal: Tab, Esc and arrows for an on-screen keyboard.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TOUCH_KEYS, terminalTouchKeyRowHtml, touchKeySequence, wireTerminalTouchKeyRow } from '../src/ui/terminal-touch-key-row.js';

/** A terminal that records what was typed into it. */
function fakeTerminal(applicationCursorKeysMode = false) {
  const term = { typed: [], modes: { applicationCursorKeysMode }, input: (data, wasUserInput) => term.typed.push([data, wasUserInput]) };
  return term;
}
/** An event whose target is a key of the row (or anything else with a closest()). */
function press(row, type, id) {
  const event = new Event(type, { cancelable: true });
  const button = { dataset: { key: id } };
  Object.defineProperty(event, 'target', { value: { closest: () => (id ? button : null) } });
  row.dispatchEvent(event);
  return event;
}

test('each key sends what a real keyboard sends', () => {
  assert.equal(touchKeySequence('tab'), '\t');
  assert.equal(touchKeySequence('escape'), '\x1b');
  assert.equal(touchKeySequence('shift-tab'), '\x1b[Z');
  assert.equal(touchKeySequence('ctrl-c'), '\x03');
  assert.deepEqual(['up', 'down', 'right', 'left'].map((id) => touchKeySequence(id)), ['\x1b[A', '\x1b[B', '\x1b[C', '\x1b[D']);
  assert.equal(touchKeySequence('no-such-key'), null);
});

test('arrows follow the application cursor key mode', () => {
  assert.equal(touchKeySequence('up', { applicationCursor: true }), '\x1bOA');
  assert.equal(touchKeySequence('left', { applicationCursor: true }), '\x1bOD');
  assert.equal(touchKeySequence('tab', { applicationCursor: true }), '\t');
});

test('the row has one labelled button per key, out of the tab order', () => {
  const html = terminalTouchKeyRowHtml();
  for (const key of TOUCH_KEYS) assert.ok(html.includes(`data-key="${key.id}" aria-label="${key.name}"`), key.id);
  assert.equal(html.match(/<button /g).length, TOUCH_KEYS.length);
  assert.equal(html.match(/tabindex="-1"/g).length, TOUCH_KEYS.length);
});

test('a tap types the key into the terminal as user input', () => {
  const row = new EventTarget();
  const term = fakeTerminal();
  wireTerminalTouchKeyRow(row, term);
  press(row, 'click', 'tab');
  press(row, 'click', 'up');
  assert.deepEqual(term.typed, [['\t', true], ['\x1b[A', true]]);
});

test('a tap reads the cursor key mode at that moment', () => {
  const row = new EventTarget();
  const term = fakeTerminal();
  wireTerminalTouchKeyRow(row, term);
  term.modes.applicationCursorKeysMode = true;
  press(row, 'click', 'down');
  assert.deepEqual(term.typed, [['\x1bOB', true]]);
});

test('a tap between the keys types nothing', () => {
  const row = new EventTarget();
  const term = fakeTerminal();
  wireTerminalTouchKeyRow(row, term);
  press(row, 'click', null);
  assert.deepEqual(term.typed, []);
});

test('pressing a key does not take focus from the terminal', () => {
  const row = new EventTarget();
  wireTerminalTouchKeyRow(row, fakeTerminal());
  assert.equal(press(row, 'mousedown', 'tab').defaultPrevented, true); // focus moves on mousedown
});

test('focus a browser moved anyway goes back to the terminal, but only if the terminal had it', () => {
  const row = new EventTarget();
  const term = fakeTerminal();
  term.textarea = {};
  term.focused = 0;
  term.focus = () => { term.focused++; };
  const before = globalThis.document;
  globalThis.document = { activeElement: term.textarea };
  try {
    wireTerminalTouchKeyRow(row, term);
    press(row, 'pointerdown', 'tab');
    press(row, 'click', 'tab');
    assert.equal(term.focused, 0); // focus never left
    press(row, 'pointerdown', 'tab');
    document.activeElement = {}; // the browser moved it during the tap
    press(row, 'click', 'tab');
    assert.equal(term.focused, 1);
    press(row, 'pointerdown', 'tab'); // the keyboard was down: it stays down
    press(row, 'click', 'tab');
    assert.equal(term.focused, 1);
  } finally {
    globalThis.document = before;
  }
});
