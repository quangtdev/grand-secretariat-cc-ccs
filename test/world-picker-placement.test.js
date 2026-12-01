// placeWorldPopover: above the button when it fits, else the side with more room, capped to that room.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeWorldPopover } from '../src/ui/world-picker-placement.js';

const POPOVER = { width: 272, height: 640 }; // the seven worlds with their notes
const railFootButton = (viewportHeight) => ({ top: viewportHeight - 88, bottom: viewportHeight - 44, left: 12 });

test('plenty of room above: opens above, left edges aligned, full height allowed', () => {
  const spot = placeWorldPopover(railFootButton(900), POPOVER, { width: 1440, height: 900 });
  assert.equal(spot.side, 'above');
  assert.equal(spot.left, 12);
  assert.equal(spot.edge, 900 - (900 - 88) + 6);
  assert.ok(spot.maxHeight >= POPOVER.height);
});

test('short window with the button near the bottom: stays above, capped to the room above (never below, off-screen)', () => {
  for (const height of [650, 600, 500]) { // too short for 640px above; below the button there is only ~44px
    const spot = placeWorldPopover(railFootButton(height), POPOVER, { width: 1366, height });
    assert.equal(spot.side, 'above', `${height}px`);
    assert.equal(spot.maxHeight, height - 88 - 6 - 8, `${height}px`);
    assert.ok(spot.maxHeight < POPOVER.height);
  }
});

test('button in a top strip with room below only: opens below, capped to the room below', () => {
  const spot = placeWorldPopover({ top: 4, bottom: 48, left: 300 }, POPOVER, { width: 800, height: 400 });
  assert.equal(spot.side, 'below');
  assert.equal(spot.edge, 48 + 6);
  assert.equal(spot.maxHeight, 400 - 48 - 6 - 8);
});

test('fits above wins even when below has more room; equal rooms go above', () => {
  assert.equal(placeWorldPopover({ top: 500, bottom: 540, left: 0 }, { width: 272, height: 400 }, { width: 1000, height: 1200 }).side, 'above');
  assert.equal(placeWorldPopover({ top: 300, bottom: 340, left: 0 }, { width: 100, height: 900 }, { width: 1000, height: 640 }).side, 'above');
});

test('the left edge stays inside the window', () => {
  assert.equal(placeWorldPopover({ top: 500, bottom: 540, left: 0 }, POPOVER, { width: 1000, height: 900 }).left, 8);
  assert.equal(placeWorldPopover({ top: 500, bottom: 540, left: 900 }, POPOVER, { width: 1000, height: 900 }).left, 1000 - 272 - 8);
});

test('a button against the very top or bottom never gives a negative cap', () => {
  assert.equal(placeWorldPopover({ top: 2, bottom: 40, left: 0 }, POPOVER, { width: 400, height: 42 }).maxHeight, 0);
});
