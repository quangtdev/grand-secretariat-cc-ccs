// The standup-call world is a board pack (no scene): it must pass the pack check, bring every
// board word its driver reads, and name its driver. Its words must keep the status icons valid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { assertWorldPack } from '../src/worlds/world-pack-contract.js';
import { WORLDS } from '../src/worlds/world-registry.js';
import { ICONS } from '../src/status-vocabulary.js';
import standupCall from '../src/worlds/standup-call/standup-call-world-pack.js';

const BOARD_KEYS = ['you', 'roleLead', 'roleGuest', 'roleYou', 'yourTurn', 'nobodyWaiting', 'updatesWaiting', 'updateWaiting', 'waitingOnYou', 'inCall', 'sharing', 'stopSharing', 'emptyCall', 'moreGuests'];

test('standup-call is a complete board world pack with a driver loader', () => {
  assert.equal(standupCall.kind, 'board');
  assert.equal(standupCall.id, 'standup-call');
  assert.doesNotThrow(() => assertWorldPack(standupCall));
  assert.equal(typeof standupCall.loadBoard, 'function');
  for (const key of BOARD_KEYS) assert.ok(standupCall.board[key], key);
});

test('a standup-call pack missing a board word or its driver loader is refused', () => {
  assert.throws(() => assertWorldPack({ ...standupCall, board: { ...standupCall.board, yourTurn: '' } }), /board\.yourTurn/);
  assert.throws(() => assertWorldPack({ ...standupCall, loadBoard: undefined }), /loadBoard/);
});

test('standup-call uses its own words and the new icons exist', () => {
  assert.equal(standupCall.vocabulary.appName, 'Sync Room');
  assert.equal(standupCall.vocabulary.status.asking, 'Hand raised');
  assert.ok(ICONS.hand && ICONS.guest);
  assert.equal(standupCall.vocabulary.icons.asking, 'hand');
  assert.equal(standupCall.vocabulary.helperIcon, 'guest');
});

test('standup-call is registered first, and index.html lists it before first paint', () => {
  assert.equal(WORLDS[0].id, 'standup-call');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /standup-call-board\.css/);
});
