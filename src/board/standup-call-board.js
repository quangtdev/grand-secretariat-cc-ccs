// The standup call board: the stage driver of the Sync Room (worlds/world-pack-contract.js,
// StageDriver). In place of the 3D court it lays the call out as a grid: you first, one tile per
// agent in the order they joined (stable: only joins and leaves move anything), guests under their
// lead, and an Invite tile last. Tiles are kept per agent and patched in place; sync() handles who
// is here and their pose, render() the text (see the data flow in the phase notes).
import { words } from '../worlds/world-vocabulary.js';
import { applyVocabularyToPage } from '../ui/apply-vocabulary-to-page.js';
import { waitsAtThrone } from '../status-vocabulary.js';
import { createTile, patchTile } from './standup-call-participant-tile.js';
import { createGuestStrip, patchGuests } from './standup-call-guest-tiles.js';
import { createMeetingHeader } from './standup-call-meeting-header.js';
import { createInviteTile, createYouTile, patchYouTile } from './standup-call-you-tile.js';
import { inJoinOrder, longestWaiting } from './standup-call-meeting-text.js';
import { flash, join, leave } from './standup-call-tile-motion.js';
import { still } from './order-rail-docket-motion.js';
import { createSharedScreen } from './standup-call-shared-screen.js';

// Tiles per row by the number of tiles (you and Invite included): a video call fills its rows.
const columnsFor = (tiles) => (tiles <= 4 ? Math.max(tiles, 1) : tiles <= 6 ? 3 : tiles <= 12 ? 4 : 5);

/**
 * @param {{world: import('../worlds/world-pack-contract.js').BoardWorldPack, handlers: {onOpen: Function, onClose: Function, onSummon: Function, onHover: Function}}} options
 * @returns {import('../worlds/world-pack-contract.js').StageDriver}
 */
export function createStandupCallBoard({ world, handlers }) {
  const boardWords = world.board;
  const stageElement = document.getElementById('stage');
  applyVocabularyToPage(true);
  document.getElementById('stage-hint').hidden = true; // the call needs no help to read

  const board = document.createElement('div');
  board.className = 'call';
  board.setAttribute('role', 'region');
  board.setAttribute('aria-label', words.stageLabel);
  const header = createMeetingHeader(words.appName, boardWords, handlers);
  const grid = document.createElement('div');
  grid.className = 'call-grid';
  const youTile = createYouTile(boardWords);
  const inviteTile = createInviteTile(() => handlers.onSummon());
  const emptyNote = document.createElement('p');
  emptyNote.className = 'call-empty';
  emptyNote.textContent = boardWords.emptyCall;
  const youSeat = document.createElement('div');
  youSeat.className = 'call-seat call-seat-you';
  youSeat.append(youTile);
  const inviteSeat = document.createElement('div');
  inviteSeat.className = 'call-seat call-seat-invite';
  inviteSeat.append(inviteTile);
  grid.append(youSeat, inviteSeat, emptyNote);
  board.append(header.element, grid);
  stageElement.append(board);

  /** @type {Map<string, {seat: HTMLElement, tile: HTMLButtonElement, guests: HTMLUListElement}>} */
  const seats = new Map();
  let sessions = [];
  let selectedId = null; // the tile whose terminal is open
  let joined = false; // the first fill appears at once, later joins animate

  const shared = createSharedScreen({ shell: document.getElementById('shell'), header, boardWords, tileOf: (id) => seats.get(id)?.tile });
  const reveal = (seat) => seat?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: still() ? 'auto' : 'smooth' });

  grid.addEventListener('click', (event) => {
    const tile = event.target.closest('.call-tile[data-id]');
    if (tile) { if (tile.dataset.id === selectedId) handlers.onClose(); else handlers.onOpen(tile.dataset.id); return; }
    if (event.target.closest('.call-you')) { const next = longestWaiting(sessions, selectedId); if (next) handlers.onOpen(next.id); }
  });
  const hover = (event) => handlers.onHover(event.target.closest?.('.call-tile[data-id]')?.dataset.id || null);
  grid.addEventListener('pointerover', hover);
  grid.addEventListener('pointerleave', () => handlers.onHover(null));
  grid.addEventListener('focusin', hover);
  grid.addEventListener('focusout', () => handlers.onHover(null));

  /** Text, poses, guests, header: everything that follows the feed, for the tiles that exist. */
  function paint(animateGuests = true) {
    for (const session of sessions) {
      const entry = seats.get(session.id);
      if (!entry) continue;
      patchTile(entry.tile, session, boardWords);
      patchGuests(entry.guests, session.soldiers || [], boardWords, animateGuests && !entry.seat.classList.contains('is-new'));
    }
    patchYouTile(youTile, sessions, Boolean(longestWaiting(sessions, selectedId)), boardWords);
    header.update(sessions);
    shared.refresh();
    board.classList.toggle('is-petition-waiting', sessions.some((s) => waitsAtThrone(s) && s.status === 'asking'));
    emptyNote.hidden = sessions.length > 0;
    const tiles = sessions.length + 2;
    board.style.setProperty('--call-cols', columnsFor(tiles));
  }

  /** Seats the agents who joined, removes those who left, keeps join order. */
  function reconcile() {
    const live = new Set(sessions.map((s) => s.id));
    for (const [id, { seat, tile }] of seats) {
      if (live.has(id)) continue;
      seats.delete(id);
      if (seat.contains(document.activeElement)) { // keyboard focus must not fall to <body>
        const neighbour = seat.nextElementSibling?.querySelector('button') || seat.previousElementSibling?.querySelector('button');
        (neighbour ?? inviteTile).focus({ preventScroll: true });
      }
      tile.disabled = true;
      leave(seat);
    }
    for (const session of inJoinOrder(sessions)) {
      if (seats.has(session.id)) continue;
      const seat = document.createElement('div');
      seat.className = 'call-seat is-new';
      const tile = createTile(session);
      const guests = createGuestStrip();
      seat.append(tile, guests);
      seats.set(session.id, { seat, tile, guests });
      if (joined) join(seat);
    }
    // Re-insert only when the order differs: moving a node would drop keyboard focus from it.
    const wanted = inJoinOrder(sessions).map((s) => seats.get(s.id).seat);
    const current = [...grid.querySelectorAll(':scope > .call-seat:not(.call-seat-invite):not(.is-leaving)')].slice(1); // after You
    if (current.length !== wanted.length || wanted.some((seat, i) => current[i] !== seat)) {
      const focused = grid.contains(document.activeElement) ? document.activeElement : null;
      for (const seat of wanted) grid.insertBefore(seat, inviteSeat);
      if (focused && !focused.matches(':focus')) focused.focus({ preventScroll: true });
    }
  }

  setInterval(() => paint(), 30_000); // keep the elapsed times fresh

  return {
    sync(next) {
      sessions = next;
      reconcile();
      paint();
      joined = true;
      for (const { seat } of seats.values()) seat.classList.remove('is-new');
    },
    render(next) {
      sessions = next;
      paint();
    },
    highlight(ids, selected) {
      selectedId = selected;
      for (const [id, { tile }] of seats) {
        tile.classList.toggle('is-hovered', ids.includes(id) && id !== selectedId);
        if (id === selected) tile.setAttribute('aria-current', 'true'); else tile.removeAttribute('aria-current');
      }
      patchYouTile(youTile, sessions, Boolean(longestWaiting(sessions, selectedId)), boardWords);
    },
    hovered() {},
    focus(id) { shared.share(id); reveal(seats.get(id)?.seat); },
    release() { shared.stop(); },
    setPowerSaver(on) {
      board.classList.toggle('is-calm', on);
      header.setCalm(on);
    },
    dictate() {},
    edict(id) {
      const entry = seats.get(id);
      if (entry) flash(entry.tile);
    },
    debug: { board, tiles: seats },
  };
}
