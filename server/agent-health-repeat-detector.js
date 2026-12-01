// Pure: spots an agent calling the same tool with the same input again and again.
// Each actor (the main agent or one sub-agent) keeps a ring of its last calls; the call just made
// counts how often it already sits in that ring.
import { createHash } from 'node:crypto';

export const REPEAT_WINDOW = 12;
export const REPEAT_MIN = 5;
export const ACTORS_MAX = 16;

/** Identity of one call: tool name plus a short hash of its input. Never throws (a missing input is fine). */
export function callKey(event) {
  let input = '';
  try { input = JSON.stringify(event?.tool_input ?? null) ?? ''; } catch { /* circular or exotic input: hash the name only */ }
  return `${String(event?.tool_name || '')}:${createHash('sha1').update(input).digest('hex').slice(0, 16)}`;
}

/** Adds a call to the actor's ring (oldest call leaves when full). `rings` is a Map actor -> [{key, step}]. */
export function pushCall(rings, actor, key, step) {
  if (!rings.has(actor) && rings.size >= ACTORS_MAX) rings.delete(rings.keys().next().value);
  const ring = rings.get(actor) || [];
  ring.push({ key, step });
  if (ring.length > REPEAT_WINDOW) ring.shift();
  rings.set(actor, ring);
}

/** The most repeated newest call across actors, when it reaches REPEAT_MIN: {count, step} or null. */
export function strongestRepeat(rings) {
  let best = null;
  for (const ring of rings.values()) {
    const newest = ring.at(-1);
    if (!newest) continue;
    const count = ring.filter((call) => call.key === newest.key).length;
    if (count >= REPEAT_MIN && (!best || count > best.count)) best = { count, step: newest.step };
  }
  return best;
}
