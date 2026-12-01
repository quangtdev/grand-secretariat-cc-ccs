// Arms and hands of a standup-call character, one variant group per pose family. Shoulders sit
// at (42,70) and (74,70); the desk edge is y 92 and the laptop base starts at x 86. Arms are
// drawn after the desk so hands lie on top of it. Pure string builders.

import { poseGroup } from './standup-call-character-expressions.js';

/** A stubby sleeve: a soft shadow stroke under the body-coloured stroke keeps it apart from the torso. */
const sleeve = (d, body, extra = '') =>
  `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="10.4" stroke-linecap="round" ${extra}/>`
  + `<path d="${d}" fill="none" stroke="${body}" stroke-width="8.4" stroke-linecap="round" ${extra}/>`;

const hand = (x, y, skin, cls = '', r = 3.7) => `<circle class="${cls}" cx="${x}" cy="${y}" r="${r}" fill="${skin}"/>`;

/** @param {{body:string, skin:string}} a */
export function armsSvg(a) {
  const { body, skin } = a;
  const left = poseGroup(['starting', 'idle', 'asking', 'parked', 'done'], sleeve('M42 70Q35 83 47 90', body) + hand(48, 90.5, skin));
  const right = poseGroup(['starting', 'idle', 'parked'], sleeve('M74 70Q81 83 69 90', body) + hand(68, 90.5, skin));

  // working: both arms reach the laptop base; the two hands tap in turn (CSS, posture only)
  const typing = poseGroup(['working'],
    sleeve('M48 70Q56 91 88 94', body) + sleeve('M80 72Q87 93 103 94', body)
    + hand(90, 93.3, skin, 'ch-hand ch-hand-a') + hand(104, 93.3, skin, 'ch-hand ch-hand-b'));

  // asking: right arm straight up beside the head, open palm; lifts once from the shoulder, then holds
  const raised = poseGroup(['asking'],
    `<g class="ch-raise">${sleeve('M74 70Q90 62 87 36', body)}`
    + `<g stroke="${skin}" stroke-width="2.7" stroke-linecap="round" fill="none"><path d="M84.5 28L84 22.500M87 27L87 21M89.5 28L90.2 22.800M82.8 31L79.6 29"/></g>`
    + `${hand(87, 31, skin, '', 4.6)}</g>`);

  // done: right arm bent up, fist with the thumb straight up
  const thumb = poseGroup(['done'],
    sleeve('M74 70Q91 73 89 60', body)
    + `<rect x="84" y="49.5" width="11" height="10" rx="4.2" fill="${skin}"/>`
    + `<path d="M84.800 54.500h9.400M85 57.300h9" stroke="#000" stroke-opacity=".18" stroke-width=".9" stroke-linecap="round"/>`
    + `<rect x="85.500" y="42" width="4.600" height="9" rx="2.300" fill="${skin}" transform="rotate(-12 87.800 50)"/>`);

  return `<g class="ch-arms">${left}${right}${typing}${raised}${thumb}</g>`;
}
