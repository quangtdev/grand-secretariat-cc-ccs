// Pose vocabulary and faces of a standup-call character. Everything for every pose is drawn
// once, each variant in a `<g class="pz pz-<pose> ...">`; the stylesheet shows only the groups
// that match `data-pose` on an ancestor. A status change therefore flips one attribute and
// rebuilds nothing. Pure, DOM-free string builders.

export const POSES = ['starting', 'idle', 'working', 'asking', 'parked', 'done', 'exited'];

/**
 * Pose of a session. "Parked" is an asking or done session the user deferred: it still waits,
 * but quietly, so it draws as a calm figure (arm down, neutral bubble) instead of a petition.
 * @param {{status?: string, deferred?: boolean}} session
 * @returns {'starting'|'idle'|'working'|'asking'|'parked'|'done'|'exited'}
 */
export function poseOf(session) {
  const status = POSES.includes(session?.status) && session.status !== 'parked' ? session.status : 'starting';
  if (session?.deferred && (status === 'asking' || status === 'done')) return 'parked';
  return status;
}

/** Wrap markup in a variant group visible in the listed poses. */
export const poseGroup = (poses, markup, extra = '') =>
  `<g class="pz ${poses.map((p) => `pz-${p}`).join(' ')}${extra ? ` ${extra}` : ''}">${markup}</g>`;

const EYE = 'oklch(0.27 0.03 300)';
const BROW = 'oklch(0.32 0.03 50)';
const stroke = (d, width = 1.7, color = EYE) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** Two big round eyes with a highlight each, centred on x 51 and 65. */
const openEyes = (dx = 0, dy = 0) => [51, 65].map((x) =>
  `<g transform="translate(${dx} ${dy})"><ellipse cx="${x}" cy="43" rx="3.5" ry="4.3" fill="${EYE}"/><circle cx="${x - 1.1}" cy="41.3" r="1.2" fill="#fff"/></g>`).join('');

/** Eyes, brows, mouth and cheeks for every pose, in head coordinates around (58, 43). */
export function faceSvg() {
  const eyes = poseGroup(['idle', 'asking', 'parked'], `<g class="ch-eyes">${openEyes()}</g>`)
    // working: looking down-right at the laptop
    + poseGroup(['working'], `<g class="ch-eyes">${openEyes(1.8, 1.8)}</g>`)
    // starting: eyes closed in soft arcs, "connecting"
    + poseGroup(['starting'], stroke('M47.5 43q3.5 3.4 7 0M61.5 43q3.5 3.4 7 0', 1.8))
    // done: happy ^ ^ arcs
    + poseGroup(['done'], stroke('M47.5 44.500q3.5-4.6 7 0M61.5 44.500q3.5-4.6 7 0', 1.9));

  const brows = poseGroup(['idle', 'starting', 'parked'], stroke('M47.5 37.200q3.5-1.5 7 0M61.5 37.200q3.5-1.5 7 0', 1.4, BROW))
    + poseGroup(['working'], stroke('M47.5 38.400l7-1.600M61.5 36.800l7 1.6', 1.5, BROW))
    + poseGroup(['asking'], stroke('M47 34.300q3.6-3 7.6-.6M61.4 33.700q4 -2.4 7.6.6', 1.5, BROW));

  const mouth = poseGroup(['idle'], stroke('M54.5 50.200q3.5 3.2 7 0', 1.7))
    + poseGroup(['starting'], stroke('M55.5 51q2.5 2 5 0', 1.7))
    + poseGroup(['working'], stroke('M55.5 51.600h5', 1.7))
    + poseGroup(['parked'], stroke('M55 51.600h6', 1.7))
    + poseGroup(['asking'], `<ellipse cx="58" cy="52" rx="2.4" ry="3.1" fill="${EYE}"/>`)
    + poseGroup(['done'], `<path d="M52.5 49.300h11q-.8 7.2-5.5 7.200t-5.5-7.200z" fill="${EYE}"/><path d="M55 49.300h6v1.900h-6z" fill="#fff"/>`);

  const cheeks = '<ellipse cx="47" cy="49.5" rx="2.9" ry="1.8" fill="oklch(0.75 0.09 15)" opacity=".38"/>'
    + '<ellipse cx="69" cy="49.5" rx="2.9" ry="1.8" fill="oklch(0.75 0.09 15)" opacity=".38"/>';

  return `<g class="ch-face">${cheeks}${eyes}${brows}${mouth}</g>`;
}
