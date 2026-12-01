// The dock header's "Copy as Markdown" button: copies today's recap of the agent shown in the dock.
// Reads the day's annals (the same data as the annals panel), builds the Markdown in
// session-recap-markdown.js and copies it. Feedback: the button's tip says "Copied" for two
// seconds and the dock's status line (role="status") says it too.
import { fetchAnnals } from '../api-client.js';
import { words } from '../worlds/world-vocabulary.js';
import { copyText } from './copy-text-to-clipboard.js';
import { scribeRecap } from './session-recap-markdown.js';
import { dayLabel } from './court-annals-text.js';

const FEEDBACK_MS = 2000;

/**
 * @param {HTMLButtonElement} button
 * @param {() => {id: string, ticket: string}|null} currentAgent  the agent the dock shows right now
 * @param {() => HTMLElement|null} noteElement  the dock's status line
 */
export function wireDockRecap(button, currentAgent, noteElement) {
  const label = `${words.recapCopy} (today)`;
  button.title = label;
  button.setAttribute('aria-label', label);
  let resetTimer = 0;
  const say = (text) => { const note = noteElement(); if (note) note.textContent = text; };

  button.addEventListener('click', async () => {
    const agent = currentAgent();
    if (!agent || button.disabled) return;
    button.disabled = true;
    try {
      const data = await fetchAnnals();
      // The server answers with the latest earlier day while today is empty: that is not today's recap.
      const scribe = data.day === data.today ? data.scribes.find((s) => s.id === agent.id) : null;
      if (!scribe) { say(words.recapEmpty); return; }
      const result = await copyText(scribeRecap(scribe, dayLabel(data.day, data.today)), { title: words.recapCopy, returnTo: button });
      if (result === 'copied') {
        say(words.recapCopied);
        button.title = words.recapCopied;
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => { button.title = label; say(''); }, FEEDBACK_MS);
      }
    } catch (err) {
      say(`Could not copy the recap: ${err.message}`);
    } finally {
      button.disabled = false;
    }
  });
}
