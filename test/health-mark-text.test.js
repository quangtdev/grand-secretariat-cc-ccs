import test from 'node:test';
import assert from 'node:assert/strict';
import { healthMarks, compactMarks, marksSpoken, marksTitle } from '../src/ui/health-mark-text.js';
import { ICONS } from '../src/status-vocabulary.js';

const words = { agent: { one: 'scribe', many: 'scribes' }, markLongStep: 'long step', markQuiet: 'silent', markRepeat: 'same step again', markFailures: 'failed' };
const NOW = 1_000_000_000_000;
const health = { marks: [
  { kind: 'longStep', since: NOW - 3 * 60000, step: '$ npm test' },
  { kind: 'quiet', since: NOW - 4 * 60000 },
  { kind: 'repeat', count: 5, step: 'Reading app.js' },
  { kind: 'failures', count: 4 },
] };

test('healthMarks words every kind in feed order with own icons', () => {
  const marks = healthMarks({ health }, words, NOW);
  assert.deepEqual(marks.map((m) => m.kind), ['longStep', 'quiet', 'repeat', 'failures']);
  assert.deepEqual(marks.map((m) => m.value), ['3m', '4m', '5', '4']);
  assert.deepEqual(marks.map((m) => m.short), ['long step', 'silent', 'same step again', 'failed']);
  for (const m of marks) assert.ok(ICONS[m.icon], `icon ${m.icon} exists`);
  assert.match(marks[0].detail, /One step has run for 3m: \$ npm test\. A slow job/);
  assert.match(marks[1].detail, /No sign of work for 4m\. This scribe may be thinking/);
  assert.match(marks[2].detail, /same call 5 times lately: Reading app\.js\. It may be going round/);
  assert.equal(marks[3].detail, '4 tool calls failed in this conversation.');
});

test('a mark with a missing or odd number, or an inherited kind name, renders nothing', () => {
  const bad = [{ kind: 'quiet' }, { kind: 'longStep', since: 'x' }, { kind: 'repeat', count: NaN }, { kind: 'failures', count: Infinity },
    { kind: 'toString', count: 3 }, { kind: '__proto__', count: 3 }, { kind: 'constructor', since: 1 }];
  assert.deepEqual(healthMarks({ health: { marks: bad } }, words, NOW), []);
  assert.equal(healthMarks({ health: { marks: [...bad, { kind: 'failures', count: 3 }] } }, words, NOW).length, 1);
});

test('missing, null, malformed or unknown health gives no marks', () => {
  for (const session of [{}, { health: null }, { health: { marks: 'x' } }, { health: { marks: [null, { kind: 'bogus' }] } }, null]) {
    assert.deepEqual(healthMarks(session, words, NOW), []);
  }
});

test('compactMarks only while working', () => {
  assert.equal(compactMarks({ status: 'working', health }, words, NOW).length, 4);
  for (const status of ['asking', 'done', 'idle', 'starting', 'exited']) assert.deepEqual(compactMarks({ status, health }, words, NOW), []);
});

test('spoken text and title', () => {
  const marks = healthMarks({ health }, words, NOW);
  assert.equal(marksSpoken(marks.slice(2)), 'same step again 5, failed 4');
  assert.equal(marksTitle(marks).split('\n').length, 4);
});
