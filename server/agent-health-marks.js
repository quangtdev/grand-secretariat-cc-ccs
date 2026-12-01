// Pure: what the hook events of one agent say about its health, and the marks that follow.
// Marks (fixed order, only those present): longStep, quiet, repeat, failures. No fs, no clock:
// `now` is passed in. Every field read from a hook payload may be missing: that means "no mark".
import { activityFromHookEvent } from './hook-activity-description.js';
import { callKey, pushCall, strongestRepeat } from './agent-health-repeat-detector.js';

export const LONG_STEP_MS = 60_000;
export const QUIET_MS = 180_000;
export const FAILURES_MARK_AT = 3;
export const SWEEP_MS = 10_000;
export const OPEN_TOOLS_MAX = 32;

// These calls stay open for as long as a sub-agent runs or the user takes to answer: not a "long step".
const NEVER_LONG = /^(Agent|Task|AskUserQuestion|ExitPlanMode)$/;
const NEW_CONVERSATION = new Set(['startup', 'clear']);

export function newHealthState() {
  return {
    open: new Map(), // tool_use_id -> {actor, step, startedAt}: tool calls begun and not ended
    rings: new Map(), // actor -> last calls (see agent-health-repeat-detector.js)
    failures: 0, // failed calls this conversation
    counts: { tools: 0, failed: 0, soldiers: 0 }, // only ever grow: a turn's rollup is a difference
    lastHookAt: 0,
  };
}

const actorOf = (event) => (event.agent_id ? String(event.agent_id) : 'main');

function dropOpen(state, actor) {
  for (const [key, call] of state.open) if (!actor || call.actor === actor) state.open.delete(key);
}

function openTool(state, event, actor, step, now) {
  if (NEVER_LONG.test(String(event.tool_name || '')) || typeof step !== 'string') return;
  // Without an id the call cannot be matched to its end: one slot per actor and tool, replaced by the next call.
  const key = event.tool_use_id ? String(event.tool_use_id) : `${actor}:${event.tool_name}`;
  state.open.delete(key); // re-inserted last: Map order stays oldest first
  state.open.set(key, { actor, step, startedAt: now });
  if (state.open.size > OPEN_TOOLS_MAX) state.open.delete(state.open.keys().next().value);
}

function closeTool(state, event, actor) {
  state.open.delete(event.tool_use_id ? String(event.tool_use_id) : `${actor}:${event.tool_name}`);
}

/** Applies one hook event to `state` (mutates it). */
export function applyHealthHook(state, event, now) {
  const actor = actorOf(event);
  state.lastHookAt = now;
  switch (event.hook_event_name) {
    case 'PreToolUse': {
      const step = activityFromHookEvent(event);
      state.counts.tools += 1;
      openTool(state, event, actor, step, now);
      pushCall(state.rings, actor, callKey(event), step || String(event.tool_name || ''));
      break;
    }
    case 'PostToolUse':
      closeTool(state, event, actor);
      break;
    case 'PostToolUseFailure':
      closeTool(state, event, actor);
      if (event.is_interrupt !== true) { state.failures += 1; state.counts.failed += 1; }
      break;
    case 'SubagentStart':
      state.counts.soldiers += 1;
      break;
    case 'SubagentStop':
      if (event.agent_id) { state.rings.delete(actorOf(event)); dropOpen(state, actorOf(event)); }
      break;
    case 'UserPromptSubmit': // a tool cancelled with Esc fires no hook: a new order clears what it left open
      if (!event.agent_id) { dropOpen(state); state.rings.delete('main'); }
      break;
    case 'SessionStart':
      dropOpen(state);
      if (NEW_CONVERSATION.has(event.source)) { state.failures = 0; state.rings.clear(); }
      break;
    case 'Stop':
      if (!event.agent_id) dropOpen(state, 'main');
      break;
    case 'Notification':
      if (event.notification_type === 'idle_prompt') dropOpen(state, 'main');
      break;
    default:
  }
}

/**
 * The marks now. `ctx` = { status, statusSince, now, writtenAt }: `writtenAt` is the transcript's
 * last write (ms) when known, only asked for an agent already hook-silent past QUIET_MS.
 */
export function healthMarks(state, { status, statusSince = 0, now, writtenAt = null }) {
  const marks = [];
  const working = status === 'working';
  const oldest = state.open.values().next().value;
  if (working && oldest) {
    // A wait for a permission is not the tool's runtime: the clock restarts when work resumed.
    const since = Math.max(oldest.startedAt, statusSince);
    if (now - since >= LONG_STEP_MS) marks.push({ kind: 'longStep', since, step: oldest.step });
  }
  if (working && !oldest) {
    const since = Math.max(state.lastHookAt, statusSince, writtenAt || 0);
    if (now - since >= QUIET_MS) marks.push({ kind: 'quiet', since });
  }
  const repeat = strongestRepeat(state.rings);
  if (repeat) marks.push({ kind: 'repeat', count: repeat.count, step: repeat.step });
  if (state.failures >= FAILURES_MARK_AT) marks.push({ kind: 'failures', count: state.failures });
  return marks;
}

/** Whether `quiet` could apply without a transcript look: the agent's own hooks have been silent long enough. */
export function maybeQuiet(state, { status, statusSince = 0, now }) {
  return status === 'working' && state.open.size === 0 && now - Math.max(state.lastHookAt, statusSince) >= QUIET_MS;
}
