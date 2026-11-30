// The numbers and words of the meeting header and the You tile, kept pure (no DOM) so they can be
// tested alone. Who is "waiting on you" follows the shell's own rule (status-vocabulary.js,
// `waitsAtThrone`): a deferred (lowered-hand) agent does not count, and nobody gets a pill for it.
import { waitingFirst, waitsAtThrone } from '../status-vocabulary.js';

/** Sub-agents (guests) across the whole call. */
export const guestCount = (sessions) => sessions.reduce((sum, s) => sum + (s.soldiers?.length || 0), 0);

/** Everyone in the call: every agent, every guest, and you. */
export const participantCount = (sessions) => sessions.length + guestCount(sessions) + 1;

/** An agent that brought guests leads them. */
export const roleOf = (session) => (session.soldiers?.length ? 'lead' : null);

/** How many agents are waiting on the user (asking, done or failed, hand not lowered). */
export const waitingCount = (sessions) => sessions.filter(waitsAtThrone).length;

/** Done or failed agents waiting on the user: they never get the glaze pill, only a neutral count. */
export const updatesWaiting = (sessions) => sessions.filter((s) => waitsAtThrone(s) && s.status !== 'asking').length;

/**
 * The raised hands, oldest first: `first` is the one the pill shows, `more` how many wait behind it.
 * @returns {{first: object, more: number} | null} null when nobody asks (a lowered hand does not ask)
 */
export function yourTurn(sessions) {
  const asking = sessions.filter((s) => s.status === 'asking' && !s.deferred).sort((a, b) => a.statusSince - b.statusSince);
  return asking.length ? { first: asking[0], more: asking.length - 1 } : null;
}

/**
 * The agent the You tile opens: the same rule as Alt+W in main.js. The longest wait first, a
 * question before a report, never the one already open (`exceptId`).
 */
export function longestWaiting(sessions, exceptId = null) {
  const waiting = waitingFirst(sessions).filter((s) => waitsAtThrone(s) && s.id !== exceptId);
  return waiting.find((s) => s.status === 'asking') || waiting[0] || null;
}

/** When the call began: the oldest live session. Null for an empty call. */
export function callStart(sessions) {
  const times = sessions.map((s) => s.createdAt).filter(Number.isFinite);
  return times.length ? Math.min(...times) : null;
}

const two = (n) => String(n).padStart(2, '0');

/** "01:05:09", or "01:05" without seconds (power saver: the clock changes once a minute). */
export function callClock(since, now = Date.now(), withSeconds = true) {
  const total = Math.max(0, Math.floor((now - since) / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return withSeconds ? `${two(hours)}:${two(minutes)}:${two(total % 60)}` : `${two(hours)}:${two(minutes)}`;
}

/** Stable join order: oldest session first, the feed's own order for ties. */
export const inJoinOrder = (sessions) => [...sessions].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
