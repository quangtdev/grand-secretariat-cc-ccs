# Grand Secretariat

**Your Claude Code agents, at work in a royal court, or on a video call.**

Grand Secretariat is a local web app that runs your Claude Code agents and shows each one as a teammate on a video call (the default) or as a scribe in a 3D court of Huế. You see at a glance who is working, who needs you and who is done, and you talk to any of them in its own terminal without leaving the page. No more "open a terminal, `cd` into the repo, type `claude`".

<p align="center">
  <a href="docs/media/grand-secretariat-promo-en.mp4">
    <img src="docs/media/grand-secretariat-promo-en-poster.jpg" width="300" alt="Grand Secretariat promo video (35 s): AI agents at work in a royal court. Click to play.">
  </a>
  <br>
  <sub><a href="docs/media/grand-secretariat-promo-en.mp4">▶ Watch the 35-second promo (English, with sound)</a></sub>
</p>

## What you get

The list below is told in the court of Huế, the original world. In the Standup call the same things happen on a call: every agent is a tile, a raised hand is a petition, an update is a done tile, and clicking a tile shares its terminal on the main stage.

- **One figure per agent.** Each scribe is a real `claude` session in its own terminal, held by the server. Click a figure, its name chip or its row in the rail to open its live terminal in the dock.
- **Who needs you, at a glance.** A scribe that asks a question runs to the throne and kneels with a yellow petition, with the question on it. One that finished its turn stands there with a jade tablet. The browser tab counts how many are waiting. Busy? Send it back to its desk from the dock: it sits there with a bubble over its head, still waiting, until you call it to the throne again.
- **Summon with the drum.** Strike the drum pavilion, pick a repository (or any folder), name the ticket, give a first order. Start a new conversation, continue the last one, or resume an old one.
- **Sub-agents are soldiers.** Every sub-agent a scribe sends out rises from a golden seal, stands in ranks behind its master and reports back with a bow.
- **Ink level.** Each scribe shows how full its context is (`~62% ink`), read from its own transcript, plus its token count.
- **Health marks.** A scribe that may be in trouble gets a small secondary mark: a step running over a minute, no sign of work for three minutes, the same call repeated, or three failed calls. They are hints, not verdicts: a long think can look quiet. The dock explains each one on hover or focus.
- **Annals and History.** The Annals give a per-day chronicle of every scribe: orders, files changed, commits, time spent waiting on you, and each working turn. History lists dismissed scribes so you can recall one with its conversation.
- **Copy as Markdown.** The dock's button, and the Annals panel's buttons, copy a scribe's day (or the whole day) as a Markdown recap for a stand-up note or a ticket.
- **A living court.** The king walks the hall, egrets land on the roofs, koi swim in the lotus pond. The court has sound, all synthesized in the browser: a drum when you summon, a gong for a petition, a bell for a report, đàn tranh music in the background. Every sound can be switched off.
- **Survives restarts.** Stop the server and start it again: each scribe comes back in its place and resumes its conversation.
- **Light on your machine.** The court redraws only as often as something moves, and goes still while you type. A power saver mode turns off the background life.

## Seven worlds

The app opens on the Standup call. Pick another from the globe button at the foot of the rail; the choice is remembered:

| World | Agents are | Sub-agents are |
|---|---|---|
| **Standup call** (default, web board, no 3D) | teammates on camera, one tile each; a raised hand when one needs you | guests who dropped in |
| **Huế court** (3D) | scribes at their desks | soldiers |
| **Huế court (pixel 2D)** | the same court in isometric pixel art | soldiers |
| **Zoo** | cartoon animals at their feeding troughs | cubs |
| **Modern office** | employees at glass-walled desks | contractors with laptops |
| **Space station** | crew at consoles above a planet | hover drones |
| **Order rail** (web board, no 3D) | order dockets on a kitchen rail, in stations by what they need | prep cooks |

## Quick start

Requires Node 22+, Claude Code (`claude`) on your PATH, and `curl`.

```bash
npm install
npm run dev        # open http://127.0.0.1:4777
```

Production and desktop install:

```bash
npm run build && npm start   # serves the built app
npm run install-app          # Ubuntu: starts at login, adds an app-menu launcher (http://grand-secretariat.localhost:4780)
npm run update               # rebuild and restart after a change
```

Agents start with plain `claude`. If the `ccs` account switcher is installed, it is used instead and its accounts show up as profiles in the summon form. Settings (port, repository root, flags, …) are environment variables, listed in the [deployment guide](docs/deployment-guide.md#environment-variables).

## Keyboard

| Keys | Does |
|---|---|
| `Alt+↓` / `Alt+↑` | Open the next / previous scribe (waiting ones first) |
| `Alt+W` | Open the scribe that has waited on you longest |
| `` Alt+` `` | Close the dock, or reopen the last scribe |

In the 3D worlds, left drag pans, right drag or the wheel zooms, and middle drag turns the view. On a phone or tablet, drag in the terminal to scroll it. A row of keys under the terminal gives what an on-screen keyboard lacks: Esc, Tab (accept a completion), Shift+Tab, the arrows (walk a suggestion list) and Ctrl+C.

## How it works

Each agent runs as `claude --dangerously-skip-permissions --settings <hooks file> --session-id <id>` in the chosen repository (pick **Ask first** under Permissions in the summon form to leave that flag out for one agent), inside a PTY owned by a small Node server. Claude Code's hooks post every lifecycle event back to the server, which turns it into a status the court acts out:

| Claude Code event | Status | In the court |
|---|---|---|
| `SessionStart` | idle | seated, still |
| `UserPromptSubmit`, tool use | working | writing at the desk, current step shown over its head |
| `AskUserQuestion`, `ExitPlanMode`, permission prompt | asking | kneels before the throne with a petition |
| `PostToolUseFailure` | working (not after an Esc interrupt) | a failed call: counts toward the failed-calls mark |
| `Stop` | done | stands before the throne |

The browser draws the court with three.js and connects to each terminal over a WebSocket (xterm.js). See [system architecture](docs/system-architecture.md) for the full picture.

## Security

Agents run with permissions skipped by default, so the server is locked down to you:

- it listens on `127.0.0.1` only and rejects any `Host` or `Origin` that is not its own;
- every API call and terminal needs an access token kept in the state folder (mode 0600);
- the only supported remote access is `tailscale serve`, limited to your own Tailscale login (`scripts/tailscale-serve.sh`, see the [deployment guide](docs/deployment-guide.md#access-from-your-other-devices-tailscale)).

Do not expose the port any other way.

## Documentation

| Document | Contents |
|---|---|
| [Project overview](docs/project-overview-pdr.md) | Purpose, users, requirements |
| [Deployment guide](docs/deployment-guide.md) | Running, installing, environment variables, state folder, Tailscale |
| [System architecture](docs/system-architecture.md) | Components, data flow, status model, security model |
| [Codebase summary](docs/codebase-summary.md) | Every file and its role |
| [Code standards](docs/code-standards.md) | Structure, naming, error handling, security rules |
| [Design guidelines](docs/design-guidelines.md) | Design system summary ([DESIGN.md](DESIGN.md) is the source of truth) |
| [Project roadmap](docs/project-roadmap.md) | Done, known gaps, next steps |
| [`promo-video/`](promo-video/) | Kit that records the promo video with fake agents |

## License

[MIT](LICENSE) © 2026 quangtdev
