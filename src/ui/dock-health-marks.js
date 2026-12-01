// The dock header's health marks: one small button per mark (icon, short word, value). Hover,
// keyboard focus or a tap shows the explaining sentence in a tooltip; Escape hides it. Unlike the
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
    this.kinds = '';
    container.hidden = true;
    container.addEventListener('click', (event) => {
      const button = event.target.closest('.health-mark');
      if (!button) return;
      const tip = button.nextElementSibling;
      const open = !tip.classList.contains('is-open');
      this.#closeAll();
      tip.classList.toggle('is-open', open);
      button.setAttribute('aria-expanded', String(open));
    });
    container.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !this.container.querySelector('.health-item')) return;
      this.#closeAll();
      this.container.dataset.hushed = 'true'; // hides the hover / focus tip until the pointer or focus comes back
      event.stopPropagation();
    });
    const wake = () => { delete this.container.dataset.hushed; };
    container.addEventListener('pointerover', wake);
    container.addEventListener('focusin', wake);
  }

  #closeAll() {
    for (const tip of this.container.querySelectorAll('.health-tip.is-open')) tip.classList.remove('is-open');
    for (const button of this.container.querySelectorAll('.health-mark')) button.setAttribute('aria-expanded', 'false');
  }

  /** @param {object|null} session the agent shown in the dock */
  update(session, now = Date.now()) {
    const marks = healthMarks(session, words, now);
    const kinds = marks.map((m) => m.kind).join();
    if (kinds !== this.kinds) { // rebuild only when the set of marks changes: focus and open tips survive text updates
      this.kinds = kinds;
      this.container.replaceChildren(...marks.map((m) => this.#item(m)));
    }
    marks.forEach((m, index) => {
      const item = this.container.children[index];
      item.querySelector('.health-short').textContent = m.short;
      item.querySelector('.health-value').textContent = m.value;
      item.querySelector('.health-tip').textContent = m.detail;
    });
    this.container.hidden = !marks.length;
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
