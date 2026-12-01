import test from 'node:test';
import assert from 'node:assert/strict';
import { resultFromHook, startSpell, turnEntry } from '../server/agent-health-turn-rollup.js';

test('result: first non-empty line of the Stop message, flattened and clipped; only the main agent Stop', () => {
  const stop = (m, extra = {}) => ({ hook_event_name: 'Stop', last_assistant_message: m, ...extra });
  assert.equal(resultFromHook(stop('\n  All   done:\tthree files.\nMore')), 'All done: three files.');
  assert.equal(resultFromHook(stop('x'.repeat(300))).length, 160);
  assert.equal(resultFromHook(stop('   \n ')), undefined);
  assert.equal(resultFromHook(stop(42)), undefined);
  assert.equal(resultFromHook({ hook_event_name: 'Stop' }), undefined);
  assert.equal(resultFromHook(stop('hi', { agent_id: 'sub' })), undefined);
  assert.equal(resultFromHook({ hook_event_name: 'SubagentStop', last_assistant_message: 'hi' }), undefined);
  assert.equal(resultFromHook(null), undefined);
});

test('turn entry: growth since the spell began; empty spells are skipped unless there is a result', () => {
  const spell = startSpell({ tools: 4, failed: 1, soldiers: 0 }, 1000);
  assert.deepEqual(turnEntry(spell, { tools: 7, failed: 2, soldiers: 1 }, 6000), { kind: 'turn', tools: 3, failed: 1, soldiers: 1, workMs: 5000 });
  assert.equal(turnEntry(spell, { tools: 4, failed: 1, soldiers: 0 }, 6000), null);
  assert.equal(turnEntry(spell, { tools: 4, failed: 1, soldiers: 0 }, 6000, 'ok').result, 'ok');
});
