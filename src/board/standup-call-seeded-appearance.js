// Seeded look of a standup-call character: one agent (or sub-agent) id always draws the same
// person in the same room. Pure and DOM-free; the SVG builders read these picks.
//
// Colour rule (DESIGN.md, The Same Signal Rule): glaze (yellow, hue ~82) means "a petition waits",
// jade (green, hue ~165) means "a report is in" and danger (hue ~28) means "failed". A body colour
// or a room colour must never be mistaken for them, so every BODY colour keeps clear of hue 60-110
// and 145-185 above chroma 0.06 (rose, orchid, violet, blues, slate, and a terracotta far duller
// than danger), and every ROOM tone is nearly neutral (chroma <= 0.035). Plant leaves are a grey-olive of chroma 0.05, deliberately duller than jade.
// Skin and hair are drawn from their own natural ranges and are not status-bearing surfaces.

/** @typedef {[number, number, number]} Oklch lightness, chroma, hue */

/** Garment colours: muted, cool. None has hue 60-110 or 145-185 above chroma 0.06. */
export const BODY_PALETTE = [
  [0.7, 0.09, 18], // coral rose
  [0.62, 0.12, 330], // orchid
  [0.56, 0.12, 298], // violet
  [0.74, 0.08, 275], // periwinkle
  [0.56, 0.11, 252], // cornflower
  [0.78, 0.07, 225], // sky
  [0.5, 0.025, 255], // slate
  [0.58, 0.085, 42], // terracotta
];

/** Hat bands, collars, headphones, book spines: calm and clear of every status colour. */
export const ACCENT_PALETTE = [
  [0.38, 0.06, 260], // navy
  [0.93, 0.02, 90], // cream
  [0.82, 0.06, 300], // lilac
  [0.34, 0.02, 280], // charcoal
  [0.85, 0.05, 235], // pale blue
  [0.8, 0.08, 350], // blush
];

const SKIN_PALETTE = [
  [0.88, 0.04, 65], [0.8, 0.07, 60], [0.7, 0.085, 55], [0.55, 0.07, 50], [0.4, 0.05, 45], [0.84, 0.05, 30],
];
const HAIR_PALETTE = [
  [0.25, 0.01, 280], [0.33, 0.04, 50], [0.42, 0.07, 40], [0.75, 0.01, 260], [0.38, 0.07, 330], [0.35, 0.05, 230],
];
/** Wall tones: nearly neutral, so a room never reads as a glaze or jade surface. */
const WALL_PALETTE = [
  [0.9, 0.02, 85], [0.88, 0.025, 230], [0.88, 0.03, 300], [0.9, 0.03, 10], [0.86, 0.01, 260], [0.84, 0.03, 250],
];
const MUG_PALETTE = [[0.7, 0.09, 350], [0.62, 0.1, 280], [0.93, 0.02, 90], [0.66, 0.08, 235], [0.4, 0.02, 270]];

export const ACCESSORIES = ['none', 'beanie', 'cap', 'headphones', 'glasses', 'bun', 'sprout'];
export const BACKDROPS = ['bookshelf', 'window-plant', 'picture', 'blinds', 'plant-wall', 'lamp'];
export const HAIR_STYLES = ['short', 'long', 'curly', 'tuft'];
export const HEAD_SHAPES = ['round', 'soft-square', 'egg'];

/** @param {Oklch} c @returns {string} CSS colour */
export const oklch = ([l, c, h]) => `oklch(${l} ${c} ${h})`;

/** 32-bit FNV-1a of the id. */
function hashOf(id) {
  let h = 0x811c9dc5;
  for (const char of String(id)) {
    h ^= char.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** Independent pick number `salt` out of `n`: the one hash is re-mixed (murmur finaliser) per pick. */
function pick(hash, salt, n) {
  let x = (hash ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) % n;
}

/**
 * Deterministic look for an agent id.
 * @param {string} id session or sub-agent id
 * @returns {{bodyIndex:number, body:string, accent:string, skin:string, hair:string, wall:string, mug:string,
 *   hairStyle:string, headShape:string, accessory:string, backdrop:string, phase:number}}
 */
export function appearanceOf(id) {
  const hash = hashOf(id);
  const bodyIndex = pick(hash, 0, BODY_PALETTE.length);
  return {
    bodyIndex,
    body: oklch(BODY_PALETTE[bodyIndex]),
    accent: oklch(ACCENT_PALETTE[pick(hash, 1, ACCENT_PALETTE.length)]),
    skin: oklch(SKIN_PALETTE[pick(hash, 2, SKIN_PALETTE.length)]),
    hair: oklch(HAIR_PALETTE[pick(hash, 3, HAIR_PALETTE.length)]),
    wall: oklch(WALL_PALETTE[pick(hash, 4, WALL_PALETTE.length)]),
    mug: oklch(MUG_PALETTE[pick(hash, 5, MUG_PALETTE.length)]),
    hairStyle: HAIR_STYLES[pick(hash, 6, HAIR_STYLES.length)],
    headShape: HEAD_SHAPES[pick(hash, 7, HEAD_SHAPES.length)],
    accessory: ACCESSORIES[pick(hash, 8, ACCESSORIES.length)],
    backdrop: BACKDROPS[pick(hash, 9, BACKDROPS.length)],
    // Negative animation delay in seconds (0 to -4.9) so tiles do not blink or sway in unison.
    phase: -pick(hash, 10, 50) / 10,
  };
}
