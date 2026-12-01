// Words for an agent's health marks (server: agent-health-marks.js -> `session.health.marks`).
// Pure: the world supplies the short labels, the sentences are shared. A mark is a possible
// problem, never a status, so the wording says "may" and no colour or motion goes with it.
import { formatElapsed } from '../status-vocabulary.js';

const ICON_OF = { longStep: 'hourglass', quiet: 'flatline', repeat: 'repeat', failures: 'misfire' };
const WORD_OF = { longStep: 'markLongStep', quiet: 'markQuiet', repeat: 'markRepeat', failures: 'markFailures' };

function detailOf(mark, words, now) {
  const agent = words.agent?.one || 'agent';
  const step = mark.step ? `: ${mark.step}` : '';
  switch (mark.kind) {
    case 'longStep': return `One step has run for ${formatElapsed(mark.since, now)}${step}. A slow job, or a command that hangs.`;
    case 'quiet': return `No sign of work for ${formatElapsed(mark.since, now)}. This ${agent} may be thinking at length, or stuck.`;
    case 'repeat': return `This ${agent} made the same call ${mark.count} times lately${step}. It may be going round in circles.`;
    case 'failures': return `${mark.count} tool calls failed in this conversation.`;
    default: return '';
  }
}

const TIMED = new Set(['longStep', 'quiet']);
/** A known kind with the number it shows: a malformed mark renders nothing rather than "undefined" or "NaN". */
const isUsable = (m) => Boolean(m) && typeof m.kind === 'string' && Object.hasOwn(ICON_OF, m.kind)
  && Number.isFinite(TIMED.has(m.kind) ? m.since : m.count);

/**
 * @returns {{kind: string, icon: string, short: string, value: string, detail: string}[]}
 *   one entry per mark, in the feed's fixed order; empty when the feed has none (or an unknown kind only)
 */
export function healthMarks(session, words, now = Date.now()) {
  const marks = Array.isArray(session?.health?.marks) ? session.health.marks : [];
  return marks.filter(isUsable).map((mark) => ({
    kind: mark.kind,
    icon: ICON_OF[mark.kind],
    short: String(words[WORD_OF[mark.kind]] || ''),
    value: TIMED.has(mark.kind) ? formatElapsed(mark.since, now) : String(mark.count),
    detail: detailOf(mark, words, now),
  }));
}

/**
 * Compact surfaces (rail row, call tile, docket) show marks only while the agent works, so a
 * raised hand or a report stays the only signal there. The dock uses healthMarks() directly.
 */
export function compactMarks(session, words, now = Date.now()) {
  return session?.status === 'working' ? healthMarks(session, words, now) : [];
}

/** "long step 3m, failed 4": what a screen reader hears for a list of marks. */
export const marksSpoken = (marks) => marks.map((m) => `${m.short} ${m.value}`).join(', ');

/** All sentences, one per line (a host element's `title`). */
export const marksTitle = (marks) => marks.map((m) => m.detail).join('\n');
