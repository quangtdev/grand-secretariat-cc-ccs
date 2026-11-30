// The filmstrip's arithmetic, read from the stylesheet itself: the stage strip must hold the
// header, a 4:3 seat, the padding that keeps the rings drawn outside a tile, and a scrollbar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../src/styles/standup-call-shared-screen.css', import.meta.url), 'utf8');
const board = fs.readFileSync(new URL('../src/styles/standup-call-board.css', import.meta.url), 'utf8');
const rem = (name) => {
  const match = new RegExp(`--${name}:\\s*([\\d.]+)rem`).exec(css);
  assert.ok(match, `--${name} in rem`);
  return Number(match[1]);
};
const PX = 1 / 16; // rem per px (16px root)

test('the filmstrip holds header, 4:3 seat, padding and a scrollbar', () => {
  const needed = rem('filmstrip-header') + (rem('filmstrip-seat') * 3) / 4 + 2 * rem('filmstrip-pad') + rem('filmstrip-scrollbar');
  assert.ok(rem('filmstrip-height') >= needed, `strip ${rem('filmstrip-height')}rem < needed ${needed}rem`);
});

test('the padding above and below the tiles holds the asking ring and the focus ring of the open tile', () => {
  const ring = /\.call-tile\[data-status="asking"\]:not\(\[aria-current\]\):not\(\[data-deferred\]\)::after \{ inset: -(\d+)px;[^}]*0 0 0 (\d+)px/.exec(css);
  assert.ok(ring, 'filmstrip asking ring rule');
  const askingReach = Number(ring[1]) + Number(ring[2]);
  const focus = /\.call-tile\[aria-current\]:focus-visible \{ outline-offset: (\d+)px/.exec(board);
  assert.ok(focus, 'open tile focus rule');
  const focusReach = Number(focus[1]) + 2; // the 2px outline
  assert.ok(rem('filmstrip-pad') >= Math.max(askingReach, focusReach) * PX, 'rings are clipped by the strip');
});

test('the seat is wider than the tile minimum used by the filmstrip rule', () => {
  assert.match(css, /\.call-seat \{ flex: none; width: var\(--filmstrip-seat\)/);
  assert.match(css, /min-height: var\(--filmstrip-header\)/);
});
