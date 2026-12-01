// Head of a standup-call character: ears, back hair, the head shape, front hair, and the
// headgear (hat, headphones, glasses, bun, sprout) drawn above the face. Pure string builders
// in the 160x120 room viewBox; the head is centred on (58, 43). Layer order is chosen by
// standup-call-character-svg.js: back -> head -> face -> gear.

const SHAPES = {
  round: { w: 32, h: 30, rx: 15 },
  'soft-square': { w: 32, h: 30, rx: 9 },
  egg: { w: 29, h: 34, rx: 14.5 },
};
const CX = 58;
const CY = 43;
const DARK = 'oklch(0.3 0.02 270)';
const LEAF = 'oklch(0.58 0.05 135)';

/** Box of the head: left/right edges, top/bottom. */
function boxOf(appearance) {
  const s = SHAPES[appearance.headShape] || SHAPES.round;
  return { ...s, x0: CX - s.w / 2, x1: CX + s.w / 2, y0: CY - s.h / 2, y1: CY + s.h / 2 };
}

const wearsHat = (a) => a.accessory === 'beanie' || a.accessory === 'cap';

/** Ears and hair that sit behind the head. */
export function headBackSvg(a) {
  const b = boxOf(a);
  const ears = `<circle cx="${b.x0 + 0.5}" cy="45" r="3.4" fill="${a.skin}"/><circle cx="${b.x1 - 0.5}" cy="45" r="3.4" fill="${a.skin}"/>`;
  let hair = '';
  if (a.hairStyle === 'long') hair = `<rect x="${b.x0 - 3.5}" y="${b.y0 + 1}" width="${b.w + 7}" height="${b.h + 12}" rx="15" fill="${a.hair}"/>`;
  if (a.hairStyle === 'curly') hair = [[b.x0 - 1, 40], [b.x1 + 1, 40], [b.x0 + 3, 33], [b.x1 - 3, 33]]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6.5" fill="${a.hair}"/>`).join('');
  return `<g class="ch-head-back">${hair}${ears}</g>`;
}

/** The head itself plus any hair that falls over the forehead. */
export function headSvg(a) {
  const b = boxOf(a);
  let front = '';
  if (!wearsHat(a)) {
    if (a.hairStyle === 'short' || a.hairStyle === 'long') {
      front = `<path d="M${b.x0 - 1.5} ${b.y0 + 14}Q${b.x0 - 3} ${b.y0 - 3} ${CX} ${b.y0 - 3}Q${b.x1 + 3} ${b.y0 - 3} ${b.x1 + 1.5} ${b.y0 + 14}`
        + `Q${b.x1 - 3} ${b.y0 + 5} ${CX + 2} ${b.y0 + 6}Q${b.x0 + 9} ${b.y0 + 5} ${b.x0 - 1.5} ${b.y0 + 14}z" fill="${a.hair}"/>`;
    } else if (a.hairStyle === 'curly') {
      front = [[0, 4], [8, 0], [16, -1], [24, 0], [32, 4]]
        .map(([dx, dy]) => `<circle cx="${b.x0 + dx}" cy="${b.y0 + 5 + dy}" r="6" fill="${a.hair}"/>`).join('');
    } else {
      front = `<path d="M${CX} ${b.y0 + 1}q-1-6 3-8q-5 0-3 8z" fill="${a.hair}" stroke="${a.hair}" stroke-width="2.5" stroke-linejoin="round"/>`;
    }
  }
  return `<g class="ch-head"><rect x="${b.x0}" y="${b.y0}" width="${b.w}" height="${b.h}" rx="${b.rx}" fill="${a.skin}"/>${front}</g>`;
}

/** Hat / phones / glasses / bun / sprout, drawn over the face layer. */
export function headgearSvg(a) {
  const b = boxOf(a);
  const dome = (top, fill) => `<path d="M${b.x0 - 1.5} ${b.y0 + 8}Q${b.x0 - 2} ${b.y0 - top} ${CX} ${b.y0 - top}Q${b.x1 + 2} ${b.y0 - top} ${b.x1 + 1.5} ${b.y0 + 8}z" fill="${fill}"/>`;
  switch (a.accessory) {
    case 'beanie':
      return `<g class="ch-gear">${dome(8, a.accent)}<rect x="${b.x0 - 2.5}" y="${b.y0 + 2}" width="${b.w + 5}" height="6.5" rx="3.2" fill="${DARK}" opacity=".28"/>`
        + `<rect x="${b.x0 - 2.5}" y="${b.y0 + 1.5}" width="${b.w + 5}" height="6.5" rx="3.2" fill="${a.accent}"/><circle cx="${CX}" cy="${b.y0 - 9}" r="4" fill="${a.accent}"/></g>`;
    case 'cap':
      return `<g class="ch-gear">${dome(6, a.accent)}<ellipse cx="${CX}" cy="${b.y0 + 8}" rx="${b.w / 2 + 3}" ry="3.2" fill="${DARK}" opacity=".35"/>`
        + `<ellipse cx="${CX}" cy="${b.y0 + 7.2}" rx="${b.w / 2 + 3}" ry="3.2" fill="${a.accent}"/><circle cx="${CX}" cy="${b.y0 - 6}" r="1.5" fill="${DARK}" opacity=".4"/></g>`;
    case 'headphones':
      return `<g class="ch-gear"><path d="M${b.x0 - 2} 45Q${b.x0 - 3} ${b.y0 - 7} ${CX} ${b.y0 - 7}Q${b.x1 + 3} ${b.y0 - 7} ${b.x1 + 2} 45" fill="none" stroke="${a.accent}" stroke-width="3.2" stroke-linecap="round"/>`
        + `<rect x="${b.x0 - 5.5}" y="39" width="6.5" height="13" rx="3.2" fill="${a.accent}" stroke="${DARK}" stroke-opacity=".5" stroke-width=".8"/>`
        + `<rect x="${b.x1 - 1}" y="39" width="6.5" height="13" rx="3.2" fill="${a.accent}" stroke="${DARK}" stroke-opacity=".5" stroke-width=".8"/>`
        + `<path d="M${b.x0 - 3} 52q2 8 12 8" fill="none" stroke="${DARK}" stroke-width="1.2" stroke-linecap="round"/><circle cx="${b.x0 + 10}" cy="60" r="1.8" fill="${DARK}"/></g>`;
    case 'glasses':
      return `<g class="ch-gear" fill="#fff" fill-opacity=".18" stroke="${DARK}" stroke-width="1.5"><circle cx="51" cy="43" r="5.8"/><circle cx="65" cy="43" r="5.8"/>`
        + `<path d="M56.8 42.500q1.2-1.2 2.4 0M45.2 42l-3 -1M70.8 42l3-1" fill="none" stroke-linecap="round"/></g>`;
    case 'bun':
      return `<g class="ch-gear"><circle cx="${CX}" cy="${b.y0 - 4}" r="7" fill="${a.hair}"/><path d="M${CX - 5} ${b.y0 - 2}q5 3 10 0" stroke="${a.accent}" stroke-width="2" fill="none" stroke-linecap="round"/></g>`;
    case 'sprout':
      return `<g class="ch-gear"><path d="M${CX} ${b.y0 + 1}Q${CX - 1} ${b.y0 - 6} ${CX + 1} ${b.y0 - 10}" fill="none" stroke="${DARK}" stroke-width="1.3" stroke-linecap="round"/>`
        + `<ellipse cx="${CX - 4}" cy="${b.y0 - 10}" rx="5" ry="2.6" fill="${LEAF}" transform="rotate(-25 ${CX - 4} ${b.y0 - 10})"/>`
        + `<ellipse cx="${CX + 5}" cy="${b.y0 - 12}" rx="5" ry="2.6" fill="${a.accent}" transform="rotate(25 ${CX + 5} ${b.y0 - 12})"/></g>`;
    default:
      return '';
  }
}
