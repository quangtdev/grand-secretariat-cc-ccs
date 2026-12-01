import test from 'node:test';
import assert from 'node:assert/strict';
import { statusFromHookEvent } from '../server/claude-hooks-settings.js';
import { activityFromHookEvent, delegateTaskFromHookEvent } from '../server/hook-activity-description.js';
import { applySubagentHook } from '../server/subagent-soldier-tracker.js';

test('a failed tool call keeps the agent working and the step; an abort changes nothing', () => {
  assert.equal(statusFromHookEvent({ hook_event_name: 'PostToolUseFailure', tool_name: 'Bash' }, 'working'), 'working');
  assert.equal(statusFromHookEvent({ hook_event_name: 'PostToolUseFailure', is_interrupt: true }, 'working'), null);
  assert.equal(activityFromHookEvent({ hook_event_name: 'PostToolUseFailure', tool_name: 'Bash' }), undefined);
  assert.equal(delegateTaskFromHookEvent({ hook_event_name: 'PostToolUseFailure', tool_name: 'Agent' }), undefined);
});

test('a failed Agent call dismisses its foreground soldier, but not a background one', () => {
  const sent = applySubagentHook([], { hook_event_name: 'PreToolUse', tool_name: 'Agent', tool_use_id: 'a', tool_input: { description: 'scout' } });
  assert.equal(sent.length, 1);
  assert.deepEqual(applySubagentHook(sent, { hook_event_name: 'PostToolUseFailure', tool_name: 'Agent', tool_use_id: 'a', error: 'boom' }), []);
  const bg = applySubagentHook([], { hook_event_name: 'PreToolUse', tool_name: 'Agent', tool_use_id: 'b', tool_input: { run_in_background: true } });
  assert.equal(applySubagentHook(bg, { hook_event_name: 'PostToolUseFailure', tool_name: 'Agent', tool_use_id: 'b' }).length, 1);
});
