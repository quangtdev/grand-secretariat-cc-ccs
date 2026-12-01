// The dock header's health marks: one small button per mark (icon, short word, value). Hover,
// keyboard focus or a tap shows the explaining sentence in a tooltip; Escape, a tap elsewhere or
// another agent in the dock hides it, and it is kept inside the dock (and the screen). Unlike the
// compact surfaces, the dock shows marks whatever the agent's status (failed calls stay
// meaningful after the turn). Marks are hints: neutral colours, no motion. Text only ever goes in
// through textContent.
import { words } from '../worlds/world-vocabulary.js';
import { ICONS } from '../status-vocabulary.js';
import { healthMarks } from './health-mark-text.js';

export class DockHealthMarks {
  /** @param {HTMLElement} container an empty element under the dock meta line */
  constructor(container) {
    this.container = container;
    this.agentId = null;
    container.hidden = true;
    container.addEventListener('click', (event) => {
      const button = event.target.closest('.health-mark');
      if (!button) return;
      const tip = button.nextElementSibling;
      const open = !tip.classList.contains('is-open');
      this.#closeAll();
      tip.classList.toggle('is-open', open);
      if (open) this.#placeTip(button.parentElement);
      button.setAttribute('aria-expanded', String(open));
    });
    container.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !this.container.querySelector('.health-item')) return;
      this.#closeAll();
      this.container.dataset.hushed = 'true'; // hides the hover / focus tip until the pointer or focus comes back
      event.stopPropagation();
    });
    const wake = () => { delete this.container.dataset.hushed; };
    container.addEventListener('pointerover', (event) => { wake(); this.#placeTip(event.target.closest('.health-item')); });
    container.addEventListener('focusin', (event) => { wake(); this.#placeTip(event.target.closest('.health-item')); });
    // A tap or click anywhere else closes an open tip.
    document.addEventListener('pointerdown', (event) => {
      if (this.container.isConnected && !this.container.contains(event.target)) this.#closeAll();
    }, true);
    window.addEventListener('resize', () => this.#placeTip(this.container.querySelector('.health-tip.is-open')?.parentElement));
  }

  /** Keeps the tip inside the dock and the screen: shifted left near the right edge, narrower when the room is. */
  #placeTip(item) {
    const tip = item?.querySelector('.health-tip');
    if (!tip) return;
    tip.style.left = '0px';
    tip.style.maxWidth = '';
    const dock = this.container.closest('.dock')?.getBoundingClientRect();
    const margin = 8;
    const from = Math.max(margin, dock ? dock.left + margin : 0);
    const to = Math.min(document.documentElement.clientWidth - margin, dock ? dock.right - margin : Infinity);
    const shown = tip.style.display;
    tip.style.visibility = 'hidden';
    tip.style.display = 'block'; // measured even while only hover or focus would show it
    const box = item.getBoundingClientRect();
    if (box.left + tip.offsetWidth > to) tip.style.maxWidth = `${Math.max(0, to - from)}px`;
    const width = tip.offsetWidth;
    tip.style.display = shown;
    tip.style.visibility = '';
    const left = Math.min(box.left, to - width);
    tip.style.left = `${Math.max(left, from) - box.left}px`;
  }

  #closeAll() {
    for (const tip of this.container.querySelectorAll('.health-tip.is-open')) tip.classList.remove('is-open');
    for (const button of this.container.querySelectorAll('.health-mark')) button.setAttribute('aria-expanded', 'false');
  }

  /** @param {object|null} session the agent shown in the dock */
  update(session, now = Date.now()) {
    const marks = healthMarks(session, words, now);
    const agentId = session?.id ?? null;
    if (agentId !== this.agentId) { // another agent: nothing of the last one's tip stays open
      this.agentId = agentId;
      this.#closeAll();
      delete this.container.dataset.hushed;
    }
    // Items are kept (and so is the keyboard focus on one) while their kind stays; only the difference is added or removed.
    const kept = new Map([...this.container.children].map((item) => [item.dataset.kind, item]));
    const items = marks.map((m) => kept.get(m.kind) ?? this.#item(m));
    for (const [kind, item] of kept) if (!marks.some((m) => m.kind === kind)) item.remove();
    items.forEach((item, index) => { if (this.container.children[index] !== item) this.container.insertBefore(item, this.container.children[index] ?? null); });
    marks.forEach((m, index) => {
      const item = items[index];
      item.querySelector('.health-short').textContent = m.short;
      item.querySelector('.health-value').textContent = m.value;
      item.querySelector('.health-tip').textContent = m.detail;
    });
    this.container.hidden = !marks.length;
    this.#placeTip(this.container.querySelector('.health-tip.is-open')?.parentElement);
  }

  #item(mark) {
    const item = document.createElement('span');
    item.className = 'health-item';
    item.dataset.kind = mark.kind;
    const tipId = `health-tip-${mark.kind}`;
    item.innerHTML = `<button type="button" class="health-mark" aria-describedby="${tipId}" aria-expanded="false">${ICONS[mark.icon]}<span class="health-short"></span><span class="health-value"></span></button><span class="health-tip" role="tooltip" id="${tipId}"></span>`;
    return item;
  }
}
