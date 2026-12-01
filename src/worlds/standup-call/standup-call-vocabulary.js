// The Sync Room's words: a video call. Every agent is a teammate on camera, sub-agents are guests
// who dropped in, the user is the one running the call. Same keys as hue-court/hue-court-vocabulary.js;
// status colours and meanings are unchanged (DESIGN.md, The Same Signal Rule): only the words differ.
import { counted } from '../world-vocabulary.js';

/** @type {import('../world-audio-and-vocabulary-contract.js').WorldVocabulary} */
export const standupCallVocabulary = {
  appName: 'Sync Room',
  agent: { one: 'teammate', many: 'teammates' },
  helper: { one: 'guest', many: 'guests' },
  status: {
    starting: 'Joining',
    idle: 'Listening',
    working: 'Heads down',
    asking: 'Hand raised',
    done: 'Has an update',
    exited: 'Could not join',
  },
  icons: { working: 'laptop', asking: 'hand', done: 'check', idle: 'wait' },
  helperIcon: 'guest',

  railLabel: 'Call roster',
  stageLabel: 'The call: every tile is one agent session',
  hintFlat: 'Click a tile to share its terminal.',
  hintOrbit: 'Click a tile to share its terminal.',
  railHide: 'Hide the roster',
  railShow: 'Show the roster',

  tallyEmpty: 'The call is empty.',
  tally: (count, waiting) => {
    const total = counted(standupCallVocabulary.agent, count);
    return waiting ? `${total}, ${waiting} with a hand up` : `${total}, none waiting on you`;
  },
  groupWaiting: 'Hands raised',
  groupWorking: 'Heads down',
  rosterEmpty: 'Invite a teammate to start the call. Each one is a Claude Code session working in a repository of yours.',

  summonAction: 'Invite a teammate',
  summonLead: 'Starts a Claude Code session in the repository you pick.',
  summonSubmit: 'Invite',
  summonBusy: 'Inviting',
  summonFailed: (reason) => `The invitation failed: ${reason}`,
  ticketHint: 'Shown under the name on the tile. Left empty, the repository name is used.',

  historyTitle: 'History: bring back a teammate who left',
  historyLead: 'Teammates who left the call. Bring one back to resume its conversation.',
  historyEmpty: 'No one has left yet. A teammate you remove after it has worked appears here, ready to rejoin.',
  historyLeft: 'left the call',
  recall: 'Invite back',
  recalling: 'Inviting back',

  tabsLabel: 'Teammates',
  shortcutHint: 'Alt+↓ / Alt+↑ switch teammate · Alt+W next raised hand · Alt+` stop or resume sharing',
  renameTitle: 'Rename this teammate',
  renameLabel: 'Name on the tile',
  sessionEnded: 'This teammate has left the call. Its session ended.',
  dismiss: 'Remove from call',
  dismissConfirm: 'End this session?',
  deferAction: 'Lower their hand', // send a waiting agent back to its tile, still waiting (ui/deferred-petitions.js)
  recallToRuler: 'Raise it again', // and bring it up again
  deferredNote: 'Hand lowered', // shown beside it while it waits there
  helpersTitle: 'Guests (sub-agents) in the call',
  inkWord: 'context', // "~62% context": context used by a teammate
  inkLowWord: 'context full', // from 85%: the wording changes, never the colour
  inkLabel: 'Context', // lead of the tooltip with absolute tokens
  markLongStep: 'long step', // health marks: short labels of possible trouble (ui/health-mark-text.js), never status words
  markQuiet: 'frozen?',
  markRepeat: 'on repeat',
  markFailures: 'failed',
  recapCopy: 'Copy as Markdown', // the recap buttons (ui/session-recap-markdown.js); the Markdown itself is plain English
  recapCopyDay: "Copy today's notes",
  recapCopied: 'Copied',
  recapEmpty: 'Nothing recorded for this teammate today.',
  recapCopyToday: 'Copy as Markdown (today)',
  recapFailed: 'Could not copy the recap',
  recapClose: 'Close',
  annalsTitle: 'Meeting notes',
  annalsTip: 'Meeting notes: what every teammate did, day by day',
  annalsLead: 'What every teammate was asked, changed and committed on this day, those who left included.',
  annalsEmpty: 'Nothing was noted on this day.',
  helperFallback: 'Guest',
  delegating: (task) => `Bringing in a guest: ${task}`.trim(),
  helpersOut: (count) => `${counted(standupCallVocabulary.helper, count)} in the call.`,

  saverOn: 'Power saver is on: everyone sits still',
  restartWarn: (busy) => `${counted({ one: 'busy teammate', many: 'busy teammates' }, busy)} will be cut off mid-task. `,
  restartNote: 'Every teammate comes back with its conversation.',
};

/** The board's own words: the meeting header, tile roles, the shared-screen controls and the empty call. */
export const standupCallBoardWords = {
  you: 'You',
  roleLead: 'lead',
  roleGuest: 'guest',
  roleYou: 'you',
  yourTurn: 'Your turn',
  nobodyWaiting: 'Nobody is waiting on you',
  updatesWaiting: 'updates waiting', // after a count of two or more
  updateWaiting: 'update waiting', // after a count of one
  waitingOnYou: 'waiting on you', // after a count: "3 waiting on you"
  inCall: 'in the call',
  sharing: 'Sharing screen',
  stopSharing: 'Stop sharing',
  emptyCall: 'Nobody is on the call yet.',
  moreGuests: 'more',
};
