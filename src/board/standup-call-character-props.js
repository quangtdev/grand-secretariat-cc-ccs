// Furniture and pose props of a standup-call character: chair, desk, laptop (one screen per
// pose family), mug, the petition bubble, the parked bubble and the camera-off badge.
// Status-coloured parts (glaze bubble, jade card) carry a class; the stylesheet colours them from
// the shared tokens, so they always match the rest of the app (Same Signal Rule).

import { poseGroup } from './standup-call-character-expressions.js';

const INK = 'oklch(0.27 0.03 300)';
const LINE = 'oklch(0.6 0.04 255)';

export const chairSvg = () =>
  '<g class="ch-chair"><rect x="35" y="54" width="46" height="48" rx="17" fill="oklch(0.42 0.03 260)"/>'
  + '<rect x="39" y="58" width="38" height="40" rx="14" fill="oklch(0.5 0.03 260)"/></g>';

/** The torso: a pebble in the seeded body colour with a collar in the accent colour. */
export const torsoSvg = (a) =>
  `<g class="ch-torso"><rect x="42" y="60" width="32" height="46" rx="15" fill="${a.body}"/>`
  + '<ellipse cx="51" cy="68" rx="5.5" ry="3.2" fill="#fff" opacity=".16"/>'
  + `<rect x="54" y="57" width="8" height="6" fill="${a.skin}"/><path d="M50 61q8 8 16 0" fill="none" stroke="${a.accent}" stroke-width="2.6" stroke-linecap="round"/></g>`;

const screen = (poses, bg, inner) => poseGroup(poses, `<rect x="90.5" y="68.5" width="43" height="21" rx="1.6" fill="${bg}"/>${inner}`);

const line = (x, y, w) => `<rect x="${x}" y="${y}" width="${w}" height="2.2" rx="1.1" fill="${LINE}"/>`;

/** Desk, laptop and mug. The laptop screen faces the viewer (a cartoon liberty that keeps every state readable). */
export function deskSvg(a) {
  const laptopOpen = poseGroup(['starting', 'idle', 'working', 'asking', 'parked', 'done'],
    '<rect x="88" y="66" width="48" height="26" rx="3.2" fill="oklch(0.27 0.02 260)"/>'
    + `<g class="ch-screen">${
      screen(['idle', 'parked'], 'oklch(0.38 0.03 255)', '<rect x="105" y="78" width="14" height="2.2" rx="1.1" fill="oklch(0.58 0.03 255)"/>')
      + screen(['starting'], 'oklch(0.38 0.03 255)', '<path d="M112 73.500a5.5 5.5 0 1 1-5.5 5.5" fill="none" stroke="oklch(0.82 0.02 250)" stroke-width="1.7" stroke-linecap="round"/>')
      + screen(['working', 'asking'], 'oklch(0.94 0.015 245)', `${line(94, 72, 20)}${line(98, 76.5, 28)}${line(98, 81, 16)}${line(94, 85.5, 24)}<rect class="ch-cursor" x="119" y="85" width="2" height="3.6" fill="${INK}"/>`)
      + screen(['done'], 'oklch(0.95 0.015 245)', '<rect class="ch-jade" x="98" y="72" width="28" height="14" rx="3"/><path class="ch-jade-ink" d="m107 79.5 3 3 6.5-6.5" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>')
    }</g>`);
  const laptopClosed = poseGroup(['exited'], '<rect x="86" y="88" width="52" height="4" rx="2" fill="oklch(0.34 0.02 260)"/>');
  return '<g class="ch-desk"><rect y="92" width="160" height="28" fill="oklch(0.52 0.045 55)"/>'
    + '<rect y="92" width="160" height="3" fill="oklch(0.62 0.045 55)"/><rect y="95" width="160" height="2" fill="#000" opacity=".1"/>'
    + `<g class="ch-laptop">${laptopOpen}${laptopClosed}<rect x="84" y="91" width="56" height="4.5" rx="2.2" fill="oklch(0.8 0.01 250)"/></g>`
    + `<g class="ch-mug"><path d="M31 85.500q5 .5 .5 6" fill="none" stroke="${a.mug}" stroke-width="1.8"/><rect x="21" y="83" width="11" height="10" rx="2.4" fill="${a.mug}"/></g></g>`;
}

/** Petition bubble (asking, glaze), quiet bubble (parked) and the camera-off badge (exited). */
export function propsSvg(small = false) {
  const ask = poseGroup(['asking'],
    '<path class="ch-glaze" d="M30.5 33l10 6.5-1.5-11z" stroke-width="1.2" stroke-linejoin="round"/>'
    + '<circle class="ch-glaze" cx="24" cy="25" r="13" stroke-width="1.2"/>'
    + '<path class="ch-glaze-ink" d="M19.8 21.500a4.2 4.2 0 1 1 6.2 3.700c-1.4.8-2 1.6-2 3.2" fill="none" stroke-width="2.2" stroke-linecap="round"/>'
    + '<circle class="ch-glaze-ink-fill" cx="24" cy="32" r="1.5"/>', 'ch-bubble');
  const parked = poseGroup(['parked'],
    '<path d="M31 35l8 4.5-1-9z" fill="oklch(0.96 0.01 90)" stroke="oklch(0.6 0.02 260)" stroke-width="1"/>'
    + '<circle cx="25" cy="29" r="10" fill="oklch(0.96 0.01 90)" stroke="oklch(0.6 0.02 260)" stroke-width="1"/>'
    + '<g fill="oklch(0.5 0.02 260)"><circle cx="20.5" cy="29" r="1.6"/><circle cx="25" cy="29" r="1.6"/><circle cx="29.5" cy="29" r="1.6"/></g>');
  // exited: the room dims and a camera-with-slash badge sits on the empty chair
  const away = poseGroup(['exited'],
    '<rect class="ch-veil" width="160" height="120" fill="oklch(0.2 0.02 270)" opacity=".34"/>'
    + '<circle cx="58" cy="66" r="14" fill="oklch(0.27 0.02 260)"/>'
    + '<path d="M50.5 61.500h10.500a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H50.500a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2zM63 66l5-3v8l-5-3" fill="#fff" opacity=".92"/>'
    + '<path d="M46.5 74.500l22-17" stroke="oklch(0.27 0.02 260)" stroke-width="4.5" stroke-linecap="round"/><path d="M46.5 74.500l22-17" stroke="#fff" stroke-width="2" stroke-linecap="round"/>');
  return `<g class="ch-props">${small ? '' : ask + parked}${away}</g>`;
}
