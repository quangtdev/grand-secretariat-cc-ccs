// Puts text on the clipboard, with two fallbacks. 1) navigator.clipboard (needs a secure context:
// 127.0.0.1, *.localhost and the https tailnet address all are). 2) execCommand('copy') on a
// temporary textarea. 3) a dialog with the text selected, for the user to copy by hand. The text
// only ever goes in through `value` / `textContent`, never as markup.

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
  heading.textContent = title;
  const area = document.createElement('textarea');
  area.className = 'recap-dialog-text';
  area.readOnly = true;
  area.value = text;
  area.setAttribute('aria-label', title);
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'button button-quiet';
  close.textContent = 'Close';
  close.addEventListener('click', () => dialog.close());
  dialog.append(heading, area, close);
  dialog.addEventListener('close', () => { dialog.remove(); if (returnTo?.isConnected) returnTo.focus(); });
  document.body.append(dialog);
  dialog.showModal();
  area.focus();
  area.select();
}

/**
 * @param {string} text
 * @param {{title?: string, returnTo?: HTMLElement}} [options]  title of the fallback dialog; the element to refocus after it
 * @returns {Promise<'copied'|'shown'>} 'shown': the browser refused, the text is in a dialog to copy by hand
 */
export async function copyText(text, { title = 'Copy this text', returnTo } = {}) {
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
