import test from 'node:test';
import assert from 'node:assert/strict';
import { AgentHealthMonitor } from '../server/agent-health-monitor.js';
import { LONG_STEP_MS, QUIET_MS } from '../server/agent-health-marks.js';

function setup({ writtenAt = null } = {}) {
  const clock = { t: 1000 };
  const scribe = { id: 's', status: 'working', statusSince: 0 };
  const annotations = [];
  const store = { sessions: new Map([['s', scribe]]), annotate: (id, patch) => annotations.push(patch.health) };
  const monitor = new AgentHealthMonitor(store, { now: () => clock.t, ink: { writtenAt: async () => writtenAt } });
  return { clock, scribe, annotations, monitor, store };
}
const pre = { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_use_id: 'x', tool_input: { command: 'make' } };

test('long step appears on a sweep, clears when the call ends; unchanged sweeps do not touch the feed', async () => {
  const { clock, annotations, monitor } = setup();
  monitor.onHook('s', pre);
  assert.deepEqual(annotations, [null]);
  clock.t += LONG_STEP_MS;
  await monitor.sweep();
  assert.equal(annotations.length, 2);
  assert.equal(annotations[1].marks[0].kind, 'longStep');
  await monitor.sweep(); await monitor.sweep();
  assert.equal(annotations.length, 2);
  monitor.onHook('s', { hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_use_id: 'x' });
  assert.equal(annotations.at(-1), null);
  assert.equal(annotations.length, 3);
});

test('quiet: a fresh transcript write holds it back; a stale one lets it show', async () => {
  const fresh = setup({ writtenAt: 1000 + QUIET_MS });
  fresh.monitor.onHook('s', { hook_event_name: 'PostToolUse', tool_use_id: 'x' });
  fresh.clock.t += QUIET_MS + 5;
  await fresh.monitor.sweep();
  assert.equal(fresh.annotations.at(-1), null);
  const stale = setup({ writtenAt: 5 });
  stale.monitor.onHook('s', { hook_event_name: 'PostToolUse', tool_use_id: 'x' });
  stale.clock.t += QUIET_MS + 5;
  await stale.monitor.sweep();
  assert.equal(stale.annotations.at(-1).marks[0].kind, 'quiet');
});

test('a sweep forgets agents that left; a hook for an unknown agent publishes nothing and never throws', async () => {
  const { store, monitor, annotations } = setup();
  monitor.onHook('ghost', pre);
  assert.deepEqual(annotations, []);
  store.sessions.delete('s');
  monitor.onHook('s', pre);
  await monitor.sweep();
  assert.equal(monitor.agents.has('s'), false);
  assert.doesNotThrow(() => monitor.onHook('s', null));
});

function turnSetup() {
  const clock = { t: 1000 };
  const scribe = { id: 's', status: 'idle', statusSince: 0 };
  const store = { sessions: new Map([['s', scribe]]), annotate() {} };
  const monitor = new AgentHealthMonitor(store, { now: () => clock.t });
  // The way the intake drives it: status before, the hook, status after.
  const send = (event, status) => { const before = scribe.status; scribe.status = status; clock.t += 1000; return monitor.onHook('s', event, before, status); };
  return { send, monitor };
}
const tool = (id, name = 'Bash') => ({ hook_event_name: 'PreToolUse', tool_name: name, tool_use_id: id, tool_input: { command: id } });

test('a turn: order, 3 calls, 1 failure, 1 sub-agent, Stop -> one turn record with the result', () => {
  const { send, monitor } = turnSetup();
  assert.deepEqual(send({ hook_event_name: 'SessionStart', source: 'startup' }, 'idle'), []);
  assert.deepEqual(send({ hook_event_name: 'UserPromptSubmit', prompt: 'go' }, 'working'), []);
  for (const id of ['a', 'b', 'c']) assert.deepEqual(send(tool(id), 'working'), []);
  send({ hook_event_name: 'PostToolUseFailure', tool_name: 'Bash', tool_use_id: 'a', error: 'e' }, 'working');
  send({ hook_event_name: 'SubagentStart', agent_id: 'q' }, 'working');
  const out = send({ hook_event_name: 'Stop', last_assistant_message: 'All done\nbye' }, 'done');
  assert.deepEqual(out, [{ kind: 'turn', tools: 3, failed: 1, soldiers: 1, workMs: 6000, result: 'All done' }]);
  assert.deepEqual(send({ hook_event_name: 'Stop', last_assistant_message: 'again' }, 'done').length, 1); // no spell: result alone still recorded
  assert.deepEqual(monitor.flush('s'), []);
});

test('asking splits a turn in two and the sums stay right; background soldiers hold the turn open', () => {
  const { send } = turnSetup();
  send({ hook_event_name: 'UserPromptSubmit' }, 'working');
  send(tool('a'), 'working');
  const first = send(tool('q', 'AskUserQuestion'), 'asking');
  assert.equal(first[0].tools, 2);
  send({ hook_event_name: 'PostToolUse', tool_name: 'AskUserQuestion', tool_use_id: 'q' }, 'working');
  send(tool('b'), 'working');
  assert.deepEqual(send({ hook_event_name: 'Stop', last_assistant_message: 'waiting on soldiers' }, 'working'), []); // soldiers still out
  const last = send({ hook_event_name: 'Stop', last_assistant_message: 'done now' }, 'done');
  assert.equal(last[0].tools, 1);
  assert.equal(last[0].result, 'done now');
});

test('a spell with nothing in it writes nothing; flush writes an open spell once', () => {
  const { send, monitor } = turnSetup();
  send({ hook_event_name: 'UserPromptSubmit' }, 'working');
  assert.deepEqual(send({ hook_event_name: 'Stop' }, 'done'), []);
  send({ hook_event_name: 'UserPromptSubmit' }, 'working');
  send(tool('a'), 'working');
  assert.equal(monitor.flush('s')[0].tools, 1);
  assert.deepEqual(monitor.flush('s'), []);
});

test('flushAll writes every agent\'s open spell once; a held result does not leak into the next turn', () => {
  const clock = { t: 1000 };
  const sessions = new Map([['a', { id: 'a', status: 'idle' }], ['b', { id: 'b', status: 'idle' }]]);
  const monitor = new AgentHealthMonitor({ sessions, annotate() {} }, { now: () => clock.t });
  const send = (id, event, status) => { const before = sessions.get(id).status; sessions.get(id).status = status; clock.t += 1000; return monitor.onHook(id, event, before, status); };
  send('a', { hook_event_name: 'UserPromptSubmit' }, 'working');
  send('a', tool('x'), 'working');
  send('b', { hook_event_name: 'UserPromptSubmit' }, 'working'); // nothing in it
  const out = monitor.flushAll();
  assert.deepEqual(out.map((o) => [o.id, o.entries[0].tools]), [['a', 1]]);
  assert.deepEqual(monitor.flushAll(), []);
  // a result held while soldiers keep the turn open is dropped by the next order
  send('a', { hook_event_name: 'UserPromptSubmit' }, 'working');
  send('a', { hook_event_name: 'Stop', last_assistant_message: 'old answer' }, 'working');
  send('a', { hook_event_name: 'UserPromptSubmit' }, 'working');
  send('a', tool('y'), 'working');
  assert.equal(send('a', { hook_event_name: 'Stop' }, 'done')[0].result, undefined);
});
