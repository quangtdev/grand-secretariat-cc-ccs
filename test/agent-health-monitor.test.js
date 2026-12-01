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
