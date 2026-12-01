// The order rail's station bookkeeping: which station a session stands at, the grouping of a
// session list by station, and the station heads (count, glaze when someone asks, oldest wait).
import { formatElapsed, waitsAtThrone } from '../status-vocabulary.js';

// A docket the user parked (sent back to its desk, `deferred`) waits on Standing by, still printed
// with its status, until it is called back to the pass.
export const stationOf = (session) => {
  if (waitsAtThrone(session)) return 'pass';
  return session.status === 'idle' || session.deferred ? 'ready' : 'line';
};

/** Sessions grouped by station, keeping their order. */
export function groups(list) {
  const order = { pass: [], line: [], ready: [] };
  for (const session of list) order[stationOf(session)].push(session);
  return order;
}

/**
 * Station heads: the count, and the oldest wait like the guide words of a page.
 * @param {HTMLElement} board
 * @param {{id: string}[]} stations
 * @param {Record<string, object[]>} order  sessions per station id
 * @param {{oldest: string}} boardWords
 */
export function updateHeads(board, stations, order, boardWords) {
  for (const station of stations) {
    const group = order[station.id];
    const head = board.querySelector(`[data-station="${station.id}"] .station-head`);
    head.querySelector('.station-count').textContent = group.length;
    head.classList.toggle('has-waiting', group.some((s) => s.status === 'asking' && !s.deferred)); // glaze only when someone asks
    const oldest = group.length ? Math.min(...group.map((s) => s.statusSince)) : 0;
    head.querySelector('.station-guide').textContent = group.length ? `${boardWords.oldest} ${formatElapsed(oldest)}` : '';
  }
}
