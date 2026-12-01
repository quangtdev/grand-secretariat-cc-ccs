// handleHookEvent: the health monitor's turn entries reach the annals, after the throne entry of the same event.
import test from 'node:test';
import assert from 'node:assert/strict';
import { handleHookEvent } from '../server/hook-event-intake.js';
import { AgentHealthMonitor } from '../server/agent-health-monitor.js';

function fakeStore() {
  const scribe = { id: 's', status: 'idle', repo: '/r', statusSince: 0 };
  return {
    sessions: new Map([['s', scribe]]),
    statusOf: () => scribe.status,
    setStatus: (id, status) => { scribe.status = status; },
    noteHookEvent() {}, applySoldierHook() {}, soldiersOutOf: () => 0, setQuestion() {}, setActivity() {}, noteOrderSubmitted() {},
    annotate() {},
  };
}

test('a finished turn is appended as a turn entry, after the throne entry of the same Stop', () => {
  const store = fakeStore();
  const appended = [];
  const annals = { append: (kind, scribe, data) => appended.push([kind, data]) };
  const health = new AgentHealthMonitor(store, { now: () => 1000 });
  const send = (event) => handleHookEvent(store, 's', event, { annals, health });
  send({ hook_event_name: 'UserPromptSubmit', prompt: 'go' });
  send({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_use_id: 'a', tool_input: { command: 'ls' } });
  send({ hook_event_name: 'Stop', last_assistant_message: 'Done' });
  const kinds = appended.map(([kind]) => kind);
  assert.ok(kinds.includes('turn'));
  assert.ok(kinds.indexOf('turn') > kinds.indexOf('throne'), `throne before turn: ${kinds}`);
  assert.deepEqual(appended.find(([kind]) => kind === 'turn')[1], { tools: 1, failed: 0, soldiers: 0, workMs: 0, result: 'Done' });
});

test('an observer that throws never breaks the hook path', () => {
  const store = fakeStore();
  const health = { onHook: () => { throw new Error('boom'); } };
  assert.doesNotThrow(() => handleHookEvent(store, 's', { hook_event_name: 'UserPromptSubmit' }, { health }));
});
