// The Sync Room: a video call instead of a court. Every agent is a teammate on camera in a
// tile; sub-agents join as guests. A board pack draws no scene (kind 'board',
// ../world-pack-contract.js): it brings words and sound, and names its driver (`loadBoard`),
// board/standup-call-board.js. Sound borrows the office's synthesized instruments, rescored
// for a call: a join chime, a ping when a hand goes up, a soft whoosh when a message is sent.
import { officeAudio } from '../office/office-audio-cues.js';
import { standupCallBoardWords, standupCallVocabulary } from './standup-call-vocabulary.js';

const cues = {
  ...officeAudio.cues, // petition (hand raised), report (has an update), failed, depart, chirp and desk stay the office's
  call: (play, t) => play.ding(t, 1046, 0.1), // invite pressed
  summon: (play, t) => { play.ding(t, 988); play.ding(t + 0.12, 1318); }, // a teammate joined: the join chime
  muster: (play, t) => play.ding(t, 1568, 0.07), // a guest joined
  disband: (play, t) => play.chime(t, 659, 0.08), // a guest left
  edict: (play, t) => play.whoosh(t, 0.08), // a message was sent
};

/** @type {import('../world-pack-contract.js').BoardWorldPack} */
export const world = {
  kind: 'board',
  id: 'standup-call',
  label: 'Standup call',
  audio: { ...officeAudio, cues },
  vocabulary: standupCallVocabulary,
  board: standupCallBoardWords,
  loadBoard: () => import('../../board/standup-call-board.js').then((m) => m.createStandupCallBoard),
};

export default world;
