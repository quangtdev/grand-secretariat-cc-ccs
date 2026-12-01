// The filmstrip's arithmetic, read from the stylesheet itself: the stage strip must hold the
// header, a 4:3 seat, the padding that keeps the rings drawn outside a tile, and a scrollbar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../src/styles/standup-call-shared-screen.css', import.meta.url), 'utf8');
const board = fs.readFileSync(new URL('../src/styles/standup-call-board.css', import.meta.url), 'utf8');
/** A custom property in rem; `block` picks the rule that sets it (the default :root block, or a view's). */
const rem = (name, block = ':root[data-world="standup-call"]') => {
  const body = new RegExp(`${block.replace(/[[\]().^$*+?|{}]/g, '\\$&')} \\{([^}]*)\\}`).exec(css);
  assert.ok(body, `block ${block}`);
  const match = new RegExp(`--${name}:\\s*([\\d.]+)rem`).exec(body[1]);
  assert.ok(match, `--${name} in rem in ${block}`);
  return Number(match[1]);
};
const COMPACT = '[data-world="standup-call"] .shell[data-call-view="film-compact"]';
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

test('the compact strip holds header, its smaller 4:3 seat, padding and a scrollbar', () => {
  const seat = rem('filmstrip-seat', COMPACT);
  const needed = rem('filmstrip-header') + (seat * 3) / 4 + 2 * rem('filmstrip-pad') + rem('filmstrip-scrollbar');
  assert.ok(rem('filmstrip-height', COMPACT) >= needed, `compact strip ${rem('filmstrip-height', COMPACT)}rem < needed ${needed}rem`);
  assert.ok(seat < rem('filmstrip-seat'), 'compact seat is smaller than the full one');
});

test('the side column holds the seat, the padding each side and a vertical scrollbar', () => {
  const needed = rem('filmstrip-seat') + 2 * rem('filmstrip-column-pad') + rem('filmstrip-scrollbar');
  assert.ok(rem('filmstrip-column') >= needed, `column ${rem('filmstrip-column')}rem < needed ${needed}rem`);
  // the tiles' side padding also holds the 10px focus ring reach
  assert.ok(rem('filmstrip-column-pad') >= 10 * PX, 'side padding clips the focus ring');
});

test('the film views are keyed to data-call-view, not to a width query', () => {
  assert.doesNotMatch(css, /min-width:\s*1101px/);
  assert.doesNotMatch(css, /is-sharing-screen/);
  assert.match(css, /\[data-call-view="film-side"\]/);
});
