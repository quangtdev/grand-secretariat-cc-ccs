// The meeting header: app mark and name, the "your turn" pill (the oldest raised hand and its
// question), a neutral count of updates waiting, how many are in the call and the call clock.
// Glaze only ever marks a raised hand (DESIGN.md, King's Yellow Rule): done and failed agents get
// plain text. The clock ticks on the stage only: it is text, skipped while the tab is hidden, and
// under the power saver it shows hh:mm and changes at most every 15 s.
import { ICONS } from '../status-vocabulary.js';
import {
  callClock, createCallStartMemory, participantCount, updatesLine, updatesWaiting, yourTurn,
} from './standup-call-meeting-text.js';
import { setText } from './standup-call-participant-tile.js';

// Two overlapping rounded speech tiles: the Sync Room's own mark.
const MARK = `<svg class="call-mark" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
  <rect x="2" y="3" width="14" height="11" rx="3.500" fill="currentColor" opacity=".38"/>
  <path d="M9 8.500h10a3.500 3.500 0 0 1 3.500 3.500v4a3.500 3.500 0 0 1-3.500 3.500h-3.200l-3.600 2.800v-2.800H9A3.500 3.500 0 0 1 5.500 16v-4A3.500 3.500 0 0 1 9 8.500Z" fill="currentColor"/></svg>`;

/**
 * @param {string} appName  the world's app name (words.appName)
 * @param {Record<string, string>} boardWords
 * @param {{onOpen: (id: string) => void, onClose: () => void}} handlers
 */
export function createMeetingHeader(appName, boardWords, handlers) {
  const element = document.createElement('header');
  element.className = 'call-header';
  element.innerHTML = `${MARK}<span class="call-app"></span>
    <span class="call-share" hidden><span class="call-share-text"></span><button type="button" class="call-share-stop"></button></span>
    <button type="button" class="call-turn" hidden><span class="call-turn-icon">${ICONS.hand}</span><span class="call-turn-lead"></span><span class="call-turn-question"></span><span class="call-turn-more" hidden></span></button>
    <span class="call-updates" hidden></span>
    <span class="call-meta"><span class="call-count"></span><span class="call-clock" hidden></span></span>`;
  const $ = (name) => element.querySelector(`.call-${name}`);
  $('app').textContent = appName;
  $('share-stop').textContent = boardWords.stopSharing;

  let turnId = null;
  let since = null;
  const startOf = createCallStartMemory();
  let calm = false;
  let timer = 0;
  $('turn').addEventListener('click', () => { if (turnId) handlers.onOpen(turnId); });
  $('share-stop').addEventListener('click', () => handlers.onClose());

  const paintClock = () => {
    if (since === null || document.hidden) return;
    setText($('clock'), callClock(since, Date.now(), !calm));
  };
  /** One timer: every second, or every 15 s (the minute changes at most once) under the power saver. */
  const schedule = () => {
    clearInterval(timer);
    timer = since === null ? 0 : setInterval(paintClock, calm ? 15_000 : 1000);
  };
  document.addEventListener('visibilitychange', paintClock);

  return {
    element,
    /** The "your turn" pill when it shows (a place for focus to land), else null. */
    turnPill: () => ($('turn').hidden ? null : $('turn')),
    /** Counts, pill and clock from the live sessions. */
    update(sessions) {
      const turn = yourTurn(sessions);
      turnId = turn?.first.id ?? null;
      $('turn').hidden = !turn;
      if (turn) {
        setText($('turn-lead'), boardWords.yourTurn);
        const asked = `${turn.first.ticket ?? ''}${turn.first.question ? `: ${turn.first.question}` : ''}`;
        setText($('turn-question'), asked);
        $('turn').title = `${boardWords.yourTurn} · ${asked}`;
        $('turn-more').hidden = turn.more === 0;
        setText($('turn-more'), `+${turn.more}`);
      }
      const updates = updatesWaiting(sessions);
      $('updates').hidden = updates === 0;
      setText($('updates'), updatesLine(updates, boardWords));
      setText($('count'), `${participantCount(sessions)} ${boardWords.inCall}`);
      const start = startOf(sessions);
      const changed = start !== since;
      since = start;
      $('clock').hidden = since === null;
      if (changed) { schedule(); paintClock(); }
    },
    /** Shared screen: names the presenter and offers to stop. `null` hides it. (Shown by CSS only while the screen is shared.) */
    setSharing(ticket) {
      $('share').hidden = ticket === null;
      if (ticket !== null) setText($('share-text'), `${boardWords.sharing}: ${ticket}`);
    },
    setCalm(on) {
      calm = on;
      schedule();
      paintClock();
    },
  };
}
