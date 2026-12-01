import test from 'node:test';
import assert from 'node:assert/strict';
import { appHeightFor, trackVisualViewportHeight } from '../src/ui/visual-viewport-height.js';

test('keyboard up at normal zoom: the visual height wins, rounded', () => {
  assert.equal(appHeightFor({ height: 505.6, innerHeight: 844, scale: 1 }), 506);
});

test('no keyboard: null, so the stylesheet default applies', () => {
  assert.equal(appHeightFor({ height: 844, innerHeight: 844, scale: 1 }), null);
  assert.equal(appHeightFor({ height: 843.4, innerHeight: 844, scale: 1 }), null); // sub-pixel rounding
});

test('pinch zoom shrinks the visual viewport but never the shell', () => {
  assert.equal(appHeightFor({ height: 422, innerHeight: 844, scale: 2 }), null);
  assert.equal(appHeightFor({ height: 800, innerHeight: 844, scale: 1.5 }), null);
});

test('garbage input falls back to the default', () => {
  assert.equal(appHeightFor({ height: NaN, innerHeight: 844, scale: 1 }), null);
  assert.equal(appHeightFor({ height: 0, innerHeight: 844, scale: 1 }), null);
  assert.equal(appHeightFor({ height: 500, innerHeight: undefined, scale: 1 }), null);
});

test('tracking sets the property after the keyboard settles, removes it when it closes, and stops cleanly', async () => {
  const listeners = {};
  const viewport = { height: 844, scale: 1, addEventListener: (t, f) => { listeners[t] = f; }, removeEventListener: (t) => { delete listeners[t]; } };
  const win = { visualViewport: viewport, innerHeight: 844, addEventListener: () => {}, removeEventListener: () => {} };
  const props = new Map();
  const root = { style: { setProperty: (k, v) => props.set(k, v), removeProperty: (k) => props.delete(k) } };
  const settle = () => new Promise((resolve) => setTimeout(resolve, 200));

  const stop = trackVisualViewportHeight(win, root);
  viewport.height = 500; listeners.resize();
  assert.equal(props.has('--app-height'), false, 'debounced: nothing yet');
  await settle();
  assert.equal(props.get('--app-height'), '500px');
  viewport.height = 844; listeners.resize();
  await settle();
  assert.equal(props.has('--app-height'), false);
  viewport.height = 500; listeners.resize();
  await settle();
  stop();
  assert.equal(props.has('--app-height'), false, 'stopping removes the property');
  assert.deepEqual(Object.keys(listeners), []);
});

test('no visualViewport: tracking is a harmless no-op', () => {
  assert.equal(typeof trackVisualViewportHeight({}, {}), 'function');
});
