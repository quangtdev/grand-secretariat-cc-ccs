// Order rail responsive pieces that need no browser: the visible-flight rule, station choice and
// grouping, the CSS split under the 200-line limit, and that no rail rule leaks into the shell.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { groups, stationOf } from '../src/board/order-rail-station-heads.js';

// The motion module reads matchMedia at import time; give it the one browser global it needs.
globalThis.window ??= { matchMedia: () => ({ matches: false, addEventListener() {} }) };
const { flightVisible } = await import('../src/board/order-rail-docket-motion.js');

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rect = (left, top, width = 300, height = 100) => ({ left, top, right: left + width, bottom: top + height, width, height });
const VIEW = rect(0, 0, 390, 844);

test('a flight is shown only when both ends are inside the board', () => {
  assert.equal(flightVisible(rect(10, 100), rect(10, 500), VIEW), true);
  assert.equal(flightVisible(rect(10, 100), rect(10, 1200), VIEW), false, 'target below the fold');
  assert.equal(flightVisible(rect(10, -400), rect(10, 300), VIEW), false, 'start above the top');
  assert.equal(flightVisible(rect(10, 100), rect(10, -90), VIEW), true, 'partly in view at the top still counts');
  assert.equal(flightVisible(rect(10, 100), rect(10, 844), VIEW), false, 'starting exactly below the bottom edge');
});

test('stations: asking/done/exited at the pass, idle/deferred ready, the rest on the line', () => {
  for (const status of ['asking', 'done', 'exited']) assert.equal(stationOf({ status }), 'pass', status);
  assert.equal(stationOf({ status: 'idle' }), 'ready');
  assert.equal(stationOf({ status: 'working', deferred: true }), 'ready');
  assert.equal(stationOf({ status: 'working' }), 'line');
  assert.equal(stationOf({ status: 'starting' }), 'line');
});

test('groups keeps the order of the list inside each station', () => {
  const list = [{ id: 'a', status: 'working' }, { id: 'b', status: 'asking' }, { id: 'c', status: 'working' }, { id: 'd', status: 'idle' }];
  const order = groups(list);
  assert.deepEqual(order.line.map((s) => s.id), ['a', 'c']);
  assert.deepEqual(order.pass.map((s) => s.id), ['b']);
  assert.deepEqual(order.ready.map((s) => s.id), ['d']);
});

test('order rail files stay under 200 lines', () => {
  const files = ['src/board/order-rail-board.js', 'src/board/order-rail-station-heads.js', 'src/board/order-rail-docket-motion.js', 'src/board/order-rail-docket-card.js', 'src/styles/order-rail-board.css', 'src/styles/order-rail-docket-card.css'];
  for (const file of files) assert.ok(fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n').length <= 200, file);
});

test('order rail stylesheets never name a shell selector outside the world or the collapsed rail', () => {
  for (const file of ['order-rail-board.css', 'order-rail-docket-card.css']) {
    const css = fs.readFileSync(path.join(ROOT, 'src/styles', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, selector] of css.matchAll(/(?:^|[}{])\s*([^{}@]+)\{/g)) {
      for (const part of selector.split(',').map((s) => s.trim())) {
        if (!/(^|[\s>+~])\.(shell|dock|rail)\b/.test(part) && !/\.(shell|dock|rail)-/.test(part.replace(/\.is-rail-collapsed/g, ''))) continue;
        assert.ok(/\[data-world="order-rail"\]|\.is-rail-collapsed \.board/.test(part), `${file}: ${part}`);
      }
    }
  }
});
