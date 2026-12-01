// The dock header's "Copy as Markdown" button: copies today's recap of the agent shown in the dock.
// Reads the day's annals (the same data as the annals panel), builds the Markdown in
// session-recap-markdown.js and copies it. Feedback: the button's tip says "Copied" for two
// seconds and the dock's status line (role="status") says it too.
import { fetchAnnals } from '../api-client.js';
import { words } from '../worlds/world-vocabulary.js';
import { copyTextLater } from './copy-text-to-clipboard.js';
import { scribeRecap } from './session-recap-markdown.js';
import { dayLabel } from './court-annals-text.js';

const FEEDBACK_MS = 2000;

class NothingToRecap extends Error {}

/** Today's recap of agent `id`, as a promise (the copy starts before it is known). */
async function todaysRecap(id) {
  const data = await fetchAnnals();
  // The server answers with the latest earlier day while today is empty: that is not today's recap.
  const scribe = data.day === data.today ? data.scribes.find((s) => s.id === id) : null;
  if (!scribe) throw new NothingToRecap();
  return scribeRecap(scribe, dayLabel(data.day, data.today));
}

/**
 * @param {HTMLButtonElement} button
 * @param {() => {id: string, ticket: string}|null} currentAgent  the agent the dock shows right now
 * @param {() => HTMLElement|null} noteElement  the dock's status line
 */
export function wireDockRecap(button, currentAgent, noteElement) {
  const label = () => words.recapCopyToday;
  const setLabel = (text) => { button.title = text; button.setAttribute('aria-label', text); };
  setLabel(label());
  let resetTimer = 0;
  let busy = false; // not `disabled`: that would drop the keyboard focus
  // One feedback at a time: a new one replaces the last and its timer, whatever it said.
  const feedback = (note, buttonText = label()) => {
    clearTimeout(resetTimer);
    const line = noteElement();
    if (line) line.textContent = note;
    setLabel(buttonText);
    if (note) resetTimer = setTimeout(() => { setLabel(label()); const l = noteElement(); if (l) l.textContent = ''; }, FEEDBACK_MS);
  };

  button.addEventListener('click', async () => {
    const agent = currentAgent();
    if (!agent || busy) return;
    busy = true;
    feedback('');
    try {
      // Started inside the click: Safari writes the clipboard only within the user's gesture.
      const result = await copyTextLater(todaysRecap(agent.id), { title: words.recapCopy, returnTo: button });
      if (result === 'copied') feedback(words.recapCopied, words.recapCopied);
    } catch (err) {
      feedback(err instanceof NothingToRecap ? words.recapEmpty : `${words.recapFailed}: ${err.message}`);
    } finally {
      busy = false;
    }
  });
}
