// The meeting header's numbers and the You tile's pick: pure functions, no DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  callClock, callStart, guestCount, inJoinOrder, longestWaiting, participantCount, roleOf, updatesWaiting, waitingCount, yourTurn,
} from '../src/board/standup-call-meeting-text.js';

const agent = (id, status, statusSince, extra = {}) => ({ id, status, statusSince, createdAt: statusSince, soldiers: [], ...extra });

test('yourTurn picks the oldest raised hand and counts the rest; deferred hands and reports are ignored', () => {
  const sessions = [
    agent('a', 'asking', 300), agent('b', 'asking', 100), agent('c', 'asking', 50, { deferred: true }),
    agent('d', 'done', 10), agent('e', 'working', 5),
  ];
  const turn = yourTurn(sessions);
  assert.equal(turn.first.id, 'b');
  assert.equal(turn.more, 1);
  assert.equal(yourTurn([agent('c', 'asking', 1, { deferred: true }), agent('d', 'done', 2)]), null);
  assert.equal(yourTurn([]), null);
});

test('the count includes every guest and you', () => {
  const sessions = [agent('a', 'working', 1, { soldiers: [{ id: 's1' }, { id: 's2' }] }), agent('b', 'idle', 2)];
  assert.equal(guestCount(sessions), 2);
  assert.equal(participantCount(sessions), 5);
  assert.equal(participantCount([]), 1);
  assert.equal(roleOf(sessions[0]), 'lead');
  assert.equal(roleOf(sessions[1]), null);
});

test('waiting and update counts follow the shell rule (deferred does not wait, only reports are "updates")', () => {
  const sessions = [agent('a', 'asking', 1), agent('b', 'done', 2), agent('c', 'exited', 3), agent('d', 'done', 4, { deferred: true }), agent('e', 'idle', 5)];
  assert.equal(waitingCount(sessions), 3);
  assert.equal(updatesWaiting(sessions), 2);
});

test('longestWaiting is the Alt+W rule: a question first, else the longest wait, never the open one', () => {
  const sessions = [agent('r', 'done', 10), agent('q', 'asking', 50), agent('w', 'working', 1)];
  assert.equal(longestWaiting(sessions).id, 'q');
  assert.equal(longestWaiting(sessions, 'q').id, 'r');
  assert.equal(longestWaiting([agent('r', 'done', 10), agent('x', 'exited', 5)]).id, 'x');
  assert.equal(longestWaiting([agent('w', 'working', 1), agent('i', 'idle', 2)]), null);
  assert.equal(longestWaiting([agent('d', 'asking', 1, { deferred: true })]), null);
});

test('callClock formats hh:mm:ss, or hh:mm, from the first join', () => {
  assert.equal(callClock(0, 3_909_000), '01:05:09');
  assert.equal(callClock(0, 3_909_000, false), '01:05');
  assert.equal(callClock(5_000, 1_000), '00:00:00'); // never negative
  assert.equal(callClock(0, 100 * 3600_000), '100:00:00');
});

test('the call starts with the oldest session; empty calls have no start', () => {
  assert.equal(callStart([agent('a', 'idle', 900), agent('b', 'idle', 200)]), 200);
  assert.equal(callStart([]), null);
  assert.equal(callStart([{ id: 'x', status: 'idle' }]), null);
});

test('join order is by createdAt and stable for ties', () => {
  const order = inJoinOrder([agent('c', 'idle', 30), agent('a', 'idle', 10), { ...agent('b', 'idle', 10), id: 'b' }]);
  assert.deepEqual(order.map((s) => s.id), ['a', 'b', 'c']);
});
