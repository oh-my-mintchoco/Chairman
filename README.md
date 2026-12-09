# Chairman 👔

**English** | [한국어](README.ko.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md)

Turn your Claude Code session into a Chairman who never does the work, only hires subagents, reviews their reports and tells you the result, with a live org chart beside the chat.

![Chairman demo](docs/demo.gif)

> [!IMPORTANT]
> **The default language is Korean.** Set **Language** to `auto` or `en` in `/config` to get English replies, prompts and charts.

This is the real output of `/chairman demo` at 90 columns:

```
🏢 Acme Shop Co. · 👔 Chairman mode ON · 🤖 Auto · working 4 · done 3 · failed 1 · depts …
📨 Reporting: QA Max [Unassigned] 3y — Verify the login flow
                 ┌─ Acme Shop Co. ─┐
                 │   👔 CEO (me)   │
                 └────────┬────────┘
         ┌────────────────┼──────────────┐
┌────────┴───────┐  ┌─────┴────┐  ┌──────┴──────┐
│ 💻 Engineering │  │ 📨 🧪 QA │  │ 🔍 Research │
└────────┬───────┘  └─────┬────┘  └──────┬──────┘
         │                │              │ 🔍 Research (working 1 · done 1 · total 2)
         │                │              ├ Emerson 【VP】 7y · Team Lead ✓ Competitor scan
         │                │              └ Shay [Associate] 1y ● Compare libraries
         │                │ 📨 🧪 QA (working 1 · done 1 · total 2)
         │                ├ Parker [Manager] 1y · Team Lead ● Regression tests
         │                └ 📨 Max [Unassigned] 3y ✓ Verify the login flow
         │ 💻 Engineering (working 2 · done 1 · failed 1 · total 4)
         ├ Backend (working 1 · done 1 · total 2)
         │ ├ Charlie 【VP】 5y · Team Lead ● Build the payment API
         │ └ Sasha [Manager] 3y ✓ Tidy DB indexes
         └ Frontend (working 1 · done 0 · failed 1 · total 2)
           ├ ⭐Reese ★EVP★ 10y · Division Head ● Redesign onboarding
           └ Frankie [Associate] 1y ✗ Fix dark mode colors

🤝 Partners
┌──────────┐
│ 🤝 Codex │
└┬─────────┘
 └ ● Cross-check the review (ordered by QA)
```

When the window is narrow, the same office is drawn as a tree:

```
🏢 Acme Shop Co. · 👔 Chairman mode ON · 🤖 Aut…
📨 Reporting: QA Max [Unassigned] 3y — Verify t…
👔 CEO (me) · Acme Shop Co.
├─ 💻 Engineering (working 2 · done 1 · failed …
│   ├─ Backend (working 1 · done 1 · total 2)
│   │   ├─ Charlie 【VP】 5y · Team Lead  ● Bui…
│   │   └─ Sasha [Manager] 3y  ✓ Tidy DB indexes
│   └─ Frontend (working 1 · done 0 · failed 1 …
│       ├─ ⭐Reese ★EVP★ 10y · Division Head  ●…
│       └─ Frankie [Associate] 1y  ✗ Fix dark m…
├─ 📨 🧪 QA (working 1 · done 1 · total 2)
│   ├─ Parker [Manager] 1y · Team Lead  ● Regre…
│   └─ 📨 Max [Unassigned] 3y  ✓ Verify the log…
└─ 🔍 Research (working 1 · done 1 · total 2)
    ├─ Emerson 【VP】 7y · Team Lead  ✓ Competi…
    └─ Shay [Associate] 1y  ● Compare libraries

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
| Title | the subagent's model and effort |
| Years | the subagent's effort |
| Position | a role in the org (Team Lead, Division Head, …), separate from the title |
| Partner company | another agent CLI (Codex, Gemini CLI and others) |

The Chairman plans, hires, waits, reviews reports and reports back to you. It passes both `model` and `effort` on every hire, chosen by how hard the task is.

The model sets the band and the effort picks the lower or upper title in it:

| Model | effort low/medium | effort high/xhigh/max |
| --- | --- | --- |
| haiku | `[Associate]` | `[Senior Associate]` |
| sonnet | `[Manager]` | `[Senior Manager]` |
| opus | `【Director】` | `【VP】` |
| fable | `☆SVP☆` | `★EVP★` |

No model, or `inherit`, takes the Chairman's own model. An unknown model shows `[Unassigned]`. When the call has no effort, the agent definition's effort is used, then the session effort, then the lower title.

| Effort | Years |
| --- | --- |
| low | 1y |
| medium | 3y |
| high | 5y |
| xhigh | 7y |
| max | 10y |
| unspecified | new hire |

The Chairman's own model and effort are not a ceiling. It hires above its own title when a task is hard. An employee who outranks the Chairman (a higher model, or the same model with more effort) is a scout, marked ⭐ in the chart and counted in the header.

## Org structure

The company is CEO > [affiliate] > division > [office] > team > employees and interns. The parts in brackets are optional and appear only when used.

**Prefixes.** Every Agent call's description starts with a bracketed prefix. Any name in any language works, and `［ ］` and `【 】` brackets work too. A call without a prefix is filed under General Affairs. The defaults are Engineering, Research, QA, Docs, Design and Infra, and the Chairman opens new ones when nothing fits.

| Prefix | Meaning |
| --- | --- |
| `[Engineering]` | a department (a single-level division) |
| `[Engineering/Backend]` | a division and a team |
| `[Engineering/Platform/Backend]` | a division, an office and a team |
| `[@payments-api/Engineering/Backend]` | the same inside an affiliate (its own product or repo); `affiliate:payments-api/…` works too |

Parts past the team are folded into the team name. When a team and an office share a name, `[Engineering/Platform/*]` names the office. Work that doesn't conflict runs in parallel with more hires; conflicting work goes to one employee in order.

**Staff functions.** Six units report straight to the CEO and are drawn as chips on the CEO's trunk and as a Staff column: 📐 Planning (turns big orders into a task list), 🧾 HR (reviews HR proposals), 🛂 Audit (QA and security, cross-checks every division and all partner output), 🧰 Shared Services (infra and docs for everyone), 🔬 R&D Center (research) and 🛒 Procurement (owns partner engagements). They take their name in any of the four languages (`[HR]`, `[인사팀]` …) and may hold teams (`[HR/Recruiting]`). They never sit under an affiliate.

**Icons.** Known departments get a fixed icon in every language: 💻 engineering, 🔍 research, 🧪 QA, 📝 docs, 🎨 design, 🔧 infra, 📋 general affairs. Other departments get a stable icon from a pool, picked by name. An affiliate is drawn as a `╞═ 🏢 name ═╡` band and an office as a `▸ name` label.

**Names.** Employees get names in your language (Alex, 민준, 佐藤, 王伟 ...), and keep them.

**Positions.** A title is not a position. The Chairman marks one right after the prefix, e.g. `[Engineering/Backend] (Team Lead) Build the API`; markers work in any language. Any title may hold any position, and the last one marked in a unit wins. Unmarked, the office picks the highest title (the earliest hire wins ties), and a holder shows only its highest position:

| Position | Marker | Picked automatically |
| --- | --- | --- |
| Team Lead | `(Team Lead)` or `(lead)` | a team's top regular, when it has 2+ regulars or interns |
| Office Head | `(Office Head)` or `(office)` | an office's top regular, when it has 2+ teams |
| Division Head | `(Division Head)` or `(head)` | a division's top regular, when it has 2+ teams |
| President | `(President)` or `(president)` | an affiliate's top regular, when it has 2+ divisions |
| Group Coordinator | `(Group Coordinator)` or `(coordinator)` | never; drawn above 2+ affiliates |

The head of a staff unit shows a label that fits the unit (Head in English; 팀장, 실장 or 센터장 in Korean). The older markers `(팀장)`, `(부서장)`, `(リーダー)`, `(部門長)`, `(组长)` and `(部门负责人)` still work.

**Interns.** Position holders, and the only regular of a unit, decide when to hire interns and when to let them go; the Chairman hires one only when a lead asks. The office appends a standard paragraph to a holder's prompt with the intern rules and its handoff note. Interns hang under their lead as `↳ Intern`, are counted apart ("2 interns used"), and vanish from the chart a few seconds after they finish. An intern is hired only for a small, self-contained, disposable task (lookups, searches, one-off checks, formatting) that a low title and effort can handle, that touches no file someone else is editing, and whose output the lead reviews. Never for design decisions, shared or critical files, security, auth, payment or data deletion, or anything outward-facing. At most 3 at work per lead. Interns may not hire, and they stay outside every approval line.

### Partner companies

Other agent CLIs join as partner companies, not employees. Each one gets its own org chart, drawn beside ours when there is room and below it otherwise, and its staff have no title or years. The Chairman engages a partner through the `Partner` tool for a second opinion, a different model family, a cross-check or extra capacity.

- Only the Chairman and Procurement members engage partners. The Chairman's own engagements are filed under Procurement, and the partner column's heading names the Procurement contact. Another employee's `Partner` call is refused, and so is a partner CLI it runs from its shell (see `committeeGate`). A Procurement member's shell run is tracked like a `Partner` call.
- A delivered answer shows `🛂 review pending` until Audit reviews it: the answer ends with the hire to make, `[Audit] #p<seq> …`.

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

- **Reporting.** When an employee finishes, its report line appears under the header of the org chart (`/chairman status`) and 📨 marks the department, the team and the employee. The line above the prompt says who is reporting. Reports clear when you send your next message.
- **Working marker.** `●` blinks while an employee or partner is working. `✓` is done, `✗` is failed.
- **Title emphasis.** Higher titles stand out: Directors and VPs in `【 】`, SVPs in `☆ ☆` and EVPs in `★ ★` with their own color. The upper title of each band stands out more than the lower one.
- **Desk.** Under the header, `📝 Awaiting approval #3 #5` lists items waiting for your decision, `👥 In committee #4 deploy` items the committee is still reviewing, and `🧾 HR review #6` HR items under review. In the office building these lines sit at the desk in the 1F lobby, and the CEO office shows `📝 n`. An employee with an open approval does not go home until it is settled.
- **Overload.** `↻N` counts re-engagements. `🚨` marks an employee re-engaged 4 or more times, or with 2 runs that failed or reported more than 60 lines (each run counts once).
- **Centered.** The pane centers the building, and uses a roomier layout when it has spare rows.
- **Big pane.** Turning the mode on opens the office pane and asks for a large, full placement. The host decides the final size, so it may come out smaller. On resume, the pane reopens by itself only in the fullscreen layout.
- **Status line.** `👔 Chairman mode` in the status line, and `👔 CHAIRMAN · 4 working · 3 departments · 🤖 Auto` above the prompt, with `📝N` and `👥N` added while approvals are open.

## The office building

The office pane draws the company as a building cross-section. The 1F lobby at the bottom holds the 📨 mailbox where delivered reports pile up, and the 👑 CEO office sits on the top floor. Each division gets its own floors in between, two rooms per floor, with extra floors when rooms overflow. Staff units sit just below the CEO office, affiliates get a group of floors marked with a `🏢 affiliate` band, and partner companies work in an annex next to the building.

- **Avatars.** Employees are small 7-column, two-row half-block creatures in the Clawd spirit (an orange body, tall eyes, short arms and four legs). Eyes, arms and color show the state (working in Claude orange, done with closed eyes and dimmed, reporting with both arms up, failed in red with drooping arms). The accessory in the middle of the legs row shows the rank tier (Manager `▾`, Senior Manager and Director `╤`, executives and the CEO `╦`); lower ranks have none. Interns use a 5-column one-row figure, and partners have a square `[o_o]` head instead of Clawd.
- **Working animation.** A working employee types: the arms move in a 4-frame loop, one frame per 600 ms tick, and interns swap legs. It runs in the office pane only, and only while someone is working. Done, failed and reporting figures stay still. With reduced motion or a screen reader the figures freeze on the first frame.
- **Elevator.** A reporting employee rides the elevator from their floor up to the CEO office and hands over the report. When several report at once they queue, and the roof cell shows the waiting count as `+n`.
- **Leaving and arriving.** A finished employee leaves work at your next prompt or 10 minutes after finishing, whichever comes first: down the elevator and out the front door. Failed employees leave only at your next prompt, and position holders such as team leads leave last, after everyone in their unit. The room keeps an `off n` counter. Re-engaging an employee brings them back, and a fired employee leaves carrying a 📦.
- **Folding.** When the building is taller than the pane, quiet floors fold first into one `▸` row, and floors with work or reports stay open. Press a folded floor to open it. If it still does not fit, the middle floors scroll: `▸ 3 more floors above` and `▸ 2 more floors below` rows sit at the ends (press them to scroll), and the floor the elevator is on stays in view.
- **Small panes.** In narrow or short panes, with a screen reader, or with reduced motion, the pane skips the elevator animation and shows 📨 marks and counters instead. With reduced motion or a screen reader the working animation also stays on its first frame.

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
| `/chairman fire <target> [--yes]` | Fires employees. The target is a name, a unit path (`Division/Team`, `@affiliate`, a staff unit …), `Department/Name`, `done`, `all` or a partner id. It asks first when the target is a whole office, division, affiliate or staff unit, or more than one person, and when a partner still has live contracts. Working employees are stopped, and a lead's interns go with it. Aliases: `해고`, `解雇`, `开除`. |
| `/chairman disband <target> [--yes]` | Blows up a unit: everyone is fired and it leaves the chart. It asks first when someone is still working or the target holds other units. Disbanding a partner ends the partnership and removes it. Aliases: `폭파`, `解散`. |
| `/chairman approve <id> [note]`, `/chairman reject <id> [note]` | Decides an approval item (`#3` or `3`). The Chairman is told at once and acts on it. Aliases: `승인`/`반려`, `承認`/`却下`, `批准`/`驳回`. |
| `/chairman approvals` | Lists open approval items. Aliases: `결재함`, `決裁`, `审批`. |
| `/chairman partners` | Lists partner CLIs and whether each is available. |
| `/chairman name <company>`, `/chairman name --auto` | Sets the company name yourself, or hands it back to the Chairman. |
| `/chairman demo`, `/chairman demo off` | Fills the office with a sample (and turns the mode on), or clears it. |

To confirm, run the same command again with `--yes` (or `-y`, `yes`, `확인`, `確認`, `确认`). `done` and `all` also accept `완료`/`전체`, `完了`/`全員`, `完成`/`全部`. `partners`, `name` and `demo` have localized aliases too (`협력사`, `이름`, `데모` and so on).

## Approvals and safeguards

**HR line.** A lead proposes a hire, rank raise, transfer, firing or reorganisation to the Chairman. The Chairman files it with the `Approval` tool (`open`), an HR member reviews it, and the Chairman records the verdict naming that reviewer.

**Review committee.** Deleting data, deploying, publishing, force operations, rank raises and running more than 8 employees at once go to a committee: 2 to 4 reviewers of Senior Manager or above, from 2 or more divisions or staff units. The office refuses a verdict that breaks these rules and says what is missing.

**Your decision.** A verdict puts the item on your desk (`📝 Awaiting approval`). The Chairman shows you the request, and you answer with `/chairman approve <id>` or `/chairman reject <id>`, optionally with a note. Only a command you type counts, and an HR or committee item can be decided only once its verdict is in. The decision reaches the Chairman with your next message ("go ahead" is enough).

**Caps the office enforces.** Each refusal happens before anything changes:

| Rule | Limit |
| --- | --- |
| employees at work per team (a single-level department or staff unit counts as a team) | 5 |
| interns at work per lead | 3 |
| employees at work at once | 8; more needs an approved `parallel` committee item (see below for how long it lasts) |
| Chairman hires since your last message without a plan | 2; the 3rd waits until the Chairman files its plan with the `Brief` tool and tells you |
| QA → fix rounds on one issue tag (`[Engineering/Backend] #login-500 fix`) | 3; the 4th hire or message is refused and escalated to you as an approval. Approving it resets the count, rejecting it keeps the block |

**Risky employee commands.** An employee's shell command is refused until you approve a committee item of the matching category when it is `git push --force` (any `-f`/`--force*`), `git reset --hard origin…`, a push with `+ref`, `--mirror` or `--delete`, `git reset --hard` to a remote-tracking ref (`origin/…`, `upstream/…`, `@{u}`), `npm`/`pnpm`/`yarn`/`bun`/`cargo publish` (also through `npx`, `dlx` or `--registry`), `gh release create`/`upload`, or `rm -rf` / `find -delete` on `/`, `~`, `..` or any path outside the project (also after `cd`, and on an unresolved `$VAR`). The command is read the way a shell would: quotes, `bash -c`, `eval`, `$( … )`, subshells and wrappers such as `sudo`, `env`, `timeout`, `nohup` and `xargs` are unwrapped, and text inside quotes or heredocs is not mistaken for a command.

An approved `parallel`, `delete`, `deploy`, `publish` or `force` item covers the Chairman's next turn (and any autonomous rounds in it) and lapses at your message after that turn. Set `committeeGate` to `prompt` to turn this gate off.

This gate is a safety net, not a sandbox: it reads the command text, so a symlink, a script file or a program that deletes or publishes on its own is not caught.

**Rotation.** When an employee gets the `🚨` mark, the Chairman is told once to have it write its handoff note, stop it and hire a fresh employee who starts from the note.

## Autonomous mode

Autonomous mode is **on by default**. Within your goal and project, the Chairman:

- assigns QA after development, the fix after a failed QA, and docs when behaviour changes;
- when the goal is done and verified, picks the most valuable next steps (missing tests, edge cases, refactors that reduce risk, polish) and starts them, telling you in a line or two;
- keeps a short Backlog (queued, in progress, done) in its replies;
- may fire a stuck employee and hire someone better suited.

It always asks first before **push, deploy, publish, deleting data, force operations or spending money**, and stops for decisions only you can make. It never disbands a team without your OK.

Circuit breakers:

- At most `autoMaxCycles` (default **5**) follow-up rounds in a row without new input from you. Then it stops and reports the Backlog. Your next message resets the count.
- At most 3 QA → fix rounds on one `#issue`; the office escalates the 4th to you.
- Delegation depth is Chairman → employee → intern, never deeper. Partners are never chained without an employee reviewing in between.
- Before its 3rd hire since your last message it files a one-paragraph plan with `Brief` and tells you, then goes ahead.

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
| `committeeGate` | `enforce` | `enforce` refuses employees' risky shell commands until a committee item is approved, and partner CLIs run from the shell outside Procurement. `prompt` turns both checks off and leaves the rules to the Chairman's prompt. |
| `avatar` | `clawd` | How employees are drawn in the office pane: `clawd` (Clawd-style figures) or `face` (text emoticons). |
| `enabledPartners` | empty | Comma-separated ids of opt-in partners to use anyway, e.g. `cursor,cline`. |
| `partnerUnattended` | empty | Comma-separated ids (or `all`) that run with auto-approve flags. Dangerous; see above. |
| `partnerTemplates` | empty | Add or override partner commands, one per line or separated by `;`: `id=command args {task}`, e.g. `codex=codex exec --skip-git-repo-check {task}`. |

## Changes in 0.3.0

- Titles follow the model and the effort (8 titles). The fable titles are now SVP and EVP, and "Chief of Staff" is gone: an unspecified model takes the Chairman's own, and an unknown one shows Unassigned.
- Positions (Team Lead, Office Head, Division Head, President, Group Coordinator) are separate from titles.
- A three-part prefix `[A/B/C]` now means division/office/team. In 0.2 the third part was folded into the team name.
- New: affiliates, offices, staff functions, the Procurement rule for partners, Audit review of partner output, approvals, caps and the risky-command gate.
- The office pane is now a building cross-section (elevator reports, leaving and arriving, team and employee views). The default avatar is Clawd; change it with `avatar`.

## Changes in 0.4.0

- Redesigned avatars: 7-column, two-row half-block creatures in the Clawd spirit. Eyes, arms and color tell working, done, reporting and failed apart. The accessory in the middle of the legs row shows the rank tier (Manager `▾`, Senior Manager and Director `╤`, executives and the CEO `╦`). Interns use a 5-column one-row figure.
- New: a working animation. Working employees type in a 4-frame loop in the office pane. It freezes on the first frame with reduced motion or a screen reader.
- The building has a new roof sign, and the elevator shaft now sits inside the building frame. When the CEO office tally does not fit beside the 📨 reports note, it moves to the 3rd row instead of being cut.
- The Manager accessory is now `▾`. In 0.3 it was `·`.

## Changes in 0.4.1

- The CEO office tally now shrinks in steps when the pane is narrow (for example `working2 done2 failed1 interns1` at 60 columns) instead of silently dropping items. If items are still dropped, it ends with ` …`, and numbers are no longer cut at common widths.
- The reporting pose of the one-row figure (interns, narrow panes, the elevator) is now a smiling face: `▜^▀^▛`. The `face` avatar set is unchanged.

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

- The risky-command gate reads command text only (see above); symlinks, script files and programs that act on their own are out of its reach.
- While the mode is on, the main session's work tools (editing, shell, reading and searching code, web) are refused with "The Chairman does not do the work directly". Delegation and coordination tools still work, and employees' tool calls are never blocked.
- Your own model and effort rules (CLAUDE.md, settings, explicit instructions) override the title and years tables. The Chairman never hires a model or effort those rules forbid.
- Subagents started while the mode is off are not recorded. The on/off state and the office survive mod reloads and session resumes.

## Notice

Unofficial plugin, not affiliated with Anthropic; Clawd is Anthropic's character.

## License

MIT © 2026 oh-my-mintchoco
