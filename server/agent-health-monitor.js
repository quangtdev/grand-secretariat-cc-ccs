// Keeps each agent's health marks (see agent-health-marks.js) and publishes them in the session feed
// as `health`. Hook events update the state at once; a shared sweep notices the marks that appear
// with time alone (a long step, a quiet agent) while no hook arrives.
import { SWEEP_MS, applyHealthHook, healthMarks, maybeQuiet, newHealthState } from './agent-health-marks.js';

export class AgentHealthMonitor {
  /**
   * `store`: needs `sessions` (id -> {status, statusSince}) and `annotate(id, patch)`.
   * `ink`: optional, `writtenAt(id)` = last write to the agent's transcript (ms) or null.
   */
  constructor(store, { ink, now = Date.now, sweepMs = SWEEP_MS } = {}) {
    this.store = store;
    this.ink = ink;
    this.now = now;
    this.sweepMs = sweepMs;
    this.agents = new Map(); // id -> { state, published }
    this.timer = null;
    this.sweeping = false;
  }

  /** One hook event of agent `id`. Never throws into the hook path. */
  onHook(id, event) {
    try {
      const agent = this.#agent(id);
      applyHealthHook(agent.state, event, this.now());
      this.#publish(id, agent, null);
    } catch (err) {
      console.error('[health] hook failed:', err.message);
    }
  }

  /** Recompute every agent's marks; one transcript look only for agents that may be quiet. */
  async sweep() {
    if (this.sweeping) return;
    this.sweeping = true;
    try {
      for (const [id, agent] of [...this.agents]) {
        const scribe = this.store.sessions.get(id);
        if (!scribe) { this.agents.delete(id); continue; }
        let writtenAt = null;
        if (this.ink?.writtenAt && maybeQuiet(agent.state, { status: scribe.status, statusSince: scribe.statusSince, now: this.now() })) {
          writtenAt = await this.ink.writtenAt(id).catch(() => null);
        }
        this.#publish(id, agent, writtenAt);
      }
    } catch (err) {
      console.error('[health] sweep failed:', err.message);
    } finally {
      this.sweeping = false;
    }
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => this.sweep(), this.sweepMs);
    this.timer.unref();
  }

  stop() { clearInterval(this.timer); this.timer = null; }

  forget(id) { this.agents.delete(id); }

  #agent(id) {
    if (!this.agents.has(id)) this.agents.set(id, { state: newHealthState(), published: undefined });
    return this.agents.get(id);
  }

  /** Tells the store only when the marks really changed, so the feed is not re-sent on every sweep. */
  #publish(id, agent, writtenAt) {
    const scribe = this.store.sessions.get(id);
    if (!scribe) return;
    const marks = healthMarks(agent.state, { status: scribe.status, statusSince: scribe.statusSince, now: this.now(), writtenAt });
    const health = marks.length ? { marks } : null;
    const json = JSON.stringify(health);
    if (json === agent.published) return;
    agent.published = json;
    this.store.annotate(id, { health });
  }
}
