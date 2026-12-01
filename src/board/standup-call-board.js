// The standup call board: the stage driver of the Sync Room (worlds/world-pack-contract.js,
// StageDriver). In place of the 3D court it lays the call out as a grid: you first, one tile per
// agent in the order they joined (stable: only joins and leaves move anything), guests under their
// lead, and an Invite tile last. Tiles are kept per agent and patched in place; sync() handles who
// is here and their pose (cheap: every feed), render() the text (throttled by the shell).
import { words } from '../worlds/world-vocabulary.js';
import { applyVocabularyToPage } from '../ui/apply-vocabulary-to-page.js';
import { waitsAtThrone } from '../status-vocabulary.js';
import { createTile, markTile, patchTile } from './standup-call-participant-tile.js';
import { createGuestStrip, patchGuests } from './standup-call-guest-tiles.js';
import { createMeetingHeader } from './standup-call-meeting-header.js';
import { createInviteTile, createYouTile, patchYouTile } from './standup-call-you-tile.js';
import { columnsFor, inJoinOrder, longestWaiting } from './standup-call-meeting-text.js';
import { flash, join, leave } from './standup-call-tile-motion.js';
import { still } from '../ui/reduced-motion.js';
import { createSharedScreen } from './standup-call-shared-screen.js';
import { createFocusHeir } from './standup-call-focus-heir.js';
import { watchCallView } from './standup-call-layout-observer.js';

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

  const heir = createFocusHeir({ grid, turnPill: () => header.turnPill() });
  const shell = document.getElementById('shell');
  const callView = watchCallView({ shell, rail: shell.querySelector(':scope > .rail') }); // #shell[data-call-view]: grid | film-*, from the main area
  const shared = createSharedScreen({ shell, header, boardWords, tileOf: (id) => seats.get(id)?.tile, heirOf: (seat) => heir.find(seat) });
  const reveal = (seat) => seat?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: still() ? 'auto' : 'smooth' });
  // The strip can take its size a frame after the share (the view follows the measured main area), and an
  // instant scroll made before that lands nowhere: whenever the strip's box changes, bring the presenter back.
  let presenterSeat = null;
  const keepPresenterInView = new ResizeObserver(() => presenterSeat?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  keepPresenterInView.observe(grid);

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

  /** Seats the agents who joined, removes those who left, keeps join order. @returns {boolean} a seat was added */
  function reconcile() {
    let added = false;
    const live = new Set(sessions.map((s) => s.id));
    for (const [id, { seat, tile }] of seats) {
      if (live.has(id)) continue;
      seats.delete(id);
      heir.remember(seat); // while it is still in the grid, so "nearest" means something
      if (seat.contains(document.activeElement)) heir.find(seat)?.focus({ preventScroll: true }); // keyboard focus must not fall to <body>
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
      added = true;
      if (joined) join(seat);
    }
    // Insert only the seats that are out of place (walk the expected sibling, leaving seats skipped):
    // moving a node restarts its CSS animations and drops keyboard focus from it.
    const focused = grid.contains(document.activeElement) ? document.activeElement : null;
    let expected = youSeat.nextElementSibling;
    for (const { id } of inJoinOrder(sessions)) {
      const { seat } = seats.get(id);
      while (expected?.classList.contains('is-leaving')) expected = expected.nextElementSibling;
      if (expected === seat) expected = seat.nextElementSibling;
      else grid.insertBefore(seat, expected ?? inviteSeat);
    }
    if (focused && !focused.matches(':focus')) focused.focus({ preventScroll: true });
    return added;
  }

  setInterval(() => paint(), 30_000); // keep the elapsed times fresh

  return {
    /** Every feed: who is here and their pose. The text waits for render() (the shell's 200 ms throttle), unless a new tile needs it. */
    sync(next) {
      sessions = next;
      const added = reconcile();
      if (added) paint();
      else for (const session of sessions) markTile(seats.get(session.id).tile, session);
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
    focus(id) { shared.share(id); callView.refresh(); presenterSeat = seats.get(id)?.seat ?? null; reveal(presenterSeat); },
    release() { presenterSeat = null; shared.stop(); callView.refresh(); },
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
