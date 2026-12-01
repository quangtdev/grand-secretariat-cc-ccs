// Opens a link clicked in an agent's terminal with the desktop's default browser.
// The app window runs in its own browser profile (see scripts/open-app.sh), where the user is
// signed in to nothing; a link opened by the page itself would land in that empty profile.
// Handing it to the desktop opens it where the user's everyday tabs and logins are.
import { spawn } from 'node:child_process';
import { TAILNET_HOST } from './config.js';

/** The link as a clean http(s) address, or null: nothing else is ever handed to the desktop. */
export function cleanLinkUrl(raw) {
  if (typeof raw !== 'string' || raw.length > 4000) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * True when the browser asking sits at this machine. A request that came through
 * `tailscale serve` is from another device: a browser opened here would be of no use to it.
 */
export function isCallerAtThisMachine(req, tailnetHost = TAILNET_HOST) {
  const headers = req.headers;
  return !((tailnetHost && headers.host === tailnetHost) || 'x-forwarded-for' in headers || 'tailscale-user-login' in headers);
}

/** Resolves true once the desktop's opener has started, false when there is none to run. */
export function openInDefaultBrowser(url) {
  return new Promise((resolve) => {
    // The address is one argument of a direct exec: no shell ever reads it.
    const opener = spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { detached: true, stdio: 'ignore' });
    opener.once('error', () => resolve(false));
    opener.once('spawn', () => { opener.unref(); resolve(true); });
  });
}
