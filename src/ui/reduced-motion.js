// One shared reading of prefers-reduced-motion, so every module that animates (the order rail,
// the standup call, the dock popup) asks the same query without importing another world's chunk.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/** True when movement should be cut down to crossfades. */
export const still = () => reducedMotion.matches;
