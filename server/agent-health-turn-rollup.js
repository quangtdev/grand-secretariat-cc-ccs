// Pure: one working spell of an agent (from entering `working` until it leaves it) rolled up into
// one annals `turn` record, so a recap can say what a turn did without one line per tool call.
const RESULT_MAX = 160;

/** The first non-empty line of the final answer of a Stop event (main agent only), flattened, or undefined. */
export function resultFromHook(event) {
  if (event?.hook_event_name !== 'Stop' || event.agent_id || typeof event.last_assistant_message !== 'string') return undefined;
  const line = event.last_assistant_message.split('\n').find((l) => l.trim());
  const flat = String(line || '').replace(/\s+/g, ' ').trim();
  if (!flat) return undefined;
  return flat.length > RESULT_MAX ? `${flat.slice(0, RESULT_MAX - 1)}…` : flat;
}

/** A spell starts now, counting from the counters as they stood before the event that began it. */
export const startSpell = (counts, now) => ({ startedAt: now, base: { ...counts } });

/**
 * The `turn` entry for a spell ending now: the counters' growth since it began, its length, and the
 * result when the turn ended with one. Null when nothing happened (no calls, no sub-agents, no result).
 */
export function turnEntry(spell, counts, now, result) {
  const tools = counts.tools - spell.base.tools;
  const failed = counts.failed - spell.base.failed;
  const soldiers = counts.soldiers - spell.base.soldiers;
  if (!tools && !failed && !soldiers && !result) return null;
  return { kind: 'turn', tools, failed, soldiers, workMs: Math.max(0, now - spell.startedAt), ...(result && { result }) };
}
