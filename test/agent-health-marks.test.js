import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FAILURES_MARK_AT, LONG_STEP_MS, OPEN_TOOLS_MAX, QUIET_MS, applyHealthHook, healthMarks, maybeQuiet, newHealthState,
} from '../server/agent-health-marks.js';
import { callKey } from '../server/agent-health-repeat-detector.js';

const pre = (id, tool = 'Bash', input = { command: 'sleep 1' }, extra = {}) => ({ hook_event_name: 'PreToolUse', tool_name: tool, tool_use_id: id, tool_input: input, ...extra });
const kinds = (marks) => marks.map((m) => m.kind);
const ctx = (now, over = {}) => ({ status: 'working', statusSince: 0, now, ...over });

test('long step: absent at 59 s, present at 60 s with its step; its end clears it', () => {
  const s = newHealthState();
  applyHealthHook(s, pre('x'), 1000);
  assert.deepEqual(healthMarks(s, ctx(1000 + LONG_STEP_MS - 1000)), []);
  const marks = healthMarks(s, ctx(1000 + LONG_STEP_MS));
  assert.deepEqual(marks, [{ kind: 'longStep', since: 1000, step: '$ sleep 1' }]);
  applyHealthHook(s, { hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_use_id: 'x' }, 70_000);
  assert.deepEqual(healthMarks(s, ctx(70_000)), []);
});

test('a permission wait is not runtime: the clock starts when work resumed', () => {
  const s = newHealthState();
  applyHealthHook(s, pre('x'), 0);
  assert.deepEqual(healthMarks(s, ctx(LONG_STEP_MS + 1, { statusSince: 50_000 })), []);
  assert.equal(healthMarks(s, ctx(50_000 + LONG_STEP_MS, { statusSince: 50_000 }))[0].since, 50_000);
});

test('Agent, Task and blocking tools never count as a long step; not while done', () => {
  const s = newHealthState();
  for (const tool of ['Agent', 'Task', 'AskUserQuestion', 'ExitPlanMode']) applyHealthHook(s, pre(tool, tool, {}), 0);
  assert.equal(s.open.size, 0);
  applyHealthHook(s, pre('x'), 0);
  assert.deepEqual(healthMarks(s, ctx(LONG_STEP_MS, { status: 'done' })), []);
});

test('a tool cancelled with Esc is cleared by the next order, Stop, a new session or an idle notice', () => {
  for (const end of [
    { hook_event_name: 'UserPromptSubmit' }, { hook_event_name: 'Stop' },
    { hook_event_name: 'SessionStart', source: 'startup' }, { hook_event_name: 'Notification', notification_type: 'idle_prompt' },
  ]) {
    const s = newHealthState();
    applyHealthHook(s, pre('x'), 0);
    applyHealthHook(s, end, 10);
    assert.equal(s.open.size, 0, end.hook_event_name);
  }
});

test('a sub-agent tool is tracked like the master own; SubagentStop drops it', () => {
  const s = newHealthState();
  applyHealthHook(s, pre('y', 'Bash', { command: 'make' }, { agent_id: 'sub1' }), 0);
  assert.equal(kinds(healthMarks(s, ctx(LONG_STEP_MS)))[0], 'longStep');
  applyHealthHook(s, { hook_event_name: 'Stop' }, 1); // the master's Stop leaves the soldier's step alone
  assert.equal(s.open.size, 1);
  applyHealthHook(s, { hook_event_name: 'SubagentStop', agent_id: 'sub1' }, 2);
  assert.equal(s.open.size, 0);
});

test('quiet: working, nothing open, no hook and no transcript write for 3 min', () => {
  const s = newHealthState();
  applyHealthHook(s, { hook_event_name: 'PostToolUse', tool_use_id: 'x' }, 1000);
  assert.deepEqual(healthMarks(s, ctx(1000 + QUIET_MS - 1)), []);
  assert.deepEqual(healthMarks(s, ctx(1000 + QUIET_MS)), [{ kind: 'quiet', since: 1000 }]);
  assert.equal(maybeQuiet(s, ctx(1000 + QUIET_MS)), true);
  assert.equal(maybeQuiet(s, ctx(1000 + QUIET_MS - 1)), false);
  // a recent transcript write is a sign of life
  assert.deepEqual(healthMarks(s, ctx(1000 + QUIET_MS, { writtenAt: 100_000 })), []);
  assert.deepEqual(healthMarks(s, ctx(1000 + QUIET_MS, { status: 'asking' })), []);
});

test('repeat: the same call 4 times is nothing, 5 of the last 12 is a mark; other actors keep their own ring', () => {
  const s = newHealthState();
  for (let i = 0; i < 4; i += 1) applyHealthHook(s, pre(`a${i}`, 'Read', { file_path: '/x/a.js' }), i);
  assert.deepEqual(kinds(healthMarks(s, ctx(10, { status: 'done' }))), []);
  applyHealthHook(s, pre('o', 'Read', { file_path: '/x/other.js' }), 5); // a different call breaks "newest"
  applyHealthHook(s, pre('a4', 'Read', { file_path: '/x/a.js' }), 6);
  assert.deepEqual(healthMarks(s, ctx(10, { status: 'done' })), [{ kind: 'repeat', count: 5, step: 'Reading a.js' }]);
  const t = newHealthState();
  for (let i = 0; i < 4; i += 1) applyHealthHook(t, pre(`m${i}`, 'Read', { file_path: '/x/a.js' }), i);
  applyHealthHook(t, pre('s', 'Read', { file_path: '/x/a.js' }, { agent_id: 'sub' }), 5);
  assert.deepEqual(kinds(healthMarks(t, ctx(10, { status: 'done' }))), []);
});

test('repeat ring: oldest calls leave after 12; a new order clears the main ring', () => {
  const s = newHealthState();
  for (let i = 0; i < 4; i += 1) applyHealthHook(s, pre(`a${i}`, 'Read', { file_path: '/a' }), i);
  for (let i = 0; i < 12; i += 1) applyHealthHook(s, pre(`b${i}`, 'Read', { file_path: `/b${i}` }), 10 + i);
  applyHealthHook(s, pre('z', 'Read', { file_path: '/a' }), 30);
  assert.deepEqual(kinds(healthMarks(s, ctx(40))), []);
  for (let i = 0; i < 5; i += 1) applyHealthHook(s, pre(`c${i}`, 'Read', { file_path: '/c' }), 40 + i);
  assert.deepEqual(kinds(healthMarks(s, ctx(50))), ['repeat']);
  applyHealthHook(s, { hook_event_name: 'UserPromptSubmit' }, 60);
  assert.deepEqual(kinds(healthMarks(s, ctx(70))), []);
});

test('failures: counted from 3, interrupts not, reset on a new conversation, end the step', () => {
  const s = newHealthState();
  applyHealthHook(s, pre('x'), 0);
  const fail = (extra = {}) => applyHealthHook(s, { hook_event_name: 'PostToolUseFailure', tool_name: 'Bash', tool_use_id: 'x', error: 'e', ...extra }, 1);
  fail(); fail(); fail({ is_interrupt: true });
  assert.deepEqual(kinds(healthMarks(s, ctx(2))), []);
  assert.equal(s.open.size, 0);
  fail();
  assert.deepEqual(healthMarks(s, ctx(2)), [{ kind: 'failures', count: FAILURES_MARK_AT }]);
  assert.equal(s.counts.failed, 3);
  applyHealthHook(s, { hook_event_name: 'SessionStart', source: 'resume' }, 3);
  assert.equal(s.failures, 3); // resume keeps the conversation
  applyHealthHook(s, { hook_event_name: 'SessionStart', source: 'clear' }, 4);
  assert.deepEqual(healthMarks(s, ctx(5)), []);
});

test('failures mark counts since the last order of the main agent; the turn counter keeps growing', () => {
  const s = newHealthState();
  const fail = (extra = {}) => applyHealthHook(s, { hook_event_name: 'PostToolUseFailure', tool_name: 'Bash', error: 'e', ...extra }, 1);
  fail(); fail(); fail();
  assert.deepEqual(kinds(healthMarks(s, ctx(2))), ['failures']);
  applyHealthHook(s, { hook_event_name: 'UserPromptSubmit', agent_id: 'sub' }, 3); // a sub-agent's prompt is not an order
  assert.deepEqual(kinds(healthMarks(s, ctx(4))), ['failures']);
  applyHealthHook(s, { hook_event_name: 'UserPromptSubmit' }, 5);
  assert.deepEqual(healthMarks(s, ctx(6)), []);
  assert.equal(s.counts.failed, 3);
});

test('quiet is held back while a spawn call is open or a sub-agent is out', () => {
  const quiet = (s) => kinds(healthMarks(s, ctx(1000 + QUIET_MS)));
  const lead = newHealthState();
  applyHealthHook(lead, pre('ag', 'Agent', { description: 'x' }), 1000);
  assert.equal(lead.open.size, 0); // never a long step
  assert.deepEqual(quiet(lead), []);
  assert.equal(maybeQuiet(lead, ctx(1000 + QUIET_MS)), false);
  applyHealthHook(lead, { hook_event_name: 'PostToolUse', tool_name: 'Agent', tool_use_id: 'ag' }, 1000);
  assert.deepEqual(quiet(lead), ['quiet']);
  const bg = newHealthState();
  applyHealthHook(bg, { hook_event_name: 'SubagentStart', agent_id: 'q' }, 1000);
  assert.deepEqual(quiet(bg), []);
  applyHealthHook(bg, { hook_event_name: 'SubagentStop', agent_id: 'q' }, 1000);
  assert.deepEqual(quiet(bg), ['quiet']);
  const lost = newHealthState(); // an order after an Esc clears what the cancelled call left
  applyHealthHook(lost, pre('ag', 'Task', {}), 0);
  applyHealthHook(lost, { hook_event_name: 'UserPromptSubmit' }, 1000);
  assert.deepEqual(quiet(lost), ['quiet']);
});

test('without tool_use_id two parallel calls and one end leave one open', () => {
  const s = newHealthState();
  const bare = (name) => ({ hook_event_name: name, tool_name: 'Bash', tool_input: { command: 'make' } });
  applyHealthHook(s, bare('PreToolUse'), 0);
  applyHealthHook(s, bare('PreToolUse'), 1);
  applyHealthHook(s, bare('PostToolUse'), 2);
  assert.equal(s.open.size, 1);
  applyHealthHook(s, bare('PostToolUse'), 3);
  assert.equal(s.open.size, 0);
});

test('counts: tools and soldiers only grow', () => {
  const s = newHealthState();
  applyHealthHook(s, pre('a'), 0);
  applyHealthHook(s, { hook_event_name: 'SubagentStart', agent_id: 'q' }, 1);
  applyHealthHook(s, { hook_event_name: 'SessionStart', source: 'clear' }, 2);
  assert.deepEqual(s.counts, { tools: 1, failed: 0, soldiers: 1 });
});

test('bounds: open tools capped; odd payloads never throw and make no mark', () => {
  const s = newHealthState();
  for (let i = 0; i < OPEN_TOOLS_MAX + 10; i += 1) applyHealthHook(s, pre(`t${i}`), i);
  assert.equal(s.open.size, OPEN_TOOLS_MAX);
  const odd = newHealthState();
  for (const ev of [{}, { hook_event_name: 'PreToolUse' }, { hook_event_name: 'PostToolUseFailure' }, { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: 'x' }]) {
    assert.doesNotThrow(() => applyHealthHook(odd, ev, 0));
  }
  assert.deepEqual(healthMarks(odd, ctx(1000)), []);
  const circular = {}; circular.self = circular;
  assert.doesNotThrow(() => callKey({ tool_name: 'X', tool_input: circular }));
});
