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

// Spawning calls: while one is open, or a sub-agent is out, a silent lead is waiting on them, not stuck.
const SPAWN_TOOLS = /^(Agent|Task)$/;
// These calls stay open for as long as a sub-agent runs or the user takes to answer: not a "long step".
const NEVER_LONG = /^(Agent|Task|AskUserQuestion|ExitPlanMode)$/;
const NEW_CONVERSATION = new Set(['startup', 'clear']);

export function newHealthState() {
  return {
    open: new Map(), // tool_use_id -> {actor, step, startedAt}: tool calls begun and not ended
    rings: new Map(), // actor -> last calls (see agent-health-repeat-detector.js)
    spawns: new Map(), // open Agent / Task calls, same shape as `open`
    helpers: new Set(), // agent_id of the sub-agents started and not stopped
    failures: 0, // failed calls since the main agent's last order (the mark); `counts.failed` never resets
    counts: { tools: 0, failed: 0, soldiers: 0 }, // only ever grow: a turn's rollup is a difference
    lastHookAt: 0,
  };
}

const actorOf = (event) => (event.agent_id ? String(event.agent_id) : 'main');

function dropOpen(state, actor) {
  for (const map of [state.open, state.spawns]) for (const [key, call] of map) if (!actor || call.actor === actor) map.delete(key);
}

// Without an id the call cannot be matched to its end: one slot per actor and tool, with a depth
// so two parallel calls and one end leave one open.
const slotKey = (event, actor) => (event.tool_use_id ? String(event.tool_use_id) : `${actor}:${event.tool_name}`);

function enter(map, event, actor, call) {
  const key = slotKey(event, actor);
  const held = map.get(key);
  if (held && !event.tool_use_id) { held.depth += 1; return; }
  map.delete(key); // re-inserted last: Map order stays oldest first
  map.set(key, { ...call, actor, depth: 1 });
  if (map.size > OPEN_TOOLS_MAX) map.delete(map.keys().next().value);
}

function leave(map, event, actor) {
  const key = slotKey(event, actor);
  const held = map.get(key);
  if (held && held.depth > 1 && !event.tool_use_id) held.depth -= 1; else map.delete(key);
}

function openTool(state, event, actor, step, now) {
  const tool = String(event.tool_name || '');
  if (SPAWN_TOOLS.test(tool)) enter(state.spawns, event, actor, { startedAt: now });
  if (NEVER_LONG.test(tool) || typeof step !== 'string') return;
  enter(state.open, event, actor, { step, startedAt: now });
}

function closeTool(state, event, actor) {
  leave(state.open, event, actor);
  leave(state.spawns, event, actor);
}

const waitingOnHelpers = (state) => state.spawns.size > 0 || state.helpers.size > 0;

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
      if (event.agent_id) {
        state.helpers.add(String(event.agent_id));
        if (state.helpers.size > OPEN_TOOLS_MAX) state.helpers.delete(state.helpers.values().next().value);
      }
      break;
    case 'SubagentStop':
      if (event.agent_id) { state.helpers.delete(actor); state.rings.delete(actor); dropOpen(state, actor); }
      break;
    case 'UserPromptSubmit': // a tool cancelled with Esc fires no hook: a new order clears what it left open
      if (!event.agent_id) { dropOpen(state); state.rings.delete('main'); state.failures = 0; } // the failures mark is per order
      break;
    case 'SessionStart':
      dropOpen(state);
      if (NEW_CONVERSATION.has(event.source)) { state.failures = 0; state.rings.clear(); state.helpers.clear(); }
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
  if (working && !oldest && !waitingOnHelpers(state)) {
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
  return status === 'working' && state.open.size === 0 && !waitingOnHelpers(state) && now - Math.max(state.lastHookAt, statusSince) >= QUIET_MS;
}
