// The You tile (first in the grid) and the Invite tile (last). You is you on the call: a plain
// silhouette, never seeded, whose caption says how many agents wait on you and whose click opens
// the longest wait (the Alt+W rule). Invite starts a new agent, like the rail's summon button.
import { words } from '../worlds/world-vocabulary.js';
import { ICONS } from '../status-vocabulary.js';
import { setText } from './standup-call-participant-tile.js';
import { waitingCount } from './standup-call-meeting-text.js';

// A neutral person on a quiet wall: constants only, so it may go through innerHTML.
const SILHOUETTE = `<svg class="ch call-you-figure" viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <rect width="160" height="120" fill="oklch(0.27 0.016 265)"/>
  <circle cx="80" cy="60" r="34" fill="oklch(0.34 0.018 265)"/>
  <path d="M46 120c0-22 15-33 34-33s34 11 34 33Z" fill="oklch(0.5 0.02 265)"/>
  <circle cx="80" cy="50" r="15" fill="oklch(0.5 0.02 265)"/></svg>`;

/** @returns {HTMLButtonElement} */
export function createYouTile(boardWords) {
  const tile = document.createElement('button');
  tile.type = 'button';
  tile.className = 'call-tile call-you';
  tile.innerHTML = `<span class="call-picture">${SILHOUETTE}</span>
    <span class="call-caption">
      <span class="call-name-row"><span class="call-chip call-name"></span><span class="call-chip call-role"></span></span>
      <span class="call-activity"></span>
    </span>`;
  setText(tile.querySelector('.call-name'), boardWords.you);
  setText(tile.querySelector('.call-role'), boardWords.roleYou);
  return tile;
}

/** Counts who waits on you; the tile is disabled while there is nobody to open. */
export function patchYouTile(tile, sessions, openable, boardWords) {
  const waiting = waitingCount(sessions);
  setText(tile.querySelector('.call-activity'), waiting ? `${waiting} ${boardWords.waitingOnYou}` : boardWords.nobodyWaiting);
  tile.disabled = !openable;
  tile.dataset.waiting = waiting ? 'true' : 'false';
}

/** @returns {HTMLButtonElement} */
export function createInviteTile(onInvite) {
  const tile = document.createElement('button');
  tile.type = 'button';
  tile.className = 'call-invite';
  tile.innerHTML = `${ICONS.plus}<span class="call-invite-text"></span>`;
  tile.querySelector('.call-invite-text').textContent = words.summonAction;
  tile.addEventListener('click', onInvite);
  return tile;
}
