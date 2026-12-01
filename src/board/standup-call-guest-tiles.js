// The guests under a participant: one mini tile per sub-agent (a small seeded character with its
// task or step), at most four, then "+N more". Guests have no terminal, so they are plain list
// items, not buttons. Reconciled by sub-agent id so a new guest can join and a finished one leave.
import { words, counted } from '../worlds/world-vocabulary.js';
import { activityText } from '../ui/activity-text.js';
import { appearanceOf } from './standup-call-seeded-appearance.js';
import { characterElement } from './standup-call-character-svg.js';
import { join, leave } from './standup-call-tile-motion.js';
import { setText } from './standup-call-participant-tile.js';

export const MAX_GUESTS = 4;

/** @returns {HTMLUListElement} an empty guest list; fill it with patchGuests */
export function createGuestStrip() {
  const strip = document.createElement('ul');
  strip.className = 'call-guests';
  strip.hidden = true;
  return strip;
}

function createGuest(soldier, boardWords) {
  const item = document.createElement('li');
  item.className = 'call-guest';
  item.dataset.id = soldier.id;
  item.dataset.pose = 'working'; // a sub-agent in the call is a sub-agent at work
  item.innerHTML = `<span class="call-guest-face"></span><span class="call-guest-text"><span class="call-chip call-guest-role"></span><span class="call-guest-task"></span></span>`;
  item.querySelector('.call-guest-face').append(characterElement(appearanceOf(soldier.id), { small: true }));
  item.querySelector('.call-guest-role').textContent = boardWords.roleGuest;
  return item;
}

/**
 * @param {HTMLUListElement} strip
 * @param {Array<{id: string, task?: string, activity?: string}>} soldiers  the agent's sub-agents
 * @param {boolean} animate  false while the owning tile itself is joining
 */
export function patchGuests(strip, soldiers, boardWords, animate = true) {
  const shown = soldiers.slice(0, MAX_GUESTS);
  const wanted = new Set(shown.map((s) => s.id));
  strip.hidden = soldiers.length === 0;
  strip.setAttribute('aria-label', counted(words.helper, soldiers.length));

  const present = new Map([...strip.querySelectorAll(':scope > .call-guest:not(.is-leaving)')].map((item) => [item.dataset.id, item]));
  for (const [id, item] of present) if (!wanted.has(id)) { present.delete(id); leave(item); }

  let previous = null;
  for (const soldier of shown) {
    let item = present.get(soldier.id);
    if (!item) {
      item = createGuest(soldier, boardWords);
      if (animate) join(item);
    }
    const text = activityText(soldier) || soldier.task || words.helperFallback;
    setText(item.querySelector('.call-guest-task'), text);
    const title = soldier.task || '';
    if (item.title !== title) item.title = title;
    // Keep the order of the feed; moving a node only when it is out of place.
    let expected = previous ? previous.nextElementSibling : strip.firstElementChild;
    while (expected?.classList.contains('is-leaving')) expected = expected.nextElementSibling;
    if (expected !== item) strip.insertBefore(item, expected);
    previous = item;
  }

  let more = strip.querySelector(':scope > .call-guests-more');
  const extra = soldiers.length - shown.length;
  if (extra > 0) {
    if (!more) { more = document.createElement('li'); more.className = 'call-guests-more'; }
    setText(more, `+${extra} ${boardWords.moreGuests}`);
    if (strip.lastElementChild !== more) strip.append(more); // always last; moved only when something came after it
  } else more?.remove();
}
