# Chairman 👔

**English** | [한국어](README.ko.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md)

Turn your Claude Code session into a Chairman who never does the work, only hires subagents, reviews their reports and tells you the result, with a live org chart beside the chat.

![Chairman demo](docs/demo.gif)

> [!IMPORTANT]
> **The default language is Korean.** Set **Language** to `auto` or `en` in `/config` to get English replies, prompts and charts.

This is the real output of `/chairman demo` at 90 columns:

```
🏢 Acme Shop Co. · 👔 Chairman mode ON · 🤖 Auto · working 4 · done 3 · failed 1 · depts …
📨 Reporting: QA Max [Chief of Staff] 3y — Verify the login flow
                 ┌─ Acme Shop Co. ─┐
                 │   👔 CEO (me)   │
                 └────────┬────────┘
         ┌────────────────┼──────────────┐
┌────────┴───────┐  ┌─────┴────┐  ┌──────┴──────┐
│ 💻 Engineering │  │ 📨 🧪 QA │  │ 🔍 Research │
└────────┬───────┘  └─────┬────┘  └──────┬──────┘
         │                │              │ 🔍 Research (working 1 · done 1 · total 2)
         │                │              ├ Emerson 【Director】 7y Lead ✓ Competitor scan
         │                │              └ Shay [Staff] 1y ● Compare libraries
         │                │ 📨 🧪 QA (working 1 · done 1 · total 2)
         │                ├ Parker [Manager] 1y ● Regression tests
         │                └ 📨 Max [Chief of Staff] 3y Lead ✓ Verify the login flow
         │ 💻 Engineering (working 2 · done 1 · failed 1 · total 4)
         ├ Backend (working 1 · done 1 · total 2)
         │ ├ Charlie 【Director】 5y Lead ● Build the payment API
         │ └ Sasha [Manager] 3y ✓ Tidy DB indexes
         └ Frontend (working 1 · done 0 · failed 1 · total 2)
           ├ ⭐Reese ★Executive★ 10y Head ● Redesign onboarding
           └ Frankie [Staff] 1y ✗ Fix dark mode colors

🤝 Partners
┌──────────┐
│ 🤝 Codex │
└┬─────────┘
 └ ● Cross-check the review (ordered by QA)
```

When the window is narrow, the same office is drawn as a tree:

```
🏢 Acme Shop Co. · 👔 Chairman mode ON · 🤖 Aut…
📨 Reporting: QA Max [Chief of Staff] 3y — Veri…
👔 CEO (me) · Acme Shop Co.
├─ 💻 Engineering (working 2 · done 1 · failed …
│   ├─ Backend (working 1 · done 1 · total 2)
│   │   ├─ Charlie 【Director】 5y Lead  ● Buil…
│   │   └─ Sasha [Manager] 3y  ✓ Tidy DB indexes
│   └─ Frontend (working 1 · done 0 · failed 1 …
│       ├─ ⭐Reese ★Executive★ 10y Head  ● Rede…
│       └─ Frankie [Staff] 1y  ✗ Fix dark mode …
├─ 📨 🧪 QA (working 1 · done 1 · total 2)
│   ├─ Parker [Manager] 1y  ● Regression tests
│   └─ 📨 Max [Chief of Staff] 3y Lead  ✓ Verif…
└─ 🔍 Research (working 1 · done 1 · total 2)
    ├─ Emerson 【Director】 7y Lead  ✓ Competit…
    └─ Shay [Staff] 1y  ● Compare libraries

🤝 Partners
┌──────────┐
│ 🤝 Codex │
└┬─────────┘
 └ ● Cross-check the review (ordered by QA)
```

## Concept

| Office | Claude Code |
| --- | --- |
| Chairman (CEO) | this session |
| Employee | a subagent started with the Agent tool |
| Rank | the subagent's model |
| Years | the subagent's effort |
| Partner company | another agent CLI (Codex, Gemini CLI and others) |

The Chairman plans, hires, waits, reviews reports and reports back to you. It passes both `model` and `effort` on every hire, chosen by how hard the task is.

| Model | Rank | Badge |
| --- | --- | --- |
| haiku | Staff | `[Staff]` |
| sonnet | Manager | `[Manager]` in bold |
| opus | Director | `【Director】` |
| fable | Executive | `★Executive★` |
| unspecified / inherit | Chief of Staff (reports to the CEO) | `[Chief of Staff]` in color |

| Effort | Years |
| --- | --- |
| low | 1y |
| medium | 3y |
| high | 5y |
| xhigh | 7y |
| max | 10y |
| unspecified | new hire |

The Chairman's own model is not a ceiling. It hires above its own rank when a task is hard, and an employee whose model outranks the Chairman's is a scout, marked ⭐ in the chart and counted in the header.

## Org structure

**Departments.** Every Agent call's description starts with a bracketed prefix: `[Engineering] Build the payment API`. Any name in any language works, and `［ ］` and `【 】` brackets work too. A call without a prefix is filed under General Affairs. The defaults are Engineering, Research, QA, Docs, Design and Infra, and the Chairman opens new ones when nothing fits.

**Divisions and teams.** A department can grow into a division: `[Engineering/Backend] ...`, `[Engineering/Frontend] ...`. There are at most two levels; anything deeper is folded into the team name. Work that doesn't conflict runs in parallel with more hires; conflicting work goes to one employee in order.

**Icons.** Known departments get a fixed icon in every language: 💻 engineering, 🔍 research, 🧪 QA, 📝 docs, 🎨 design, 🔧 infra, 📋 general affairs. Other departments get a stable icon from a pool, picked by name. A team shows an icon only when its name names a default department.

**Names.** Employees get names in your language (Alex, 민준, 佐藤, 王伟 ...), and keep them.

**Team Lead and Head.** The highest-ranked employee in a team is its Lead (the earliest hire wins ties). The highest-ranked across a division's teams is its Head. The Chairman can pick one explicitly with `(lead)` or `(head)` after the prefix; `(팀장)`, `(부서장)`, `(リーダー)`, `(部門長)`, `(组长)` and `(部门负责人)` work too. The badge only appears when there is someone to lead.

**Interns.** Leads and Heads decide when to hire interns and when to let them go; the Chairman hires one only when a lead asks. Interns hang under their lead as `↳ Intern`, are counted apart ("2 interns used"), and vanish from the chart a few seconds after they finish. An intern is hired only for a small, self-contained, disposable task (lookups, searches, one-off checks, formatting) that a low rank and effort can handle, that touches no file someone else is editing, and whose output the lead reviews. Never for design decisions, shared or critical files, security, auth, payment or data deletion, or anything outward-facing. About 3 at once per lead. Interns may not hire.

### Partner companies

Other agent CLIs join as partner companies, not employees. Each one gets its own org chart, drawn beside ours when there is room and below it otherwise, and its staff have no rank or years. The Chairman engages a partner through the `Partner` tool for a second opinion, a different model family, a cross-check or extra capacity, and an employee reviews the answer before anyone trusts it. A partner CLI that an employee runs from its shell is tracked too.

| | Partners |
| --- | --- |
| Verified | Codex (`codex`), Antigravity (`agy`), Grok Build (`grok`), Gemini CLI (`gemini`), Copilot CLI (`copilot`), Aider (`aider`), OpenCode (`opencode`), Amp (`amp`), Qwen Code (`qwen`), Goose (`goose`), Droid (`droid`), Auggie (`auggie`), Crush (`crush`), Continue (`continue`), Kiro (`kiro`), Mistral Vibe (`vibe`) |
| Opt-in (`enabledPartners`) | Cursor (`cursor`), Cline (`cline`), Kilo Code (`kilo`), OpenHands (`openhands`), Junie (`junie`) |

A partner is available when its binary is installed and its command is verified or opted in. `/chairman partners` shows each one's state and the install command for missing ones. You can add or override a command with `partnerTemplates`.

Partners run in **safe mode** by default: no auto-approve flags are passed, so each CLI keeps its own approval rules, and Goose runs with `GOOSE_MODE=approve` because its own default is auto. OpenCode, Cline and OpenHands approve everything by default (OpenCode allows edits and shell commands, Cline's one-shot runs default to yolo, OpenHands in headless mode always auto-approves), so they stay unavailable until you list them in `partnerUnattended`; `/chairman partners` says why.

> [!WARNING]
> `partnerUnattended` (a list of partner ids, or `all`) adds each partner's auto-approve flags, such as `--sandbox workspace-write` for Codex, `--always-approve` for Grok or `--yes-always` for Aider. Those partners can then edit files and run commands without asking. Turn it on only for partners you trust, in projects you can afford to lose. Some partners have no such flag and are unaffected. Listing OpenCode, Cline or OpenHands there is what unlocks them, and they then run without asking; Goose then runs with `GOOSE_MODE=auto`.

### Company names

The office is a company. Before anything else it is named after your project folder ("Acme Shop Co."). The Chairman then names it after the topic you are working on with the `Company` tool, and gives partners themed names that keep the product in parentheses ("Ledger Labs (Codex)"). `/chairman name <company>` sets the name yourself and keeps it; `/chairman name --auto` hands naming back to the Chairman.

## The live office

- **Reporting.** When an employee finishes, its report line appears under the header and 📨 marks the department, the team and the employee. The line above the prompt says who is reporting. Reports clear when you send your next message.
- **Working marker.** `●` blinks while an employee or partner is working. `✓` is done, `✗` is failed.
- **Rank emphasis.** Higher ranks stand out: Directors in `【 】`, Executives in `★ ★` with their own color.
- **Centered.** The pane centers the chart, and uses a roomier layout when it has spare rows.
- **Big pane.** Turning the mode on opens the org chart pane and asks for a large, full placement. The host decides the final size, so it may come out smaller. On resume, the pane reopens by itself only in the fullscreen layout.
- **Status line.** `👔 Chairman mode` in the status line, and `👔 CHAIRMAN · 4 working · 3 departments · 🤖 Auto` above the prompt.

## The office building

The office pane draws the company as a building cross-section. The 1F lobby at the bottom holds the 📨 mailbox where delivered reports pile up, and the 👑 CEO office sits on the top floor. Each division gets its own floors in between, two rooms per floor, with extra floors when rooms overflow. Staff units sit just below the CEO office, affiliates get a group of floors marked with a `🏢 affiliate` band, and partner companies work in an annex next to the building.

- **Avatars.** Employees are two-row figures drawn after Clawd. Eyes and color show the state (working in Claude orange, done dimmed, failed in red). The accessory in the middle of the legs row shows the rank tier (Manager `·`, Senior Manager and Director `╤`, executives `╦`), and the CEO wears 👑. Interns use a one-row figure, and partners have a square `[o_o]` head instead of Clawd.
- **Elevator.** A reporting employee rides the elevator from their floor up to the CEO office and hands over the report. When several report at once they queue, and the roof cell shows the waiting count as `+n`.
- **Leaving and arriving.** A finished employee leaves work at your next prompt or 10 minutes after finishing, whichever comes first: down the elevator and out the front door. Failed employees leave only at your next prompt, and position holders such as team leads leave last, after everyone in their unit. The room keeps an `off n` counter. Re-engaging an employee brings them back, and a fired employee leaves carrying a 📦.
- **Folding.** When the building is taller than the pane, quiet floors fold first into one `▸` row, and floors with work or reports stay open. Press a folded floor to open it.
- **Small panes.** In narrow or short panes, with a screen reader, or with reduced motion, the pane skips the animation and shows 📨 marks and counters instead.

### Team and employee views

Press a room name to open its team view: a large card per employee (state, elapsed time, task, last action) and the latest reports. Press `1`-`9` to open an employee view with recent actions, the report summary, and `[Full log]` and `[Stop]` (only while working) buttons. A `🏢 Company › Division › Team › Employee` path sits at the top.

| Key | Does |
| --- | --- |
| `↑` `↓` / `Tab` | Move between pressable places |
| `Enter` | Open a room, unfold a floor, press a button |
| `1`-`9` | Open that employee from the team view |
| `b` or `[← Back]` | Go back one level |

`Esc` closes the pane itself, so it is not used for going back.

### Avatar setting

Pick the figures with the `avatar` plugin option in `/config`. The default is `clawd` (Clawd-style figures); `face` uses a text emoticon set such as `(o_o)`. Both sets take the same cells, so the layout does not change.

## Commands

| Command | What it does |
| --- | --- |
| `/chairman`, `/chairman on` | Turns Chairman mode on, opens the pane and prints the chart. |
| `/chairman off` | Turns it off, closes the pane and clears the demo. |
| `/chairman status` | Prints the org chart as text. |
| `/chairman auto [on\|off]` | Toggles autonomous mode (on by default). |
| `/chairman fire <target>` | Fires employees. The target is a name, a department, `Division/Team`, `Department/Name`, `done`, `all` or a partner id. Working employees are stopped, and a lead's interns go with it. Firing a partner terminates its running contracts. Aliases: `해고`, `解雇`, `开除`. |
| `/chairman disband <target> [--yes]` | Blows up a department or team: everyone is fired and it leaves the chart. It asks first when someone is still working or the target is a whole division; run it again with `--yes` (or `-y`, `yes`, `확인`, `確認`, `确认`) to go ahead. Disbanding a partner ends the partnership and removes it. Aliases: `폭파`, `解散`. |
| `/chairman partners` | Lists partner CLIs and whether each is available. |
| `/chairman name <company>`, `/chairman name --auto` | Sets the company name yourself, or hands it back to the Chairman. |
| `/chairman demo`, `/chairman demo off` | Fills the office with a sample (and turns the mode on), or clears it. |

`done` and `all` also accept `완료`/`전체`, `完了`/`全員`, `完成`/`全部`. `partners`, `name` and `demo` have localized aliases too (`협력사`, `이름`, `데모` and so on).

## Autonomous mode

Autonomous mode is **on by default**. Within your goal and project, the Chairman:

- assigns QA after development, the fix after a failed QA, and docs when behaviour changes;
- when the goal is done and verified, picks the most valuable next steps (missing tests, edge cases, refactors that reduce risk, polish) and starts them, telling you in a line or two;
- keeps a short Backlog (queued, in progress, done) in its replies;
- may fire a stuck employee and hire someone better suited.

It always asks first before **push, deploy, publish, deleting data, force operations or spending money**, and stops for decisions only you can make. It never disbands a team without your OK.

Circuit breakers:

- At most `autoMaxCycles` (default **5**) follow-up rounds in a row without new input from you. Then it stops and reports the Backlog. Your next message resets the count.
- At most 3 QA → fix → re-QA loops on the same issue before it escalates to you.
- Delegation depth is Chairman → employee → intern, never deeper. Partners are never chained without an employee reviewing in between.
- Before a run with 3 or more hires it states a one-paragraph plan, then goes ahead.

With autonomous mode off, the Chairman only follows explicit instructions and suggests follow-ups.

## Context distribution

- **Short reports.** Every employee, intern and partner reviewer ends with about 15 lines: Conclusion; Files changed; Open issues; Evidence (paths, commands, line refs). Anything longer goes into a file, cited by path. The Chairman never pulls raw logs or code into its own context.
- **Handoff notes.** Each team keeps `.chairman/<division>/<team>.md` (or `.chairman/<department>.md`) with the current goal, decisions, key files, gotchas and next steps. Employees read it before starting and update it before reporting. Before the first note, an employee adds `.chairman/` to the project's root `.gitignore`. The notes are never committed.
- **Keeping specialists.** Follow-up work in the same area goes back to the same employee with SendMessage, so its context is reused. The chart shows `↻N` on an employee re-engaged N times.

## Settings

Set these in `/config`, under the plugin's options.

| Option | Default | Meaning |
| --- | --- | --- |
| `language` | `ko` | `auto`, `en`, `ko`, `ja` or `zh-CN`. `auto` follows the Claude Code language setting, then `LC_ALL`/`LC_MESSAGES`/`LANG`, else English. |
| `autoMaxCycles` | `5` | Follow-up rounds in autonomous mode without new input before the Chairman stops. |
| `enabledPartners` | empty | Comma-separated ids of opt-in partners to use anyway, e.g. `cursor,cline`. |
| `partnerUnattended` | empty | Comma-separated ids (or `all`) that run with auto-approve flags. Dangerous; see above. |
| `partnerTemplates` | empty | Add or override partner commands, one per line or separated by `;`: `id=command args {task}`, e.g. `codex=codex exec --skip-git-repo-check {task}`. |

## Install

In a terminal session:

```
/plugin install chairman --marketplace oh-my-mintchoco/Chairman
```

Press `y` to add the marketplace, then choose a scope.

From a shell:

```
claude plugin install chairman --marketplace oh-my-mintchoco/Chairman
```

Without GitHub SSH keys, add the marketplace over HTTPS:

```
claude plugin marketplace add https://github.com/oh-my-mintchoco/Chairman.git
claude plugin install chairman@chairman
```

In the desktop app: **+** next to the prompt box → **Plugins** → **Add marketplace**, enter `oh-my-mintchoco/Chairman`, then add the plugin.

## Limits

- While the mode is on, the main session's work tools (editing, shell, reading and searching code, web) are refused with "The Chairman does not do the work directly". Delegation and coordination tools still work, and employees' tool calls are never blocked.
- Your own model and effort rules (CLAUDE.md, settings, explicit instructions) override the rank and years tables. The Chairman never hires a model or effort those rules forbid.
- Subagents started while the mode is off are not recorded. The on/off state and the office survive mod reloads and session resumes.

## Notice

Unofficial plugin, not affiliated with Anthropic; Clawd is Anthropic's character.

## License

MIT © 2026 oh-my-mintchoco
