// The standup call's small movements, all Web Animations so a newer one can interrupt an older:
// a tile or guest fades and scales in when it joins, out when it leaves, and a sent message
// flashes the tile and pings the laptop screen. Reduced motion keeps every one as a crossfade.
import { still } from './order-rail-docket-motion.js';

const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const SHRUNK = 'scale(0.92)';

/** Fades and scales `element` in. */
export function join(element) {
  const frames = still() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: SHRUNK }, { opacity: 1, transform: 'none' }];
  element.animate(frames, { duration: 240, easing: EASE_OUT });
}

/** Fades `element` out, then removes it (also when the animation is cancelled). */
export function leave(element, done = () => {}) {
  element.classList.add('is-leaving');
  const finish = () => { element.remove(); done(); };
  const frames = still() ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: SHRUNK }];
  const animation = element.animate(frames, { duration: 200, easing: 'ease-in', fill: 'forwards' });
  animation.addEventListener('finish', finish, { once: true });
  animation.addEventListener('cancel', finish, { once: true });
}

/** A message was sent to this agent: the picture brightens and its laptop screen pings. */
export function flash(tile) {
  const picture = tile.querySelector('.call-picture');
  if (!picture) return;
  picture.animate(still() ? [{ opacity: 0.6 }, { opacity: 1 }] : [{ filter: 'brightness(1.18)' }, { filter: 'none' }], { duration: 420, easing: 'ease-out' });
  const screen = tile.querySelector('.ch-screen');
  if (screen && !still()) screen.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' });
}
