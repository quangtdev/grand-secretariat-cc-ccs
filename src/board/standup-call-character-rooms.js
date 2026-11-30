// The small room behind a standup-call character: a wall plus one of six backdrops. Pure string
// builders in the 160x120 viewBox. The head sits around x 42..74, so props live on the left edge
// and in the right-hand third (x >= 92); the laptop covers the lower right. Nothing here is
// animated except `.ch-sway` (plant leaves), which the stylesheet pauses with the other ambient loops.
//
// No lamp glows and no leaf is jade-green: yellow and green are status colours (Same Signal Rule).

const WOOD = 'oklch(0.5 0.04 55)';
const WOOD_LIGHT = 'oklch(0.62 0.04 55)';
const LEAF = 'oklch(0.58 0.05 135)';
const LEAF_DARK = 'oklch(0.48 0.05 140)';
const CREAM = 'oklch(0.95 0.012 90)';
const GLASS = 'oklch(0.86 0.045 235)';
const POT = 'oklch(0.5 0.03 260)';
// Muted cool spines for books and poster bars (none near glaze, jade or danger).
const SPINES = ['oklch(0.55 0.08 280)', 'oklch(0.7 0.06 235)', 'oklch(0.45 0.05 260)', 'oklch(0.75 0.06 340)', 'oklch(0.62 0.03 255)', 'oklch(0.85 0.02 90)'];

const rect = (x, y, w, h, fill, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;

/** A row of books standing on a shelf whose top edge is `base`. */
function books(x, base, widths) {
  let cursor = x;
  return widths.map((w, i) => {
    const h = 11 + ((i * 5) % 8);
    const out = rect(cursor, base - h, w, h, SPINES[i % SPINES.length], 0.8);
    cursor += w + 0.6;
    return out;
  }).join('');
}

/** A potted plant standing with its base centred on (cx, base). Leaves sway as one group. */
function plant(cx, base, scale = 1) {
  const leaves = [-38, -18, 0, 18, 38].map((deg, i) =>
    `<ellipse cx="${cx}" cy="${base - 13 * scale}" rx="${3.2 * scale}" ry="${11 * scale}" fill="${i % 2 ? LEAF : LEAF_DARK}" transform="rotate(${deg} ${cx} ${base - 4 * scale})"/>`).join('');
  return `<g class="ch-sway">${leaves}</g>`
    + `<path d="M${cx - 8 * scale} ${base - 8 * scale}h${16 * scale}l${-2.5 * scale} ${8 * scale}h${-11 * scale}z" fill="${POT}"/>`;
}

const BACKDROP_PARTS = {
  bookshelf: () => `${rect(98, 8, 52, 58, WOOD, 2)}${rect(100.5, 10.5, 47, 53, 'oklch(0.33 0.03 55)', 1)}`
    + `${rect(100.5, 29, 47, 2.5, WOOD_LIGHT)}${rect(100.5, 49, 47, 2.5, WOOD_LIGHT)}`
    + `${books(102, 29, [4, 5, 4, 6, 4, 5, 5, 4])}${books(102, 49, [5, 4, 6, 4, 5, 4, 6])}`
    + `${rect(106, 55, 14, 8, SPINES[3], 1)}${rect(124, 57, 16, 6, SPINES[1], 1)}`,

  'window-plant': () => `${rect(94, 10, 52, 46, CREAM, 3)}${rect(97, 13, 46, 40, GLASS, 1.5)}`
    + `<ellipse cx="112" cy="26" rx="10" ry="4" fill="#fff" opacity=".8"/><ellipse cx="120" cy="23" rx="7" ry="4" fill="#fff" opacity=".8"/>`
    + `${rect(119, 13, 2.4, 40, CREAM)}${rect(97, 31, 46, 2.4, CREAM)}${plant(24, 84)}`,

  picture: () => `${rect(96, 12, 46, 34, 'oklch(0.4 0.03 260)', 2)}${rect(99, 15, 40, 28, 'oklch(0.94 0.01 260)', 1)}`
    + `<path d="M99 43V33q9-8 17-1t23-3v14z" fill="oklch(0.7 0.05 250)"/><path d="M99 43V38q12-6 22 0t18-2v7z" fill="oklch(0.55 0.05 270)"/>`
    + `<circle cx="130" cy="23" r="4" fill="#fff"/>`
    + `${rect(10, 54, 30, 3, WOOD)}${plant(24, 54, 0.7)}${rect(30, 46, 6, 8, SPINES[0], 1)}`,

  blinds: () => `${rect(92, 8, 58, 56, CREAM, 3)}${rect(95, 11, 52, 50, GLASS, 1.5)}`
    + [0, 1, 2, 3, 4, 5].map((i) => rect(95, 12 + i * 6, 52, 3.4, 'oklch(0.94 0.01 260)', 1)).join('')
    + `<path d="M144 12v40" stroke="${WOOD_LIGHT}" stroke-width="1"/><circle cx="144" cy="54" r="1.6" fill="${WOOD_LIGHT}"/>`
    + `<path d="M24 0v15" stroke="oklch(0.4 0.02 260)" stroke-width="1.2"/><path d="M13 27a11 11 0 0 1 22 0z" fill="oklch(0.42 0.04 260)"/>`,

  'plant-wall': () => `<path d="M0 8Q40 20 80 10T160 8" fill="none" stroke="oklch(0.5 0.02 260)" stroke-width="1"/>`
    + [[16, 14, 0], [48, 17, 1], [88, 13, 2], [124, 15, 3]].map(([x, y, i]) =>
      `<path d="M${x} ${y - 3}l5 6l5 -6z" fill="${SPINES[(i + 1) % SPINES.length]}"/>`).join('')
    + `${rect(100, 34, 50, 3, WOOD)}${plant(122, 34, 0.8)}${plant(142, 34, 0.55)}`
    + `${rect(8, 48, 32, 3, WOOD)}${plant(22, 48, 0.8)}<path d="M33 48q4 10 1 18" stroke="${LEAF}" stroke-width="2" fill="none" stroke-linecap="round"/>`,

  lamp: () => `${rect(12, 14, 26, 34, CREAM, 1.5)}${rect(15, 18, 20, 4, SPINES[0])}${rect(15, 26, 20, 4, SPINES[1])}`
    + `<circle cx="25" cy="39" r="4" fill="${SPINES[3]}"/>`
    + `${rect(131, 30, 3, 52, 'oklch(0.4 0.02 260)')}<ellipse cx="132.5" cy="82" rx="9" ry="2.5" fill="oklch(0.4 0.02 260)"/>`
    + `<path d="M120 32l4-15h17l4 15z" fill="${CREAM}" stroke="oklch(0.75 0.02 90)" stroke-width="1"/>`,
};

/**
 * Wall, skirting and the seeded backdrop. `small` (guest tile) draws the bare wall only.
 * @param {{wall:string, backdrop:string}} appearance
 * @param {boolean} small
 * @returns {string}
 */
export function roomSvg(appearance, small) {
  const wall = `<rect width="160" height="120" fill="${appearance.wall}"/>`;
  if (small) return `<g class="ch-room">${wall}</g>`;
  const skirting = `<rect y="76" width="160" height="16" fill="#000" opacity=".06"/>`;
  return `<g class="ch-room">${wall}${skirting}${BACKDROP_PARTS[appearance.backdrop]()}</g>`;
}
