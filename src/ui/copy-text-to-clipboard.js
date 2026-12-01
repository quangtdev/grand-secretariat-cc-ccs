// Puts text on the clipboard, with two fallbacks. 1) navigator.clipboard (needs a secure context:
// 127.0.0.1, *.localhost and the https tailnet address all are). 2) execCommand('copy') on a
// temporary textarea. 3) a dialog with the text selected, for the user to copy by hand. The text
// only ever goes in through `value` / `textContent`, never as markup. Safari only lets the clipboard
// be written inside the user's gesture: copyTextLater() starts the write at once with a promised text.
import { words } from '../worlds/world-vocabulary.js';

/** Legacy copy through a hidden textarea; true when the browser said it copied. */
function copyWithSelection(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  document.body.append(area);
  const restore = document.activeElement;
  try {
    area.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
    restore?.focus?.({ preventScroll: true });
  }
}

/** A modal with the text pre-selected and a Close button; focus goes back to `returnTo` when it closes. */
function showTextDialog(text, title, returnTo) {
  const dialog = document.createElement('dialog');
  dialog.className = 'recap-dialog';
  const heading = document.createElement('h2');
  heading.id = 'recap-dialog-title';
  heading.textContent = title;
  dialog.setAttribute('aria-labelledby', heading.id);
  const area = document.createElement('textarea');
  area.className = 'recap-dialog-text';
  area.readOnly = true;
  area.value = text;
  area.setAttribute('aria-label', title);
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'button button-quiet';
  close.textContent = words.recapClose;
  close.addEventListener('click', () => dialog.close());
  dialog.append(heading, area, close);
  dialog.addEventListener('close', () => { dialog.remove(); if (returnTo?.isConnected) returnTo.focus(); });
  document.body.append(dialog);
  dialog.showModal();
  area.focus();
  area.select();
}

/** The ways that need no gesture-bound call: writeText, then the textarea, then the dialog. */
export async function copyText(text, { title = words.recapCopy, returnTo } = {}) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return 'copied';
    }
  } catch { /* denied or not a secure context: try the next way */ }
  if (copyWithSelection(text)) return 'copied';
  showTextDialog(text, title, returnTo);
  return 'shown';
}

/**
 * Like copyText for a text that takes a moment to build (a fetch). Call it straight from the click
 * handler: where ClipboardItem exists the write starts now with the pending text, which keeps the
 * user's gesture; otherwise (or if that write is refused) it waits for the text and falls back to copyText.
 * @param {Promise<string>} textPromise  rejects when there is nothing to copy: that rejection is passed on
 * @param {{title?: string, returnTo?: HTMLElement}} [options]  title of the fallback dialog; the element to refocus after it
 * @returns {Promise<'copied'|'shown'>} 'shown': the browser refused, the text is in a dialog to copy by hand
 */
export async function copyTextLater(textPromise, options) {
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      const blob = textPromise.then((text) => new Blob([text], { type: 'text/plain' }));
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
      return 'copied';
    } catch { /* refused, or the text failed (then the await below throws it): try the plain ways */ }
  }
  return copyText(await textPromise, options);
}
