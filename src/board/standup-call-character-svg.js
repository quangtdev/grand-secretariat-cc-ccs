// Assembles the animated standup-call character: a seeded person at a desk in a small room.
// The SVG is built ONCE per agent with every pose variant inside it; the tile only flips
// `data-pose` on an ancestor and standup-call-characters.css shows/animates the matching parts.
// Nothing from the feed (names, tasks, questions) ever enters the markup: only palette constants
// derived from the id hash, so the string is safe to hand to the parser.
//
//   full  : viewBox 160x120 (4:3 tile), room + chair + person + desk + laptop + arms + props
//   small : viewBox 80x80 for guest (sub-agent) tiles, head and shoulders on a bare wall

import { roomSvg } from './standup-call-character-rooms.js';
import { headBackSvg, headSvg, headgearSvg } from './standup-call-character-head.js';
import { faceSvg, poseGroup, POSES } from './standup-call-character-expressions.js';
import { armsSvg } from './standup-call-character-limbs.js';
import { chairSvg, torsoSvg, deskSvg, propsSvg } from './standup-call-character-props.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const SEATED = POSES.filter((pose) => pose !== 'exited');

/** The person: hidden in the "exited" pose, which leaves the empty chair. */
const personSvg = (a) => poseGroup(SEATED,
  `<g class="ch-lean">${headBackSvg(a)}${torsoSvg(a)}${headSvg(a)}${faceSvg()}${headgearSvg(a)}</g>`, 'ch-person');

/**
 * @param {ReturnType<import('./standup-call-seeded-appearance.js').appearanceOf>} appearance
 * @param {{small?: boolean}} [options] small: guest variant for sub-agent tiles
 * @returns {string} an `<svg>` string built from constants only
 */
export function characterSvg(appearance, { small = false } = {}) {
  const head = `<svg xmlns="${SVG_NS}" class="ch${small ? ' ch-small' : ''}" aria-hidden="true" focusable="false" style="--ch-phase:${appearance.phase}s"`;
  if (small) {
    // Head and shoulders: the full scene scaled so the head fills the 80x80 square.
    return `${head} viewBox="0 0 80 80"><g transform="translate(-35.4 -21.9) scale(1.3)">`
      + `${roomSvg(appearance, true)}${chairSvg()}${personSvg(appearance)}${propsSvg(true)}</g></svg>`;
  }
  return `${head} viewBox="0 0 160 120">${roomSvg(appearance, false)}${chairSvg()}${personSvg(appearance)}`
    + `${deskSvg(appearance)}${armsSvg(appearance)}${propsSvg()}</svg>`;
}

/**
 * Parses the (constant-only) markup into an element ready to append; DOM needed at call time only.
 * @returns {SVGSVGElement}
 */
export function characterElement(appearance, options, doc = document) {
  const parsed = new DOMParser().parseFromString(characterSvg(appearance, options), 'image/svg+xml');
  if (parsed.querySelector('parsererror')) throw new Error('standup-call character markup is not valid SVG');
  return doc.importNode(parsed.documentElement, true);
}
