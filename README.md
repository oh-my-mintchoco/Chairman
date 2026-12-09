# Chairman 👔

**English** | [한국어](README.ko.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md)

A mod that turns your Claude Code session into a **Chairman**. The Chairman never does the work itself. When it gets an instruction, it breaks the job down, hires department employees (subagents) to handle each piece, reviews their reports, and reports the result back to you. The office org chart is drawn as ASCII art in a panel beside your terminal.

```
👔 사장 모드 ON · 근무중 3 · 완료 1 · 부서 3
          ┌──────────────┐
          │ 👔 사장 (나) │
          └───────┬──────┘
     ┌────────────┼───────────┐
┌────┴───┐  ┌─────┴────┐  ┌───┴──┐
│ 개발팀 │  │ 리서치팀 │  │ QA팀 │
└────┬───┘  └─────┬────┘  └───┬──┘
     │            │           │ QA팀 (근무중 1 · 완료 0 · 누적 1명)
     │            │           └ 과장·3년차 ● 회귀 테스트
     │            │ 리서치팀 (근무중 1 · 완료 0 · 누적 1명)
     │            └ 사원·1년차 ● 라이브러리 조사
     │ 개발팀 (근무중 1 · 완료 1 · 누적 2명)
     ├ 부장·5년차 ● 로그인 API 구현
     └ 과장·3년차 ✓ 테스트 정리
```

Legend (the labels in the chart are printed in Korean by the mod):

- 사장 = Chairman/CEO (this session)
- 부서 = department (개발팀 = Development, 리서치팀 = Research, QA팀 = QA)
- 직급 = rank, which is the model (사원, 과장, 부장 and so on; see the table below)
- 연차 = years of service, which is the effort level (1년차, 3년차, 5년차 and so on; see the table below)
- 근무중 = working, 완료 = done, 누적 = total hired so far

When the window is narrow, departments are stacked as a vertical tree instead.

```
👔 사장 (나)
├─ 개발팀 (근무중 1 · 완료 1 · 누적 2명)
│   ├─ 부장 · 5년차  ● 로그인 API 구현
│   └─ 과장 · 3년차  ✓ 테스트 정리
└─ QA팀 (근무중 1 · 완료 0 · 누적 1명)
    └─ 과장 · 3년차  ● 회귀 테스트
```

## Concepts

- **Chairman (사장)** = this Claude Code session. It plans, assigns, waits, reviews reports, and only reports back to you.
- **Employee** = each subagent launched through the Agent tool.
- **Department (부서)** = a kind of work. Development (개발팀), Research (리서치팀), QA (QA팀), Docs (문서팀), Design (디자인팀), and Infrastructure (인프라팀) are the defaults. If none fits, the Chairman creates a new department.
- **Rank (직급)** = model, **years of service (연차)** = effort.
- The `description` of an Agent call starts with `[department name] task`. The department name can be any department, in any language, not just the defaults above. Without the prefix, the employee is filed under 총무팀 (General Affairs).
- Non-conflicting work in the same department (different files, no ordering dependency) is handled by hiring several employees in parallel. Conflicting work goes to the same employee in sequence.

### Rank (직급, model)

| Model | Rank (직급) |
| --- | --- |
| haiku | 사원 (Staff) |
| sonnet | 과장 (Manager) |
| opus | 부장 (Director) |
| fable | 이사 (Executive Director) |
| unspecified / inherit | 실장 (Chief of Staff, reports directly to the Chairman) |

### Years of service (연차, effort)

| Effort | Years (연차) |
| --- | --- |
| low | 1년차 (year 1) |
| medium | 3년차 (year 3) |
| high | 5년차 (year 5) |
| xhigh | 7년차 (year 7) |
| max | 10년차 (year 10) |
| unspecified | 신입 (newcomer) |

If your CLAUDE.md or settings contain model or effort rules, those rules take precedence over the tables above.

## Commands

| Command | What it does |
| --- | --- |
| `/chairman` or `/chairman on` | Turns Chairman mode on. Opens the org chart panel and shows `👔 사장 모드` in the status line. |
| `/chairman off` | Turns Chairman mode off. Clears the status line and closes the panel. |
| `/chairman status` | Shows the current org chart as text in the reply. |

While Chairman mode is on:

- If the main session calls any tool other than delegation and coordination tools such as Agent, SendMessage, TaskStop, AskUserQuestion, TodoWrite, and ToolSearch, the call is refused with the reason "The Chairman does not do the work. Hand it to a [department] employee with the Agent tool."
- Tool calls made by employees (subagents) are never blocked.
- A line like `👔 CHAIRMAN · 근무중 N명 · 부서 K개` (N working, K departments) is shown above the prompt.
- The on/off state and the org chart (employee list, per-department totals) persist across mod reloads and session resumes. On resume, the org chart panel reopens automatically only in the fullscreen layout; otherwise open it with `/chairman status` or `/chairman`.
- Subagents launched while Chairman mode is off are not recorded in the org chart.

## Installation

From the prompt in a terminal session:

```
/plugin install chairman --marketplace oh-my-mintchoco/Chairman
```

When asked whether to add the marketplace, press `y`, then choose the install scope.

From a shell:

```
claude plugin install chairman --marketplace oh-my-mintchoco/Chairman
```

In the desktop app: **+** next to the prompt box, then **Plugins**, then **Add marketplace**, enter `oh-my-mintchoco/Chairman`, then **Add plugin**.

## License

MIT © 2026 oh-my-mintchoco
