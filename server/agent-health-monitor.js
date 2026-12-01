// Keeps each agent's health marks (see agent-health-marks.js) and publishes them in the session feed
// as `health`. Hook events update the state at once; a shared sweep notices the marks that appear
// with time alone (a long step, a quiet agent) while no hook arrives.
import { resultFromHook, startSpell, turnEntry } from './agent-health-turn-rollup.js';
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
    this.agents = new Map(); // id -> { state, published, spell, result }
    this.timer = null;
    this.sweeping = false;
  }

  /**
   * One hook event of agent `id`; `before` / `after` = its status around the event.
   * Returns the annals `turn` entries this event completed (usually none). Never throws into the hook path.
   */
  onHook(id, event, before, after) {
    try {
      const agent = this.#agent(id);
      const { state } = agent;
      const now = this.now();
      const countsBefore = { ...state.counts }; // the event that starts a turn is part of it
      applyHealthHook(state, event, now);
      this.#publish(id, agent, null);
      return this.#rollup(agent, event, { before, after, countsBefore, now });
    } catch (err) {
      console.error('[health] hook failed:', err.message);
      return [];
    }
  }

  /** The agent is leaving: a spell still open is written down now. */
  flush(id) {
    const agent = this.agents.get(id);
    if (!agent?.spell) return [];
    return this.#end(agent, this.now());
  }

  /** The server is stopping: every open spell is written down now. Returns [{ id, entries }] for the agents that had one. */
  flushAll() {
    const out = [];
    for (const id of this.agents.keys()) {
      const entries = this.flush(id);
      if (entries.length) out.push({ id, entries });
    }
    return out;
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
    if (!this.agents.has(id)) this.agents.set(id, { state: newHealthState(), published: undefined, spell: null, result: undefined });
    return this.agents.get(id);
  }

  /** A spell opens when the agent works and closes when it stops (done, asking, idle); its result waits for that. */
  #rollup(agent, event, { before, after, countsBefore, now }) {
    if (after === 'working' && !agent.spell) agent.spell = startSpell(countsBefore, now);
    if (event?.hook_event_name === 'UserPromptSubmit' && !event.agent_id) agent.result = undefined; // a held result belongs to the turn before
    const result = resultFromHook(event);
    if (result) agent.result = result;
    if (agent.spell && before === 'working' && after !== 'working') return this.#end(agent, now);
    // A final answer with no spell (the agent asked, was answered unseen, then finished): its result still counts.
    if (!agent.spell && agent.result && after !== 'working') return this.#end(agent, now);
    return [];
  }

  #end(agent, now) {
    const spell = agent.spell || startSpell(agent.state.counts, now);
    const entry = turnEntry(spell, agent.state.counts, now, agent.result);
    agent.spell = null;
    agent.result = undefined;
    return entry ? [entry] : [];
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
