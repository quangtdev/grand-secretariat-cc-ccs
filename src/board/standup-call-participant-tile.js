// One participant tile: the card of one agent in the call grid. A real <button>, so every agent is
// reachable by keyboard and screen reader. Built once per agent (the SVG character too) and
// patched in place on every render. Feed text (ticket, repo, activity, question) only ever goes
// in through textContent / title; the markup below is constants.
import { words, counted } from '../worlds/world-vocabulary.js';
import { stepLine } from '../ui/activity-text.js';
import { inkDetail, inkText } from '../ui/ink-level-text.js';
import { compactMarks, marksSpoken, marksTitle } from '../ui/health-mark-text.js';
import { setMarksInline } from '../ui/health-marks-inline-html.js';
import { ICONS, formatElapsed, statusOf } from '../status-vocabulary.js';
import { appearanceOf } from './standup-call-seeded-appearance.js';
import { characterElement } from './standup-call-character-svg.js';
import { poseOf } from './standup-call-character-expressions.js';
import { roleOf } from './standup-call-meeting-text.js';

const part = (tile, name) => tile.querySelector(`.call-${name}`);

/** Sets text only when it changed (keeps the DOM quiet and text selection intact). */
export function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

/** @returns {HTMLButtonElement} an empty tile for this agent; fill it with patchTile */
export function createTile(session) {
  const tile = document.createElement('button');
  tile.type = 'button';
  tile.className = 'call-tile';
  tile.dataset.id = session.id;
  tile.innerHTML = `
    <span class="call-picture">
      <span class="call-chip call-status"><span class="call-status-icon"></span><span class="call-status-label"></span><span class="call-status-time"></span></span>
      <span class="call-chip call-presenting" hidden>${ICONS.console}</span>
      <span class="call-chip call-health" hidden></span>
    </span>
    <span class="call-caption">
      <span class="call-name-row"><span class="call-chip call-name"></span><span class="call-chip call-role"></span><span class="call-chip call-guest-count" hidden>${ICONS.guest}<span class="call-guest-number"></span></span><span class="call-chip call-ink"></span></span>
      <span class="call-activity"></span>
    </span>`;
  const figure = characterElement(appearanceOf(session.id));
  figure.setAttribute('preserveAspectRatio', 'xMidYMid slice'); // the 4:3 room fills the 4:3 camera; slice only matters at odd filmstrip sizes
  part(tile, 'picture').prepend(figure);
  return tile;
}

/** The cheap part of a patch, for every feed: pose, status and lowered hand (what the styles key on). */
export function markTile(tile, session) {
  const pose = poseOf(session);
  if (tile.dataset.pose !== pose) tile.dataset.pose = pose;
  if (tile.dataset.status !== session.status) tile.dataset.status = session.status;
  if (session.deferred) tile.dataset.deferred = 'true'; else delete tile.dataset.deferred;
}

/** Brings a tile up to date with its session (text and all). */
export function patchTile(tile, session, boardWords) {
  const status = statusOf(session);
  markTile(tile, session);
  const icon = part(tile, 'status-icon');
  if (icon.dataset.icon !== status.icon) {
    icon.dataset.icon = status.icon;
    icon.innerHTML = ICONS[status.icon]; // a constant icon, never feed text
  }

  const statusWords = session.deferred ? `${words.deferredNote} · ${status.label}` : status.label;
  setText(part(tile, 'status-label'), statusWords);
  part(tile, 'status').title = statusWords; // the filmstrip shows the icon alone
  setText(part(tile, 'status-time'), formatElapsed(session.statusSince));
  setText(part(tile, 'name'), session.ticket ?? '');
  const marks = compactMarks(session, words); // only while it works: a raised hand or a report stays the only signal
  setMarksInline(part(tile, 'health'), marks.slice(0, 2)); // two fit beside the status chip; the title and aria-label carry them all
  const label = [session.ticket ?? '', statusWords, marksSpoken(marks)].filter(Boolean).join(', '); // what the chips say, "Hand lowered" included
  if (tile.getAttribute('aria-label') !== label) tile.setAttribute('aria-label', label);

  const role = part(tile, 'role');
  const lead = roleOf(session) === 'lead';
  role.hidden = !lead;
  if (lead) setText(role, boardWords.roleLead);
  // The filmstrip hides the guest strips: the lead's tile carries their count instead.
  const guestCount = part(tile, 'guest-count');
  guestCount.hidden = !lead;
  if (lead) {
    setText(part(tile, 'guest-number'), String(session.soldiers.length));
    guestCount.title = counted(words.helper, session.soldiers.length);
  }

  setText(part(tile, 'activity'), stepLine(session));

  const ink = part(tile, 'ink');
  const inkLine = inkText(session.ink, words);
  ink.hidden = !inkLine;
  setText(ink, inkLine);

  const hint = [[session.repoName, session.profile].filter(Boolean).join(' · '), stepLine(session), inkDetail(session.ink, words), marksTitle(marks)].filter(Boolean).join('\n');
  if (tile.title !== hint) tile.title = hint;
}
