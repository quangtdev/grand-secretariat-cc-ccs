// Inline markup of health marks for the compact surfaces (rail row, call tile, docket). The
// marks are plain spans, never buttons: the host is already a button. Their words are read by a
// screen reader (and shown beside the icon on a docket); the explaining sentences go in the
// host's `title`. Every dynamic piece is escaped.
import { ICONS, escapeHtml } from '../status-vocabulary.js';

/**
 * @param {{icon: string, short: string, value: string}[]} marks  from healthMarks() / compactMarks()
 * @param {{showShort?: boolean}} [options]  show the label next to the icon (docket) instead of hiding it from sight
 * @returns {string} '' when there are no marks
 */
export function marksInlineHtml(marks, { showShort = false } = {}) {
  return marks.map((m) => {
    const label = `<span class="${showShort ? 'health-short' : 'health-sr'}">${escapeHtml(m.short)}</span>`;
    return `<span class="health-item" data-kind="${escapeHtml(m.kind)}">${ICONS[m.icon]}${label}<span class="health-value">${escapeHtml(m.value)}</span></span>`;
  }).join('');
}

/** Sets a container's marks, touching the DOM only when the markup changed. Hidden while empty. */
export function setMarksInline(container, marks, options) {
  const html = marksInlineHtml(marks, options);
  if (container.dataset.marks !== html) {
    container.dataset.marks = html;
    container.innerHTML = html;
  }
  container.hidden = !marks.length;
}
