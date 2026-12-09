import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'
import type { Engine } from 'claude-code/testing'

import { REPORT_FORMAT, STRINGS } from './i18n'
import { bigFigure, frameOf } from './avatar'

type EngineOptions = {
  result?: unknown
  spawnModel?: string
  opened?: unknown[]
  stops?: string[]
  installed?: readonly string[]
  spawned?: string[][]
  partnerOutput?: string
  envs?: unknown[]
  prompts?: Record<string, string>
  drop?: string
  agentHook?: (e: unknown) => Promise<unknown>
}

function engine(on: On, options: EngineOptions = {}) {
  const clock = mock.clock(on)
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__chairman__${e.name}` } }))
  on('ui.open', (_, e) => {
    options.opened?.push(e)
    return { value: { isPlaced: true } }
  })
  on('ui.close', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.invalidate', () => ({ value: undefined }))
  on('tool.offer', () => ({ isOffered: true }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', (_, e, next) =>
    String(e.tool).startsWith('mcp__') ? next(e) : e.tool === 'Agent' && options.agentHook !== undefined ? (options.agentHook(e) as never) : { result: options.result ?? {} },
  )
  on('agent.spawn', (_, e) => {
    if (options.prompts !== undefined) options.prompts[e.tool_use_id] = e.prompt
    return { model: options.spawnModel ?? 'claude-sonnet-5', agentId: `agent-${e.tool_use_id}` }
  })
  on('agent.report', (_, e) => ({ text: e.text }))
  on('prompt.submit', (_, e) => (options.drop !== undefined && e.text === options.drop ? { drop: 'dropped' } : { text: e.text, ...(e.context !== undefined ? { context: e.context } : {}) }))
  on('agent.call', (_, e) => {
    const input = e.input as { task_id?: string }
    if (e.tool === 'TaskStop' && input.task_id !== undefined) options.stops?.push(input.task_id)
    return { value: { result: {} } }
  })
  on('process.run', (_, e) => {
    const bin = e.argv[1] ?? ''
    const found = (options.installed ?? []).includes(bin)
    return {
      value: { exitCode: found ? 0 : 1, stdout: found ? `/usr/local/bin/${bin}\n` : '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false },
    }
  })
  on('process.spawn', async function* (_, e) {
    options.spawned?.push([...e.argv])
    options.envs?.push(e.env)
    yield { stream: 'stdout' as const, text: options.partnerOutput ?? 'partner answer' }
    return { value: { code: 0, signal: null } }
  })
  return clock
}

const RUN = {
  command: 'chairman',
  origin: { kind: 'composer' },
  presentation: { isFullscreen: false, columns: 100 },
} as const

const KO = { options: { language: 'ko' } } as const
const EN = { options: { language: 'en' } } as const

const PANE_PROPS = {
  title: 'Chairman',
  isFocused: false,
  placement: 'dock',
  view: {},
} as const

async function start($: Engine, cwd = '/') {
  await $.session.start({ cwd, surface: 'terminal', isInteractive: true })
}

async function mountPane($: Engine, bodyColumns: number, bodyRows = 20, surface: 'terminal' | 'desktop' | 'vscode' | 'mobile' = 'terminal') {
  return $.ui.mount({
    plugin: 'chairman',
    surface,
    component: 'Pane',
    requestId: 'chairman-office',
    props: { ...PANE_PROPS, bodyColumns, scroll: { offset: 0, bodyRows } },
  })
}

async function mountBand($: Engine) {
  return $.ui.mount({
    plugin: 'chairman',
    surface: 'terminal',
    component: 'AbovePrompt',
    props: { hasSurvey: false, bodyColumns: 100 } as never,
  })
}

function flat(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (node !== null && typeof node === 'object') return ((node as { children?: unknown[] }).children ?? []).map(flat).join('')
  return ''
}

function scrollBox(node: unknown): { children?: unknown[] } | undefined {
  if (node === null || typeof node !== 'object') return undefined
  const element = node as { props?: Record<string, unknown>; children?: unknown[] }
  if (element.props?.key === 'tower') return element
  for (const child of element.children ?? []) {
    const found = scrollBox(child)
    if (found !== undefined) return found
  }
  return undefined
}

async function paneRows(ui: { drawn: () => Promise<unknown> }): Promise<string[]> {
  return (scrollBox(await ui.drawn())?.children ?? []).map(flat)
}

function submit(text: string, kind = 'composer', command?: string, turnId?: string) {
  return {
    text,
    wait: false,
    origin: { kind },
    ...(command !== undefined ? { command: { name: command } } : {}),
    ...(turnId !== undefined ? { turnId } : {}),
  } as never
}

async function turn($: Engine, turnId: string) {
  await $.turn.start({ text: '', turnId } as never)
}

async function turnOn($: Engine) {
  const opened = await $.command.run({ ...RUN, args: 'on' })
  await $.tool.call({ tool: 'mcp__chairman__Brief', plan: 'test plan' } as never)
  return opened
}

async function status($: Engine): Promise<string> {
  return (await $.command.run({ ...RUN, args: 'status' })).text ?? ''
}

async function hire($: Engine, description: string, model: string, effort: string, extra: Record<string, unknown> = {}) {
  return $.tool.call({ tool: 'Agent', description, prompt: 'x', model, effort, ...extra } as never)
}

async function spawn($: Engine, id: string, parentModel = 'claude-opus-5-5', parentAgentId?: string) {
  await $.agent.spawn({
    tool_use_id: id,
    prompt: 'x',
    description: 'x',
    subagentType: 'general-purpose',
    provider: { plugin: 'engine' },
    parentModel,
    background: true,
    fork: false,
    ...(parentAgentId !== undefined ? { parentAgentId } : {}),
  } as never)
}

async function report($: Engine, agentId: string, outcome: 'completed' | 'failed' = 'completed') {
  await $.agent.report({ agentId, subagentType: 'general-purpose', provider: { plugin: 'engine' }, status: outcome, text: 'done' } as never)
}

const LAUNCHED = { result: { status: 'async_launched', agentId: 'bg' } }

test('/chairman turns the mode on and off', KO, async ($, on) => {
  engine(on)
  await start($)

  const opened = await $.command.run({ ...RUN, args: '' })
  expect(opened.text).toContain('사장 모드를 켰습니다')
  expect(opened.text).toContain('아직 직원이 없습니다')
  expect(opened.context?.[0]).toContain('Chairman mode')
  expect(opened.context?.[0]).toContain('[개발팀]')

  expect(await status($)).toContain('👔 사장 모드 ON')

  const closed = await $.command.run({ ...RUN, args: 'off' })
  expect(closed.text).toContain('사장 모드를 껐습니다')
  expect(await status($)).toContain('사장 모드 OFF')
})

test('the default language is Korean', async ($, on) => {
  engine(on)
  await start($)
  const opened = await $.command.run({ ...RUN, args: 'on' })
  expect(opened.text).toContain('사장 모드를 켰습니다')
})

test('English replies, chart, deny reason and system prompt', EN, async ($, on) => {
  engine(on)
  await start($)

  const opened = await $.command.run({ ...RUN, args: 'on' })
  expect(opened.text).toContain('Chairman mode is on')
  expect(opened.text).toContain('No employees yet')
  expect(opened.context?.[0]).toContain('[Engineering] Implement the login API')
  expect(opened.context?.[0]).toContain('| opus | Director | VP |')

  const during = await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect(during.deny ?? (during.isError ? during.text : undefined)).toContain('The Chairman does not do the work directly')

  await hire($, '[Engineering] Build the login API', 'opus', 'high')
  await $.tool.call({ tool: 'Agent', description: 'no prefix', prompt: 'x', model: 'haiku' })
  const text = await status($)
  expect(text).toContain('💻 Engineering │')
  expect(text).toContain('📋 General Affairs │')
  expect(text).toMatch(/[A-Z][a-z]+ 【VP】 5y ✓ Build the login API/)
  expect(text).toMatch(/[A-Z][a-z]+ \[Associate\] new hire ✓ no prefix/)
  expect(text).toContain('📨 Reporting: General Affairs')

  const usage = await $.command.run({ ...RUN, args: 'what' })
  expect(usage.text).toContain('Usage: /chairman [on|off|status|auto|partners|demo|approvals]')
  expect(usage.text).toContain('/chairman approve|reject <id> [note]')
  expect(usage.text).toContain('/chairman name <company|--auto>')
  const closed = await $.command.run({ ...RUN, args: 'off' })
  expect(closed.text).toBe('Chairman mode is off. This session now does the work itself.')
  expect(closed.context?.[0]).toContain('no longer apply')
})

test('auto follows the Claude Code language setting before the OS locale', { options: { language: 'auto' } }, async ($, on) => {
  engine(on)
  on('settings.read', () => ({ value: { language: '한국어' } }))
  mock.env(on, { LANG: 'en_US.UTF-8' })
  await start($)
  const opened = await $.command.run({ ...RUN, args: 'on' })
  expect(opened.text).toContain('사장 모드를 켰습니다')
})

test('auto falls back to the OS locale', { options: { language: 'auto' } }, async ($, on) => {
  engine(on)
  on('settings.read', () => ({ value: {} }))
  mock.env(on, { LANG: 'ja_JP.UTF-8' })
  await start($)
  const opened = await $.command.run({ ...RUN, args: 'on' })
  expect(opened.text).toContain('社長モードをオンにしました')
  expect(opened.context?.[0]).toContain('[開発部]')
})

test('auto falls back to English when nothing matches', { options: { language: 'auto' } }, async ($, on) => {
  engine(on)
  on('settings.read', () => ({ value: { language: 'klingon' } }))
  mock.env(on, { LANG: 'C' })
  await start($)
  const opened = await $.command.run({ ...RUN, args: 'on' })
  expect(opened.text).toContain('Chairman mode is on')
})

test('zh-CN replies', { options: { language: 'zh-CN' } }, async ($, on) => {
  engine(on)
  await start($)
  const opened = await $.command.run({ ...RUN, args: 'on' })
  expect(opened.text).toContain('已开启董事长模式')
})

test('the main session is refused work while the mode is on', KO, async ($, on) => {
  engine(on)
  await start($)

  const before = await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect(before.deny).toBeUndefined()

  await turnOn($)
  const during = await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect(during.deny ?? (during.isError ? during.text : undefined)).toContain('사장은 직접 일하지 않습니다')

  const asked = await $.tool.call({ tool: 'AskUserQuestion', questions: [] } as never)
  expect(asked.deny).toBeUndefined()

  await $.command.run({ ...RUN, args: 'off' })
  const after = await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect(after.deny).toBeUndefined()
  expect(after.isError).toBeUndefined()
})

test('a subagent keeps working while the mode is on', KO, async ($, on) => {
  engine(on)
  await start($)
  await turnOn($)

  const ran = await $.tool.call({ tool: 'Bash', command: 'ls', agentId: 'a1' })
  expect(ran.deny).toBeUndefined()
  expect(ran.isError).toBeUndefined()
})

test('an Agent call hires an employee into its department', KO, async ($, on) => {
  engine(on)
  await start($)
  await turnOn($)

  await hire($, '[개발팀] 로그인 API 구현', 'opus', 'high')
  await $.tool.call({ tool: 'Agent', description: '이름 없는 일', prompt: 'x', model: 'sonnet' })

  const text = await status($)
  expect(text).toContain('💻 개발팀 │')
  expect(text).toContain('📋 총무팀 │')
  expect(text).toMatch(/【상무】 5년차 ✓ 로그인 API 구현/)
  expect(text).toMatch(/\[과장\] 신입 ✓ 이름 없는 일/)
})

test('the Agent call model and effort pass through untouched', KO, async ($, on) => {
  const seen: unknown[] = []
  on('tool.call', { tool: 'Agent' }, (_, e) => {
    seen.push({ model: e.model, effort: e.effort })
    return { result: {} }
  })
  engine(on)
  await start($)
  await turnOn($)
  await hire($, '[개발팀] 어려운 일', 'fable', 'max')
  expect(seen).toEqual([{ model: 'fable', effort: 'max' }])
})

test('the office pane draws the building on every surface', KO, async ($, on) => {
  engine(on)
  await start($)
  await turnOn($)
  await hire($, '[QA팀] 회귀 테스트', 'haiku', 'low')

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await mountPane($, 60, 20, surface)
    const rows = await paneRows(ui)
    expect(rows.some(row => row.includes('🧪 QA팀'))).toBe(true)
    expect(rows.some(row => /\S+ 사원 {2}📨/.test(row))).toBe(true)
    expect(rows.some(row => row.includes('사장 (나)'))).toBe(true)
    expect(rows.some(row => row.includes('1F │  로비'))).toBe(true)
    expect((await ui.findAll({ type: 'Button' })).some(found => found.key === 'room:division:QA팀#1')).toBe(true)
    await ui.unmount()
  }
})

test('Agent calls made while the mode is off are not recorded', KO, async ($, on) => {
  engine(on)
  await start($)
  await hire($, '[개발팀] 예전 일', 'opus', 'high')
  await turnOn($)
  const text = await status($)
  expect(text).toContain('아직 직원이 없습니다')
  expect(text).not.toContain('예전 일')
})

test('an employee hired without a model takes the rank of the model it runs on', KO, async ($, on) => {
  engine(on, LAUNCHED)
  await start($)
  await turnOn($)
  await $.tool.call({ tool: 'Agent', description: '[리서치팀] 조사', prompt: 'x', effort: 'low', tool_use_id: 'tu1' } as never)
  await spawn($, 'tu1')
  const text = await status($)
  expect(text).toContain('[과장] 1년차')
  expect(text).not.toContain('⭐')
})

test('an employee on a higher model than the chairman is marked as a scout', KO, async ($, on) => {
  engine(on, { spawnModel: 'claude-fable-5' })
  await start($)
  await turnOn($)
  await hire($, '[개발팀] 설계', 'fable', 'max', { tool_use_id: 'tu9' })
  await spawn($, 'tu9', 'claude-sonnet-5')
  const text = await status($)
  expect(text).toContain('⭐ 스카우트 1')
  expect(text).toMatch(/⭐\S+ ★부사장★ 10년차/)
})

test('employees get distinct Korean names that stay put', KO, async ($, on) => {
  engine(on)
  await start($)
  await turnOn($)
  for (let i = 0; i < 6; i++) await hire($, `[개발팀] 일 ${i}`, 'opus', 'high')
  const first = await status($)
  const names = [...first.matchAll(/[├└] (?:📨 )?(\S+) 【상무】 5년차/g)].map(match => match[1])
  expect(names.length).toBe(6)
  expect(new Set(names).size).toBe(6)
  for (const name of names) expect(name).toMatch(/^[가-힣]+$/)
  expect(await status($)).toBe(first)
  const ui = await mountPane($, 120, 40)
  const rows = (await paneRows(ui)).join('\n')
  for (const name of names) expect(rows).toContain(`${name ?? ''} 상무`)
  await ui.unmount()
})

test('employees get English names in English', EN, async ($, on) => {
  engine(on)
  await start($)
  await turnOn($)
  await hire($, '[Research] Read the code', 'sonnet', 'low')
  expect(await status($)).toMatch(/└ (📨 )?[A-Z][a-z]+ \[Manager\] 1y ✓ Read the code/)
})

test('a finished employee reports to the chairman until the next prompt', KO, async ($, on) => {
  engine(on)
  await start($)
  await turnOn($)
  await hire($, '[개발팀] 로그인 API 구현', 'opus', 'high')
  await hire($, '[QA팀] 회귀 테스트', 'haiku', 'low')

  const text = await status($)
  const lines = text.split('\n')
  expect(lines[1]).toMatch(/^📨 보고: QA팀 \S+ \[사원\] 1년차 — 회귀 테스트$/)
  expect(lines[2]).toMatch(/^📨 보고: 개발팀 \S+ 【상무】 5년차 — 로그인 API 구현$/)
  expect(text).toContain('│ 📨 🧪 QA팀 │')

  const band = await mountBand($)
  expect((await band.find({ type: 'Text' }))?.text).toMatch(/👔 CHAIRMAN · 근무중 0명 · 부서 2개 · 🤖 자율 · 📨 QA팀 \S+ 보고/)
  await band.unmount()

  await $.prompt.submit(submit('다음 지시'))
  expect(await status($)).not.toContain('📨')
})

test('a background employee reports through agent.report', KO, async ($, on) => {
  engine(on, { result: { status: 'async_launched', agentId: 'bg-1' } })
  await start($)
  await turnOn($)
  await hire($, '[문서팀] README 정리', 'sonnet', 'medium')
  const working = await status($)
  expect(working).toContain('● README 정리')
  expect(working).not.toContain('📨')

  await report($, 'bg-1')
  const reported = await status($)
  expect(reported).toMatch(/📨 보고: 문서팀 \S+ \[과장\] 3년차 — README 정리/)
  expect(reported).toContain('✓ README 정리')
})

test('the working marker blinks while someone works and stops after', KO, async ($, on) => {
  const clock = engine(on, { result: { status: 'async_launched', agentId: 'bg-2' } })
  await start($)
  await turnOn($)
  await hire($, '[개발팀] 긴 작업', 'opus', 'high')

  const ui = await mountPane($, 100, 30)
  await ui.press({ key: 'room:division:개발팀#1' })
  const marker = async () => (await ui.findAll({ type: 'Text' })).find(found => found.text === '●')
  const phases: boolean[] = []
  for (let i = 0; i < 4; i++) {
    const found = await marker()
    expect(found).toBeDefined()
    phases.push(found?.props.dimColor === true)
    await clock.advance(600)
  }
  expect(phases).toEqual([false, true, false, true])

  await report($, 'bg-2')
  await clock.advance(600)
  const settled = (await ui.findAll({ type: 'Text' })).map(found => `${found.text}:${String(found.props.dimColor)}`).join('|')
  await clock.advance(1800)
  expect((await ui.findAll({ type: 'Text' })).map(found => `${found.text}:${String(found.props.dimColor)}`).join('|')).toBe(settled)
  expect(await marker()).toBeUndefined()
  await ui.unmount()
})

test('the working pose advances one frame per 600 ms tick and restarts at frame 0 after everyone stops', KO, async ($, on) => {
  let ticks = 0
  const counting = ((event: string, ...rest: unknown[]) => {
    const last = rest.length - 1
    const handler = rest[last] as (...args: unknown[]) => unknown
    if (event === 'clock.every' && typeof handler === 'function') {
      rest[last] = (...args: unknown[]) => {
        if ((args[1] as { ms?: number } | undefined)?.ms === 600) ticks++
        return handler(...args)
      }
    }
    return (on as unknown as (...all: unknown[]) => unknown)(event, ...rest)
  }) as unknown as On
  const clock = engine(counting, { result: { status: 'async_launched', agentId: 'bg-3' } })
  await start($)
  await turnOn($)
  await hire($, '[개발팀] 긴 작업', 'sonnet', 'low')
  const ui = await mountPane($, 100, 40)
  await ui.press({ key: 'room:division:개발팀#1' })
  const arms = bigFigure('work', undefined, 'clawd', 0)[1][0].slice(1, -1)
  const poses = ['mid', 'left', 'mid', 'right'] as const
  const pose = async (): Promise<string> => {
    const rows = (await paneRows(ui)).join('\n')
    const found = poses.find((_, frame) => rows.includes(bigFigure('work', undefined, 'clawd', frame)[1][0]))
    expect(rows).toContain(arms)
    return found ?? '-'
  }
  const dim = async (): Promise<boolean> => (await ui.findAll({ type: 'Text' })).find(found => found.text === '●')?.props.dimColor === true
  const seen: string[] = []
  const phases: boolean[] = []
  for (let i = 0; i < 5; i++) {
    seen.push(await pose())
    phases.push(await dim())
    await clock.advance(600)
  }
  expect(seen).toEqual(['mid', 'left', 'mid', 'right', 'mid'])
  expect(phases).toEqual([false, true, false, true, false])
  expect(Array.from({ length: 5 }, (_, i) => frameOf(i))).toEqual([0, 1, 2, 3, 0])
  expect(ticks).toBeGreaterThanOrEqual(5)
  await report($, 'bg-3')
  await clock.advance(600)
  const settled = (await paneRows(ui)).join('\n')
  const stopped = ticks
  await clock.advance(6000)
  expect(ticks).toBe(stopped)
  expect((await paneRows(ui)).join('\n')).toBe(settled)
  await hire($, '[개발팀] 다음 작업', 'sonnet', 'low', { tool_use_id: 'next' })
  expect(await pose()).toBe('mid')
  expect(await dim()).toBe(false)
  await clock.advance(600)
  expect(await pose()).toBe('left')
  await ui.unmount()
})

test('the pane centers the chart block and opens large', KO, async ($, on) => {
  const opened: unknown[] = []
  engine(on, { opened })
  await start($)
  await turnOn($)
  expect(opened[0]).toMatchObject({ id: 'chairman-office', rows: 400, columns: 400, placement: 'full' })
  await hire($, '[개발팀] 로그인', 'opus', 'high')
  await hire($, '[QA팀] 회귀', 'haiku', 'low')

  const ui = await mountPane($, 140, 60)
  const rows = await paneRows(ui)
  const lead = (row: string) => row.length - row.trimStart().length
  expect(rows.some(row => row.includes('🏢  본사 빌딩'))).toBe(true)
  expect(Math.min(...rows.filter(row => row.trim() !== '').map(lead))).toBeGreaterThan(10)
  await ui.unmount()
})

test('autonomous direction is on by default and toggles', KO, async ($, on) => {
  engine(on)
  await start($)
  const opened = await $.command.run({ ...RUN, args: 'on' })
  expect(opened.context?.[0]).toContain('## Autonomous direction: ON')
  expect(await status($)).toContain('🤖 자율')

  const off = await $.command.run({ ...RUN, args: 'auto' })
  expect(off.text).toContain('자율 지시를 껐습니다')
  expect(off.context?.[0]).toContain('## Autonomous direction: OFF')
  expect(await status($)).not.toContain('🤖 자율')
  const band = await mountBand($)
  expect((await band.find({ type: 'Text' }))?.text).not.toContain('🤖')
  await band.unmount()

  const back = await $.command.run({ ...RUN, args: 'auto on' })
  expect(back.text).toContain('자율 지시를 켰습니다')
  const reminded = await $.prompt.submit(submit('일 해'))
  expect(JSON.stringify(reminded)).toContain('[자율 지시 ON]')
})

test('two-level departments roll up counts and draw team subtrees', KO, async ($, on) => {
  engine(on)
  await start($)
  await turnOn($)
  await hire($, '[개발본부/백엔드팀] API', 'opus', 'high')
  await hire($, '[개발본부/백엔드팀] DB', 'sonnet', 'medium')
  await hire($, '[개발본부/프론트엔드팀] 화면', 'sonnet', 'low')
  await hire($, '[개발본부/플랫폼실/결제/깊은] 결제', 'haiku', 'low')
  const text = await status($)
  expect(text).toContain('💻 개발본부 │')
  expect(text).toContain('💻 개발본부 (근무중 0 · 완료 4 · 누적 4명)')
  expect(text).toContain('백엔드팀 (근무중 0 · 완료 2 · 누적 2명)')
  expect(text).toContain('프론트엔드팀 (근무중 0 · 완료 1 · 누적 1명)')
  expect(text).toContain('└ 📨 ▸ 플랫폼실\n           └ 📨 결제/깊은 (근무중 0 · 완료 1 · 누적 1명)')
  expect(text).toContain('부서 1')
})

test('fire by name, by department, done and all; ambiguity asks', KO, async ($, on) => {
  const stops: string[] = []
  engine(on, { stops, result: { status: 'async_launched', agentId: 'x' } })
  await start($)
  await turnOn($)
  await hire($, '[개발팀] 로그인', 'opus', 'high', { tool_use_id: 't1' })
  await spawn($, 't1')
  await hire($, '[QA팀] 회귀', 'haiku', 'low', { tool_use_id: 't2' })
  await spawn($, 't2')
  await hire($, '[문서팀] README', 'sonnet', 'low', { tool_use_id: 't3' })
  await spawn($, 't3')
  await report($, 'agent-t3')

  const before = await status($)
  const name = /[├└] (?:📨 )?(\S+) 【상무】 5년차 ● 로그인/.exec(before)?.[1] ?? ''
  expect(name).not.toBe('')

  const fired = await $.command.run({ ...RUN, args: `해고 ${name}` })
  expect(fired.text).toContain('🔥 1명 해고')
  expect(fired.text).toContain('근무중 1명 중단')
  expect(stops).toEqual(['agent-t1'])
  expect(fired.context?.[0]).toContain('The user fired these employees')
  const after = await status($)
  expect(after).not.toContain('로그인')
  expect(after).toContain('해고 1')

  const done = await $.command.run({ ...RUN, args: 'fire done' })
  expect(done.text).toContain('🔥 1명 해고')
  expect(await status($)).not.toContain('README')

  const none = await $.command.run({ ...RUN, args: 'fire 없는사람' })
  expect(none.text).toContain('해당하는 직원이 없습니다')

  const ask = await $.command.run({ ...RUN, args: 'fire QA팀' })
  expect(ask.text).toContain('/chairman fire QA팀 확인')
  expect(stops).toEqual(['agent-t1'])
  expect(await status($)).toContain('회귀')

  const byDept = await $.command.run({ ...RUN, args: 'fire QA팀 확인' })
  expect(byDept.text).toContain('🔥 1명 해고')
  expect(stops).toEqual(['agent-t1', 'agent-t2'])
})

test('fire all asks first while anyone is working', KO, async ($, on) => {
  const stops: string[] = []
  engine(on, { stops, result: { status: 'async_launched', agentId: 'x' } })
  await start($)
  await turnOn($)
  await hire($, '[개발팀] 하나', 'opus', 'high', { tool_use_id: 'a1' })
  await spawn($, 'a1')
  const ask = await $.command.run({ ...RUN, args: '해고 전체' })
  expect(ask.text).toContain('/chairman 해고 전체 확인')
  expect(stops).toEqual([])
  const sure = await $.command.run({ ...RUN, args: '해고 전체 --yes' })
  expect(sure.text).toContain('🔥 1명 해고')
  expect(stops).toEqual(['agent-a1'])
})

test('an ambiguous name lists the matches and fires nobody', KO, async ($, on) => {
  engine(on)
  await start($)
  await turnOn($)
  await hire($, '[개발팀] 하나', 'opus', 'high')
  await hire($, '[QA팀] 둘', 'opus', 'high')
  const reply = await $.command.run({ ...RUN, args: 'fire 개발팀/없는이름' })
  expect(reply.text).toContain('해당하는 직원이 없습니다')
  const ask = await $.command.run({ ...RUN, args: 'fire all' })
  expect(ask.text).toContain('/chairman fire all 확인')
  const both = await $.command.run({ ...RUN, args: 'fire all 확인' })
  expect(both.text).toContain('🔥 2명 해고')
})

test('disband asks first for working or whole divisions, and removes the unit', KO, async ($, on) => {
  const stops: string[] = []
  engine(on, { stops, result: { status: 'async_launched', agentId: 'x' } })
  await start($)
  await turnOn($)
  await hire($, '[개발본부/백엔드팀] API', 'opus', 'high', { tool_use_id: 'd1' })
  await spawn($, 'd1')
  await hire($, '[개발본부/프론트엔드팀] 화면', 'sonnet', 'low', { tool_use_id: 'd2' })
  await spawn($, 'd2')
  await report($, 'agent-d2')

  const front = await $.command.run({ ...RUN, args: '폭파 개발본부/프론트엔드팀' })
  expect(front.text).toBe('💥 개발본부/프론트엔드팀 폭파! 직원 1명 해고')
  expect(await status($)).not.toContain('프론트엔드팀')

  const ask = await $.command.run({ ...RUN, args: '폭파 개발본부/백엔드팀' })
  expect(ask.text).toContain('/chairman 폭파 개발본부/백엔드팀 확인')
  expect(stops).toEqual([])
  expect(await status($)).toContain('백엔드팀')

  const yes = await $.command.run({ ...RUN, args: '폭파 개발본부/백엔드팀 확인' })
  expect(yes.text).toBe('💥 개발본부/백엔드팀 폭파! 직원 1명 해고 (근무중 1명 중단)')
  expect(stops).toEqual(['agent-d1'])
  const text = await status($)
  expect(text).not.toContain('백엔드팀')
  expect(text).toContain('아직 직원이 없습니다')

  await hire($, '[개발본부/백엔드팀] 다시', 'opus', 'high')
  const division = await $.command.run({ ...RUN, args: 'disband 개발본부' })
  expect(division.text).toContain('확인')
  const sure = await $.command.run({ ...RUN, args: 'disband 개발본부 --yes' })
  expect(sure.text).toContain('💥 개발본부 폭파!')
})

test('the Partner tool runs the partner CLI with argv and returns a string', KO, async ($, on) => {
  const spawned: string[][] = []
  engine(on, { installed: ['agy'], spawned, partnerOutput: 'looks good' })
  await start($)
  await turnOn($)
  const allowed = await $.tool.call({ tool: 'mcp__chairman__Partner', partner: 'agy', task: 'review "a; rm -rf /" safely', department: 'QA팀' } as never)
  expect(allowed.deny).toBeUndefined()
  expect(typeof allowed.result).toBe('string')
  expect(allowed.result).toContain('looks good')
  expect(allowed.result).toContain('Antigravity (agy) delivered')
  expect(spawned).toEqual([['agy', '-p', 'review "a; rm -rf /" safely']])
  const text = await status($)
  expect(text).toContain('🤝 Antigravity')
  expect(text).toContain('✓ review')
  expect(text).toContain('(QA팀 발주)')
  expect(text).toContain('📨 납품: Antigravity')

  const missing = await $.tool.call({ tool: 'mcp__chairman__Partner', partner: 'codex', task: 'x' } as never)
  expect(missing.deny ?? missing.text).toContain('not available')
})

test('a partner CLI run from a subagent Bash call is tracked, and fire terminates the partner', KO, async ($, on) => {
  engine(on, { installed: ['agy'], result: { status: 'async_launched', agentId: 'x' } })
  await start($)
  await turnOn($)
  await hire($, '[QA팀] 교차 검증', 'sonnet', 'low', { tool_use_id: 'q1' })
  await spawn($, 'q1')
  const refused = await $.tool.call({ tool: 'Bash', command: 'agy -p "check this"', agentId: 'agent-q1' } as never)
  expect(refused.deny).toBe(STRINGS.ko.partnerViaProcurement)
  expect(await status($)).not.toContain('🤝 Antigravity')
  await hire($, '[구매팀] 발주', 'sonnet', 'low', { tool_use_id: 'b1' })
  await spawn($, 'b1')
  await $.tool.call({ tool: 'Bash', command: 'agy -p "check this"', agentId: 'agent-b1' } as never)
  expect(await status($)).toContain('🤝 Antigravity')

  const partners = await $.command.run({ ...RUN, args: 'partners' })
  expect(partners.text).toContain('Antigravity (agy, agy): 사용 가능')
  expect(partners.text).toContain('npm install -g @openai/codex')

  const fired = await $.command.run({ ...RUN, args: 'disband agy' })
  expect(fired.text).toContain('💥 Antigravity 협력 관계 폭파!')
  expect(await status($)).not.toContain('🤝 Antigravity')
})

test('the demo fills a sample office and clears again', KO, async ($, on) => {
  const opened: unknown[] = []
  engine(on, { opened })
  await start($)
  const demo = await $.command.run({ ...RUN, args: '데모' })
  expect(demo.isTextDisplayOnly).toBe(true)
  expect(demo.text).toContain('데모 사무실을 채웠습니다')
  expect(opened.length).toBe(1)
  const text = await status($)
  expect(text).toContain('개발본부')
  expect(text).toContain('⭐')
  expect(text).toContain('📨 보고')
  expect(text).toContain('🤝 Codex')
  expect(text).toContain('✗')
  const off = await $.command.run({ ...RUN, args: 'demo off' })
  expect(off.text).toContain('데모 데이터를 지웠습니다')
  const cleared = await status($)
  expect(cleared).toContain('아직 직원이 없습니다')
  expect(cleared).not.toContain('Codex')
})

test('a lead hires interns from its own loop; they linger, vanish and are counted apart', KO, async ($, on) => {
  const stops: string[] = []
  const clock = engine(on, { stops, result: { status: 'async_launched', agentId: 'x' } })
  await start($)
  await turnOn($)
  await hire($, '[개발본부/백엔드팀] (팀장) API', 'opus', 'high', { tool_use_id: 'L' })
  await spawn($, 'L')
  await hire($, '[개발본부/백엔드팀] DB', 'sonnet', 'medium', { tool_use_id: 'M' })
  await spawn($, 'M')
  await hire($, 'grep 조사', 'haiku', 'low', { tool_use_id: 'I', agentId: 'agent-L' })
  await spawn($, 'I', 'claude-opus-5-5', 'agent-L')

  const text = await status($)
  expect(text).toMatch(/【상무】 5년차 · 팀장 ● API/)
  expect(text).toContain('↳ 인턴')
  expect(text).toContain('● grep 조사')
  expect(text).toContain('인턴 1명 거쳐감')
  expect(text).toContain('누적 2명')

  const denied = await hire($, '[개발본부/백엔드팀] 더 깊이', 'haiku', 'low', { agentId: 'agent-I' })
  expect(denied.deny ?? denied.text).toContain('인턴은 채용할 수 없습니다')

  await report($, 'agent-I')
  expect(await status($)).toContain('✓ grep 조사')
  await clock.advance(5000)
  const gone = await status($)
  expect(gone).not.toContain('grep 조사')
  expect(gone).toContain('인턴 1명 거쳐감')

  await hire($, '조회', 'haiku', 'low', { tool_use_id: 'I2', agentId: 'agent-L' })
  await spawn($, 'I2', 'claude-opus-5-5', 'agent-L')
  const name = /[├└] (?:📨 )?(\S+) 【상무】 5년차 · 팀장/.exec(await status($))?.[1] ?? ''
  const fired = await $.command.run({ ...RUN, args: `fire ${name}` })
  expect(fired.text).toContain('🔥 2명 해고')
  expect(stops).toEqual(['agent-L', 'agent-I2'])
  const after = await status($)
  expect(after).not.toContain('조회')
  expect(after).toContain('DB')
})

test('a background employee reporting to a lead goes home ten minutes later, and the lead leaves last', KO, async ($, on) => {
  const clock = engine(on, { result: { status: 'async_launched', agentId: 'x' } })
  await start($)
  await turnOn($)
  await hire($, '[개발본부/백엔드팀] (팀장) API', 'opus', 'high', { tool_use_id: 'L' })
  await spawn($, 'L')
  await hire($, '[개발본부/백엔드팀] DB', 'sonnet', 'medium', { tool_use_id: 'S' })
  await spawn($, 'S')
  await $.agent.report({ agentId: 'agent-S', parentAgentId: 'agent-L', subagentType: 'general-purpose', provider: { plugin: 'engine' }, status: 'completed', text: 'done' } as never)
  const reported = await status($)
  expect(reported).toContain('✓ DB')
  expect(reported).not.toMatch(/📨 보고: [^\n]*DB/)
  const ui = await mountPane($, 100, 40)
  await clock.advance(10 * 60 * 1000 + 5000)
  expect((await paneRows(ui)).join('\n')).toContain('퇴근 1')
  await report($, 'agent-L')
  await clock.advance(10 * 60 * 1000 + 5000)
  expect((await paneRows(ui)).join('\n')).toContain('퇴근 2')
})

test('the Chairman can hire an intern itself with the (인턴) marker', KO, async ($, on) => {
  engine(on)
  await start($)
  await turnOn($)
  await hire($, '[QA팀] (인턴) 로그 정리', 'haiku', 'low')
  const text = await status($)
  expect(text).toContain('↳ 인턴')
  expect(text).toContain('인턴 1명 거쳐감')
  expect(text).not.toContain('누적 1명')
})

test('SendMessage re-engages an employee: back to working with a counter', KO, async ($, on) => {
  engine(on, { result: { status: 'async_launched', agentId: 'x' } })
  await start($)
  await turnOn($)
  await hire($, '[개발팀] 로그인', 'opus', 'high', { tool_use_id: 'r1' })
  await spawn($, 'r1')
  await report($, 'agent-r1')
  expect(await status($)).toContain('✓ 로그인')

  await $.tool.call({ tool: 'SendMessage', to: 'agent-r1', message: '테스트도 추가해 주세요' } as never)
  const once = await status($)
  expect(once).toContain('↻1 ● 로그인')
  const name = /[├└] (\S+) 【상무】 5년차/.exec(once)?.[1] ?? ''
  await report($, 'agent-r1')
  await $.tool.call({ tool: 'SendMessage', to: name, message: '하나 더' } as never)
  expect(await status($)).toContain('↻2 ● 로그인')
})

test('the company is named after the folder, then by the Company tool, and the user wins', KO, async ($, on) => {
  engine(on, { installed: ['agy'] })
  await start($, '/Users/someone/payments-app')
  await turnOn($)
  expect(await status($)).toContain('🏢 Payments App 주식회사')

  const named = await $.tool.call({ tool: 'mcp__chairman__Company', name: '페이플로우', partners: { agy: '원장 연구소' } } as never)
  expect(typeof named.result).toBe('string')
  expect(named.result).toContain('페이플로우')
  await $.tool.call({ tool: 'mcp__chairman__Partner', partner: 'agy', task: '검토' } as never)
  const themed = await status($)
  expect(themed).toContain('🏢 페이플로우')
  expect(themed).toContain('┌─ 페이플로우 ─')
  expect(themed).toContain('🤝 원장 연구소 (Antigravity)')
  expect(flat(await (await mountBand($)).drawn())).toContain('원장 연구소 (Antigravity)')

  const mine = await $.command.run({ ...RUN, args: 'name 내 회사' })
  expect(mine.text).toContain('"내 회사"')
  const kept = await $.tool.call({ tool: 'mcp__chairman__Company', name: '다른 이름' } as never)
  expect(kept.result).toContain("Kept the user's company name")
  expect(await status($)).toContain('🏢 내 회사')

  await $.command.run({ ...RUN, args: 'name --auto' })
  await $.tool.call({ tool: 'mcp__chairman__Company', name: '다른 이름' } as never)
  expect(await status($)).toContain('🏢 다른 이름')
})

test('only engine continuations count autonomous cycles; a typed command resets them', KO, async ($, on) => {
  engine(on)
  await start($)
  await turnOn($)
  const first = await $.prompt.submit(submit('작업 알림', 'task-notification'))
  expect(JSON.stringify(first)).toContain('자율 후속 1회째(최대 5회)')
  await turn($, 'c1')
  const typed = await $.prompt.submit(submit('/chairman status', 'composer', 'chairman'))
  expect(JSON.stringify(typed)).not.toContain('자율 후속')
  await turn($, 'u1')
  const again = await $.prompt.submit(submit('작업 알림', 'task-notification'))
  expect(JSON.stringify(again)).toContain('자율 후속 1회째(최대 5회)')
  for (let i = 0; i < 3; i++) {
    await turn($, `c${i + 2}`)
    await $.prompt.submit(submit('작업 알림', 'auto-continuation'))
  }
  await turn($, 'c5')
  const capped = await $.prompt.submit(submit('작업 알림', 'scheduled-trigger'))
  expect(JSON.stringify(capped)).toContain('자율 순환 상한에 도달했습니다(사용자 입력 없이 후속 5/5회)')
})

test('five employees finishing in one turn count one autonomous cycle', KO, async ($, on) => {
  engine(on)
  await start($)
  await turnOn($)
  await $.prompt.submit(submit('일 해'))
  await turn($, 'u1')
  const notes: string[] = []
  notes.push(JSON.stringify(await $.prompt.submit(submit('작업 알림', 'task-notification'))))
  for (let i = 0; i < 4; i++) notes.push(JSON.stringify(await $.prompt.submit(submit('작업 알림', 'task-notification'))))
  await turn($, 'c1')
  for (let i = 0; i < 5; i++) notes.push(JSON.stringify(await $.prompt.submit(submit('작업 알림', 'task-notification', undefined, 'c1'))))
  expect(notes.filter(note => note.includes('자율 후속')).length).toBe(1)
  expect(notes[0]).toContain('자율 후속 1회째(최대 5회)')
  await turn($, 'c2')
  const next = await $.prompt.submit(submit('작업 알림', 'task-notification'))
  expect(JSON.stringify(next)).toContain('자율 후속 2회째(최대 5회)')
  await $.prompt.submit(submit('주인 핑', 'slack-ping'))
  await turn($, 'u2')
  const reset = await $.prompt.submit(submit('작업 알림', 'task-notification'))
  expect(JSON.stringify(reset)).toContain('자율 후속 1회째(최대 5회)')
})

test('the Partner and Company tools are hidden and refused while the mode is off', KO, async ($, on) => {
  const spawned: string[][] = []
  engine(on, { installed: ['agy'], spawned })
  await start($)
  const offer = (tool: string) => $.tool.offer({ tool, provider: { plugin: 'chairman' }, for: 'list' } as never)
  expect((await offer('mcp__chairman__Partner')).isOffered).toBe(false)
  expect((await offer('mcp__chairman__Company')).isOffered).toBe(false)
  expect((await offer('Bash')).isOffered).toBe(true)
  const partner = await $.tool.call({ tool: 'mcp__chairman__Partner', partner: 'agy', task: 'x' } as never)
  expect(partner.deny ?? partner.text).toContain('Chairman mode is off')
  const named = await $.tool.call({ tool: 'mcp__chairman__Company', name: '몰래' } as never)
  expect(named.deny ?? named.text).toContain('Chairman mode is off')
  expect(spawned).toEqual([])
  await turnOn($)
  expect((await offer('mcp__chairman__Partner')).isOffered).toBe(true)
  expect(await status($)).not.toContain('몰래')
})

test('only leads and heads hire interns; another employee is told to ask its lead', KO, async ($, on) => {
  engine(on, { result: { status: 'async_launched', agentId: 'x' } })
  await start($)
  await turnOn($)
  await hire($, '[개발본부/백엔드팀] (팀장) API', 'opus', 'high', { tool_use_id: 'L' })
  await spawn($, 'L')
  await hire($, '[개발본부/백엔드팀] DB', 'sonnet', 'medium', { tool_use_id: 'M' })
  await spawn($, 'M')
  const denied = await hire($, '조사', 'haiku', 'low', { tool_use_id: 'X', agentId: 'agent-M' })
  expect(denied.deny ?? denied.text).toContain('팀장에게 고용을 요청하세요')
  const text = await status($)
  expect(text).not.toContain('조사')
  expect(text).not.toContain('인턴 1명 거쳐감')
  const allowed = await hire($, '조회', 'haiku', 'low', { tool_use_id: 'Y', agentId: 'agent-L' })
  expect(allowed.deny).toBeUndefined()
  expect(await status($)).toContain('인턴 1명 거쳐감')
})

test('an unmarked lead is the top rank, with inherit ranked as the main model', KO, async ($, on) => {
  engine(on, { result: { status: 'async_launched', agentId: 'x' }, spawnModel: '' })
  await start($)
  await turnOn($)
  await hire($, '[QA팀] 회귀', 'sonnet', 'low', { tool_use_id: 'S' })
  await spawn($, 'S', 'claude-haiku-4')
  await $.tool.call({ tool: 'Agent', description: '[QA팀] 검토', prompt: 'x', tool_use_id: 'U' } as never)
  await spawn($, 'U', 'claude-haiku-4')
  const byInherit = await hire($, '조회', 'haiku', 'low', { agentId: 'agent-U' })
  expect(byInherit.deny ?? byInherit.text).toContain('팀장에게 고용을 요청하세요')
  const bySonnet = await hire($, '조회', 'haiku', 'low', { agentId: 'agent-S' })
  expect(bySonnet.deny).toBeUndefined()
})

test('disbanding a partner with working contracts asks first', KO, async ($, on) => {
  engine(on, { installed: ['agy'] })
  await start($)
  await turnOn($)
  await $.command.run({ ...RUN, args: 'demo' })
  const ask = await $.command.run({ ...RUN, args: '폭파 codex' })
  expect(ask.text).toContain('/chairman 폭파 codex 확인')
  expect(await status($)).toContain('🤝 Codex')
  const sure = await $.command.run({ ...RUN, args: '폭파 codex 확인' })
  expect(sure.text).toContain('💥 Codex 협력 관계 폭파!')
  expect(await status($)).not.toContain('🤝 Codex')
})

test('/chairman partners says why an auto-approving partner is gated', { options: { language: 'en' } }, async ($, on) => {
  engine(on, { installed: ['opencode'] })
  await start($)
  await turnOn($)
  const listed = await $.command.run({ ...RUN, args: 'partners' })
  expect(listed.text).toMatch(/OpenCode \(opencode, opencode\): unsafe by default \(.+\): add it to the partnerUnattended option/)
  const refused = await $.tool.call({ tool: 'mcp__chairman__Partner', partner: 'opencode', task: 'x' } as never)
  expect(refused.deny ?? refused.text).toContain('partnerUnattended')
})

test('goose runs with GOOSE_MODE=approve unless unattended', KO, async ($, on) => {
  const envs: unknown[] = []
  engine(on, { installed: ['goose'], envs })
  await start($)
  await turnOn($)
  await $.tool.call({ tool: 'mcp__chairman__Partner', partner: 'goose', task: 'x' } as never)
  expect(envs).toEqual([{ GOOSE_MODE: 'approve' }])
})

test('a missing effort falls through the call, the definition, the session, then the lower sub-title', KO, async ($, on) => {
  engine(on, { result: { status: 'async_launched', agentId: 'x' }, spawnModel: 'claude-opus-5-5' })
  on('agent.list', () => ({ value: [{ id: 'agent-D', effort: 'max' }] }) as never)
  await start($)
  await turnOn($)
  await hire($, '[개발팀] 콜', 'opus', 'high', { tool_use_id: 'C' })
  await $.tool.call({ tool: 'Agent', description: '[개발팀] 정의', prompt: 'x', model: 'opus', tool_use_id: 'D' } as never)
  expect(await status($)).toContain('【부장】 신입 ● 정의')
  await spawn($, 'D')
  await $.tool.call({ tool: 'Agent', description: '[QA팀] 숫자', prompt: 'x', model: 'opus', effort: 7, tool_use_id: 'N' } as never)
  const text = await status($)
  expect(text).toContain('【상무】 5년차 · 팀장 ● 콜')
  expect(text).toContain('【상무】 신입 ● 정의')
  expect(text).toContain('【부장】 신입 ● 숫자')
})

test('the session effort comes from CLAUDE_EFFORT, then the effortLevel setting', KO, async ($, on) => {
  engine(on, { result: { status: 'async_launched', agentId: 'x' } })
  mock.env(on, { CLAUDE_EFFORT: 'xhigh' })
  await start($)
  await turnOn($)
  await $.tool.call({ tool: 'Agent', description: '[개발팀] 환경', prompt: 'x', model: 'sonnet', tool_use_id: 'E' } as never)
  expect(await status($)).toContain('[차장] 신입 ● 환경')
})

test('the effortLevel setting stands in when CLAUDE_EFFORT is absent', KO, async ($, on) => {
  engine(on, { result: { status: 'async_launched', agentId: 'x' } })
  on('settings.read', () => ({ value: { effortLevel: 'high' } }))
  await start($)
  await turnOn($)
  await $.tool.call({ tool: 'Agent', description: '[개발팀] 설정', prompt: 'x', model: 'haiku', tool_use_id: 'S' } as never)
  expect(await status($)).toContain('[대리] 신입 ● 설정')
})

test('inherit resolves through the parent model, and an unknown model shows 미정', KO, async ($, on) => {
  engine(on, { result: { status: 'async_launched', agentId: 'x' }, spawnModel: '' })
  await start($)
  await turnOn($)
  await $.tool.call({ tool: 'Agent', description: '[리서치팀] 조사', prompt: 'x', effort: 'high', tool_use_id: 'i1' } as never)
  expect(await status($)).toContain('[미정] 5년차 ● 조사')
  await spawn($, 'i1', 'claude-fable-5')
  expect(await status($)).toContain('★부사장★ 5년차 ● 조사')
  await $.tool.call({ tool: 'Agent', description: '[리서치팀] 추가', prompt: 'x', model: 'inherit', tool_use_id: 'i2' } as never)
  expect(await status($)).toContain('☆전무☆ 신입 ● 추가')
})

test('the same band with more effort than the chairman is a scout; equal effort is not', KO, async ($, on) => {
  engine(on, { result: { status: 'async_launched', agentId: 'x' }, spawnModel: 'claude-opus-5-5' })
  mock.env(on, { CLAUDE_EFFORT: 'high' })
  await start($)
  await turnOn($)
  await hire($, '[개발팀] 같은 급', 'opus', 'high', { tool_use_id: 's1' })
  await spawn($, 's1')
  await hire($, '[개발팀] 더 깊이', 'opus', 'max', { tool_use_id: 's2' })
  await spawn($, 's2')
  const text = await status($)
  expect(text).toContain('⭐ 스카우트 1')
  expect(text).toMatch(/⭐\S+ 【상무】 10년차 ● 더 깊이/)
  expect(text).not.toMatch(/⭐\S+ 【상무】 5년차/)
})

test('an explicit (본부장) on a 과장 beats the auto pick, and legacy markers still map', KO, async ($, on) => {
  engine(on, { result: { status: 'async_launched', agentId: 'x' } })
  await start($)
  await turnOn($)
  await hire($, '[개발본부/백엔드팀] API', 'opus', 'medium')
  await hire($, '[개발본부/백엔드팀] DB', 'haiku', 'low')
  await hire($, '[개발본부/프론트엔드팀] (본부장) 총괄', 'sonnet', 'low')
  const text = await status($)
  expect(text).toContain('[과장] 1년차 · 본부장 ● 총괄')
  expect(text).toContain('【부장】 3년차 · 팀장 ● API')
  expect(text.split('· 본부장').length).toBe(2)
  await hire($, '[QA팀] (부서장) 회귀', 'haiku', 'low')
  await hire($, '[문서팀] (head) README', 'haiku', 'low')
  const legacy = await status($)
  expect(legacy).toContain('[사원] 1년차 · 본부장 ● 회귀')
  expect(legacy).toContain('[사원] 1년차 · 본부장 ● README')
})

test('the office appends the lead paragraph to a position holder and the report format to everyone', KO, async ($, on) => {
  const prompts: Record<string, string> = {}
  engine(on, { result: { status: 'async_launched', agentId: 'x' }, prompts })
  await start($)
  await turnOn($)
  await hire($, '[개발본부/백엔드팀] (팀장) API', 'opus', 'high', { tool_use_id: 'L' })
  await spawn($, 'L')
  await hire($, '[개발본부/백엔드팀] DB', 'sonnet', 'medium', { tool_use_id: 'M' })
  await spawn($, 'M')
  await hire($, 'grep 조사', 'haiku', 'low', { tool_use_id: 'I', agentId: 'agent-L' })
  await spawn($, 'I', 'claude-opus-5-5', 'agent-L')
  await hire($, '[QA팀] 회귀', 'sonnet', 'low', { tool_use_id: 'Q' })
  await spawn($, 'Q')
  expect(prompts.L?.startsWith('x\n\n당신은 개발본부/백엔드팀의 팀장입니다')).toBe(true)
  expect(prompts.L).toContain('.chairman/개발본부/백엔드팀.md')
  expect(prompts.L).toContain('Hire an intern only when ALL of these hold')
  expect(prompts.L?.endsWith(REPORT_FORMAT)).toBe(true)
  expect(prompts.M).toBe(`x\n\n${REPORT_FORMAT}`)
  expect(prompts.I).toBe(`x\n\n${REPORT_FORMAT}`)
  expect(prompts.Q).toBe(`x\n\n${STRINGS.ko.soloNote('QA팀')}\n\n${REPORT_FORMAT}`)
  expect(prompts.Q).not.toContain('Intern hiring criteria')
  await $.command.run({ ...RUN, args: 'off' })
  await spawn($, 'Z')
  expect(prompts.Z).toBe('x')
})

test('a staff-1 value is carried over to staff-2 with positions and titles mapped', KO, async ($, on) => {
  engine(on)
  const legacy = [
    { id: 'o1', name: '민준', department: '개발본부/백엔드팀', division: '개발본부', team: '백엔드팀', task: 'API', model: 'opus', effort: 'high', rank: '부장', years: '5년차', isLead: true, status: 'done' },
    { id: 'o2', name: '서연', department: '개발본부/프론트엔드팀', division: '개발본부', team: '프론트엔드팀', task: '화면', model: 'sonnet', effort: 'low', rank: '과장', years: '1년차', isHead: true, status: 'done' },
    { id: 'o3', name: '하준', department: '개발본부/프론트엔드팀', division: '개발본부', team: '프론트엔드팀', task: '스타일', effort: 'low', rank: '실장', years: '1년차', status: 'done' },
    { id: 'o5', name: '도윤', department: 'HR', division: 'HR', task: '채용', model: 'haiku', effort: 'low', rank: '사원', years: '1년차', status: 'working' },
    { id: 'o4', name: '지우', department: '개발본부/플랫폼실/결제', division: '개발본부', team: '플랫폼실/결제', task: '정산', model: 'haiku', effort: 'low', rank: '사원', years: '1년차', status: 'done' },
  ]
  const writes: unknown[] = []
  on('state.get', async (_, e, next) => {
    const got = (await next(e)) as unknown as { value: { value?: unknown; version: number } }
    const address = e as { plugin?: string; key?: string }
    if (address.plugin === 'chairman' && address.key === 'staff' && got.value.value === undefined) {
      return { value: { ...got.value, value: { shape: 'staff-1', value: legacy } } } as never
    }
    return got as never
  })
  on('state.set', async (_, e, next) => {
    const address = e as { plugin?: string; key?: string; value?: unknown }
    if (address.plugin === 'chairman' && address.key === 'staff') writes.push(address.value)
    return next(e)
  })
  await start($)
  await turnOn($)
  const text = await status($)
  expect(text).toContain('민준 【상무】 5년차 · 팀장 ✓ API')
  expect(text).toContain('서연 [과장] 1년차 · 본부장 ✓ 화면')
  expect(text).toContain('하준 [미정] 1년차 ✓ 스타일')
  const stored = JSON.stringify(writes[0])
  expect(stored).toContain('staff-2')
  expect(stored).toContain('"position":"teamLead"')
  expect(stored).toContain('"position":"divisionHead"')
  expect(stored).toContain('"titleKey":"vp"')
  expect(stored).not.toContain('isLead')
  expect(stored).not.toContain('isHead')
  expect(stored).toContain('"office":"플랫폼실","team":"결제"')
  expect(stored).toContain('"id":"o5","name":"도윤","department":"인사팀"')
  expect(stored).toContain('"status":"working","division":"인사팀"')
  expect(text.split('🧾인사').length).toBe(2)
  expect(text).toContain('└ ▸ 플랫폼실\n')
})

test('only a real position holder gets the lead brief; a lone regular a short note; unprefixed work the report format', EN, async ($, on) => {
  const prompts: Record<string, string> = {}
  engine(on, { result: { status: 'async_launched', agentId: 'x' }, prompts })
  await start($)
  await turnOn($)
  await hire($, '[Research] Read the code', 'sonnet', 'low', { tool_use_id: 'R1' })
  await spawn($, 'R1')
  await hire($, '[Research] Compare libraries', 'haiku', 'low', { tool_use_id: 'R2' })
  await spawn($, 'R2')
  await hire($, '[Docs] Fix the README', 'haiku', 'low', { tool_use_id: 'D1' })
  await spawn($, 'D1')
  await $.tool.call({ tool: 'Agent', description: 'tidy something', prompt: 'x', model: 'opus', effort: 'high', tool_use_id: 'G1' } as never)
  await spawn($, 'G1')
  await hire($, '[General Affairs] Order supplies', 'opus', 'high', { tool_use_id: 'G2' })
  await spawn($, 'G2')
  expect(prompts.R2).toBe(`x\n\n${REPORT_FORMAT}`)
  expect(prompts.D1).toBe(`x\n\n${STRINGS.en.soloNote('Docs')}\n\n${REPORT_FORMAT}`)
  expect(prompts.D1).toContain('"[Docs] (intern) <task>"')
  expect(prompts.G1).toBe(`x\n\n${REPORT_FORMAT}`)
  expect(prompts.G2).toBe(`x\n\n${REPORT_FORMAT}`)
  await hire($, '[Research] (lead) Plan the survey', 'haiku', 'low', { tool_use_id: 'R3' })
  await spawn($, 'R3')
  expect(prompts.R3).toContain('You are the Team Lead of Research.')
  expect(prompts.R3).toContain('Hire an intern only when ALL of these hold')
  expect(prompts.R3?.endsWith(REPORT_FORMAT)).toBe(true)
})

test('partners go through 구매팀: others are refused, the main session files under 구매팀, and 감사실 clears the review', KO, async ($, on) => {
  engine(on, { installed: ['agy'], result: { status: 'async_launched', agentId: 'x' } })
  await start($)
  await turnOn($)
  await hire($, '[QA팀] 회귀', 'sonnet', 'low', { tool_use_id: 'q1' })
  await spawn($, 'q1')
  const refused = await $.tool.call({ tool: 'mcp__chairman__Partner', partner: 'agy', task: 'x', agentId: 'agent-q1' } as never)
  expect(refused.deny ?? refused.text).toBe(STRINGS.ko.partnerViaProcurement)
  const stranger = await $.tool.call({ tool: 'mcp__chairman__Partner', partner: 'agy', task: 'x', agentId: 'agent-unknown' } as never)
  expect(stranger.deny ?? stranger.text).toBe(STRINGS.ko.partnerViaProcurement)
  expect(await status($)).not.toContain('🤝 Antigravity')

  await hire($, '[procurement] 발주', 'sonnet', 'low', { tool_use_id: 'b1' })
  await spawn($, 'b1')
  const buyer = /(\S+) \[과장\] 1년차 ● 발주/.exec(await status($))?.[1] ?? ''
  expect(buyer).not.toBe('')
  const bought = await $.tool.call({ tool: 'mcp__chairman__Partner', partner: 'agy', task: '검토', agentId: 'agent-b1' } as never)
  expect(bought.deny).toBeUndefined()
  expect(String(bought.result).endsWith('Have 감사실 review this before use: `[감사실] #p1 …`')).toBe(true)
  const main = await $.tool.call({ tool: 'mcp__chairman__Partner', partner: 'agy', task: '두번째' } as never)
  expect(String(main.result)).toContain('`[감사실] #p2 …`')
  let text = await status($)
  expect(text).toContain(`🤝 협력사 · 담당 ${buyer}`)
  expect(text).toContain('✓ 검토 (구매팀 발주) 🛂 검수 대기')
  expect(text).toContain('✓ 두번째 (구매팀 발주) 🛂 검수 대기')

  await hire($, '[감사실] #p1 납품 검수', 'opus', 'high')
  text = await status($)
  expect(text).toMatch(/✓ 검토 \(구매팀 발주\)$/m)
  expect(text).toContain('✓ 두번째 (구매팀 발주) 🛂 검수 대기')
  await hire($, '[Audit] agy 전체 검수', 'opus', 'high')
  expect(await status($)).not.toContain('🛂 검수 대기')
})

test('an engagements-1 value is carried over to engagements-2', KO, async ($, on) => {
  engine(on)
  const legacy = [{ id: 'e1', partner: 'codex', department: 'QA팀', task: '교차', status: 'delivered', seq: 1 }]
  const writes: unknown[] = []
  on('state.get', async (_, e, next) => {
    const got = (await next(e)) as unknown as { value: { value?: unknown; version: number } }
    const address = e as { plugin?: string; key?: string }
    if (address.plugin === 'chairman' && address.key === 'engagements' && got.value.value === undefined) {
      return { value: { ...got.value, value: { shape: 'engagements-1', value: legacy } } } as never
    }
    return got as never
  })
  on('state.set', async (_, e, next) => {
    const address = e as { plugin?: string; key?: string; value?: unknown }
    if (address.plugin === 'chairman' && address.key === 'engagements') writes.push(address.value)
    return next(e)
  })
  await start($)
  await turnOn($)
  const text = await status($)
  expect(text).toContain('🤝 Codex')
  expect(text).toContain('✓ 교차 (QA팀 발주)')
  expect(text).not.toContain('🛂')
  expect(JSON.stringify(writes[0])).toContain('engagements-2')
})

test('the lead paragraph names the office, the affiliate or the coordinator unit', KO, async ($, on) => {
  const prompts: Record<string, string> = {}
  engine(on, { result: { status: 'async_launched', agentId: 'x' }, prompts })
  await start($)
  await turnOn($)
  await hire($, '[@pay/개발본부/플랫폼실/도구팀] CLI', 'sonnet', 'low', { tool_use_id: 'T' })
  await hire($, '[@pay/개발본부/플랫폼실/인프라팀] CI', 'opus', 'high', { tool_use_id: 'O' })
  await spawn($, 'O')
  expect(prompts.O?.startsWith('x\n\n당신은 @pay/개발본부/플랫폼실의 실장입니다')).toBe(true)
  expect(prompts.O).toContain('.chairman/@pay/개발본부/플랫폼실.md')
  await hire($, '[@pay/QA팀] (대표) 총괄', 'sonnet', 'low', { tool_use_id: 'P' })
  await spawn($, 'P')
  expect(prompts.P?.startsWith('x\n\n당신은 @pay의 대표입니다')).toBe(true)
  await hire($, '[기획팀] (총괄) 조율', 'opus', 'high', { tool_use_id: 'C' })
  await spawn($, 'C')
  expect(prompts.C?.startsWith('x\n\n당신은 @pay의 총괄입니다')).toBe(true)
  expect(prompts.C).toContain('"[기획팀] (인턴) 할 일"')
  await $.tool.call({ tool: 'mcp__chairman__Company', name: '페이플로우' } as never)
  await hire($, '[@shop/디자인팀] 시안', 'sonnet', 'low', { tool_use_id: 'S' })
  await hire($, '[기획팀] (총괄) 다시 조율', 'opus', 'high', { tool_use_id: 'C2' })
  await spawn($, 'C2')
  expect(prompts.C2?.startsWith('x\n\n당신은 페이플로우 (@pay, @shop)의 총괄입니다')).toBe(true)
  const text = await status($)
  expect(text).toContain('▸ 플랫폼실 · 실장 ')
  expect(text).toContain('🏢 pay · 대표 ')
})

test('an office head hires interns into its own office, and the office path fires and disbands the office', KO, async ($, on) => {
  const prompts: Record<string, string> = {}
  engine(on, { result: { status: 'async_launched', agentId: 'x' }, prompts })
  await start($)
  await turnOn($)
  await hire($, '[개발본부/플랫폼실/도구팀] CLI', 'sonnet', 'low', { tool_use_id: 'T' })
  await hire($, '[개발본부/플랫폼실/인프라팀] CI', 'opus', 'high', { tool_use_id: 'O' })
  await spawn($, 'O')
  expect(prompts.O).toContain('"[개발본부/플랫폼실] (인턴) 할 일"')
  const intern = await $.tool.call({ tool: 'Agent', description: '[개발본부/플랫폼실] (인턴) 조사', prompt: 'x', model: 'haiku', effort: 'low', agentId: 'agent-O', tool_use_id: 'I1' } as never)
  expect(intern.deny).toBeUndefined()
  await hire($, '[개발본부/플랫폼실/*] 정리', 'sonnet', 'low', { tool_use_id: 'S' })
  await hire($, '[개발본부/*/플랫폼실] 문서', 'sonnet', 'low', { tool_use_id: 'D' })
  const text = await status($)
  expect(text).not.toContain('*')
  expect(text).not.toMatch(/플랫폼실 \(근무중/)
  expect(text).toMatch(/└ ▸ 플랫폼실 · 실장 \S+\n +├ \S+ \[과장\] 1년차 ● 정리\n +├ \S+ \[과장\] 1년차 ● 문서\n +├ ↳ 인턴 \S+ ● 조사/)
  const ui = await mountPane($, 120, 40)
  const rows = (await paneRows(ui)).join('\n')
  expect(rows).toContain('💻 플랫폼실 ')
  expect(rows).toMatch(/\S+ 상무 · 실장/)
  expect(rows).toMatch(/\S+ 인턴 · 조사/)
  expect(rows).not.toContain('*')
  await ui.unmount()
  const ask = await $.command.run({ ...RUN, args: '폭파 개발본부/플랫폼실' })
  expect(ask.text).toContain('/chairman 폭파 개발본부/플랫폼실 확인')
  expect(ask.text).not.toContain('*')
  const fired = await $.command.run({ ...RUN, args: 'fire 개발본부/플랫폼실 확인' })
  expect(fired.text).toContain('🔥 5명 해고')
  await hire($, '[개발본부/플랫폼실] 재건', 'sonnet', 'low', { tool_use_id: 'R' })
  const gone = await $.command.run({ ...RUN, args: '폭파 개발본부/플랫폼실 확인' })
  expect(gone.text).toBe('💥 개발본부/플랫폼실 폭파! 직원 1명 해고 (근무중 1명 중단)')
  expect(await status($)).not.toContain('플랫폼실')
  const planning = await hire($, '[Planning/Roadmap] x', 'opus', 'high')
  expect(planning.deny).toBeUndefined()
  expect(await status($)).toContain('Roadmap (근무중 1')
})

test('a whole affiliate asks before it is disbanded, and fire reaches an affiliate by its prefix', KO, async ($, on) => {
  engine(on)
  await start($)
  await turnOn($)
  await hire($, '[@pay/개발본부/백엔드팀] API', 'opus', 'high')
  await hire($, '[계열사:pay/QA팀] 회귀', 'sonnet', 'low')
  await hire($, '[@shop/디자인팀] 시안', 'sonnet', 'low')
  const before = await status($)
  expect(before).toContain('╞═ 📨 🏢 pay · 대표 ')
  expect(before).toContain('╞═ 📨 🏢 shop ═╡')
  const ask = await $.command.run({ ...RUN, args: '폭파 @pay' })
  expect(ask.text).toContain('/chairman 폭파 @pay 확인')
  expect(await status($)).toContain('🏢 pay')
  const yes = await $.command.run({ ...RUN, args: '폭파 @pay 확인' })
  expect(yes.text).toBe('💥 @pay 폭파! 직원 2명 해고')
  const after = await status($)
  expect(after).not.toContain('🏢 pay')
  expect(after).toContain('🏢 shop')
  const asked = await $.command.run({ ...RUN, args: 'fire 계열사: shop' })
  expect(asked.text).toContain('/chairman fire 계열사: shop 확인')
  const fired = await $.command.run({ ...RUN, args: 'fire 계열사: shop 확인' })
  expect(fired.text).toContain('🔥 1명 해고')
  expect(await status($)).toContain('🎨 디자인팀 (근무중 0 · 완료 0 · 누적 1명 · 해고 1)')
})

test('a staff unit holds teams in any locale alias and disbands whole or by team', KO, async ($, on) => {
  engine(on)
  await start($)
  await turnOn($)
  await hire($, '[감사실/보안팀] 점검', 'sonnet', 'low')
  await hire($, '[Audit/Security] check', 'sonnet', 'low')
  await hire($, '[감사실/보안팀] 재점검', 'sonnet', 'low')
  await hire($, '[@pay/감사실/보안팀] 점검', 'sonnet', 'low')
  await hire($, '[Audit] 교차 검증', 'opus', 'high')
  const text = await status($)
  expect(text).not.toContain('Audit')
  expect(text).toContain('🛂감사 ✓4')
  expect(text).not.toContain('💻 감사실')
  const ui = await mountPane($, 160, 60)
  const rows = (await paneRows(ui)).join('\n')
  expect(rows).toContain('🛂 감사실')
  expect(rows).toMatch(/🛂 보안팀 +📨 2/)
  expect(rows).toMatch(/\S+ 과장 · 팀장/)
  expect(rows).toContain('🛂 Security')
  expect(rows).toContain('🏢 pay')
  await ui.unmount()
  const one = await $.command.run({ ...RUN, args: 'fire Audit/Security' })
  expect(one.text).toContain('🔥 1명 해고')
  const team = await $.command.run({ ...RUN, args: '폭파 감사실/보안팀' })
  expect(team.text).toBe('💥 감사실/보안팀 폭파! 직원 2명 해고')
  await hire($, '[감사실/보안팀] 다시', 'sonnet', 'low')
  const ask = await $.command.run({ ...RUN, args: '폭파 Audit' })
  expect(ask.text).toContain('/chairman 폭파 감사실 확인')
  const gone = await $.command.run({ ...RUN, args: '폭파 Audit 확인' })
  expect(gone.text).toBe('💥 감사실 폭파! 직원 2명 해고')
  const after = await status($)
  expect(after).not.toContain('🛂')
  expect(after).toContain('보안팀')
})

test('fire and disband tell a team from an office of the same name', KO, async ($, on) => {
  engine(on)
  await start($)
  await turnOn($)
  await hire($, '[개발본부/플랫폼] 운영', 'sonnet', 'low')
  await hire($, '[개발본부/플랫폼/백엔드팀] API', 'opus', 'high')
  await hire($, '[개발본부/플랫폼/프론트팀] 화면', 'sonnet', 'low')
  const team = await $.command.run({ ...RUN, args: 'fire 개발본부/플랫폼' })
  expect(team.text).toContain('🔥 1명 해고')
  const ask = await $.command.run({ ...RUN, args: '폭파 개발본부/플랫폼' })
  expect(ask.text).toContain('/chairman 폭파 개발본부/플랫폼 확인')
  expect(ask.text).not.toContain('/*')
  const office = await $.command.run({ ...RUN, args: '폭파 개발본부/플랫폼 확인' })
  expect(office.text).toBe('💥 개발본부/플랫폼 폭파! 직원 2명 해고')
  const text = await status($)
  expect(text).not.toContain('▸ 플랫폼')
  expect(text).toContain('플랫폼 (근무중 0 · 완료 0 · 누적 1명 · 해고 1)')
})

async function approval($: Engine, input: Record<string, unknown>) {
  return $.tool.call({ tool: 'mcp__chairman__Approval', ...input } as never)
}

function refusal(ran: { deny?: string; isError?: boolean; text?: string }): string | undefined {
  return ran.deny ?? (ran.isError === true ? ran.text : undefined)
}

test('an HR item and a committee item go open → verdict → desk → the user, with checks on the reviewers', KO, async ($, on) => {
  engine(on, { result: LAUNCHED.result })
  await start($)
  await turnOn($)
  for (const [id, description, model, effort] of [
    ['H', '[인사팀] 인사 검토', 'sonnet', 'low'],
    ['A', '[개발본부/백엔드팀] API', 'opus', 'high'],
    ['B', '[개발본부/프론트팀] 화면', 'opus', 'high'],
    ['Q', '[QA팀] 회귀', 'sonnet', 'high'],
    ['D', '[디자인팀] 시안', 'sonnet', 'low'],
  ] as const) {
    await hire($, description, model, effort, { tool_use_id: id })
    await spawn($, id)
  }
  const opened = await approval($, { action: 'open', kind: 'hr', category: 'transfer', subject: 'B를 QA팀으로 전보', proposedBy: 'A' })
  expect(opened.result).toContain('Opened approval #1 (hr/transfer: B를 QA팀으로 전보)')
  expect(await status($)).toContain('🧾 인사 검토 #1')
  const noHr = await approval($, { action: 'verdict', id: 1, verdict: 'approve', reviewers: ['A'] })
  expect(refusal(noHr)).toContain('인사팀')
  const hr = await approval($, { action: 'verdict', id: 1, verdict: 'approve', reviewers: ['H'], summary: '문제 없음' })
  expect(hr.result).toContain('📝 결재 요청 #1 · 인사/전보')
  expect(hr.result).toContain('의견: 승인 — 문제 없음')
  expect(hr.result).toContain('/chairman 승인 1 [메모]')

  const committee = await approval($, { action: 'open', kind: 'committee', category: 'deploy', subject: '운영 배포' })
  expect(committee.result).toContain('#2')
  const desk = await status($)
  expect(desk).toContain('📝 결재 대기 #1')
  expect(desk).toContain('👥 심의 중 #2 배포')
  const band = await mountBand($)
  expect((await band.find({ type: 'Text' }))?.text).toMatch(/ · 📝1 · 👥1$/)
  await band.unmount()
  const ui = await mountPane($, 120, 40)
  const lobby = (await paneRows(ui)).join('\n')
  expect(lobby).toContain('👥 심의 중 #2 배포')
  expect(lobby).toContain('📝 결재 대기 #1')
  expect(lobby).toContain('📝 결재 1')
  await ui.unmount()

  expect(refusal(await approval($, { action: 'verdict', id: 2, verdict: 'approve', reviewers: ['A'] }))).toContain('2–4 reviewers')
  expect(refusal(await approval($, { action: 'verdict', id: 2, verdict: 'approve', reviewers: ['A', 'B'] }))).toContain('2 or more divisions')
  expect(refusal(await approval($, { action: 'verdict', id: 2, verdict: 'approve', reviewers: ['A', 'D'] }))).toContain('차장 or above')
  expect(refusal(await approval($, { action: 'verdict', id: 2, verdict: 'approve', reviewers: ['A', '없는사람'] }))).toContain('없는사람')
  expect(await status($)).toContain('👥 심의 중 #2 배포')
  const split = await approval($, { action: 'verdict', id: 2, verdict: 'split', reviewers: ['A', 'Q'], summary: '롤백 계획 필요' })
  expect(split.result).toContain('의견: 의견 갈림 — 롤백 계획 필요')

  const listed = await $.command.run({ ...RUN, args: '결재함' })
  expect(listed.text).toContain('#1 인사/전보 · 결재 대기 — B를 QA팀으로 전보')
  expect(listed.text).toContain('#2 심의위원회/배포 · 결재 대기 — 운영 배포')

  const yes = await $.command.run({ ...RUN, args: '승인 #1 좋습니다' })
  expect(yes.text).toBe('✅ #1 승인했습니다.')
  expect(yes.context).toEqual(['Approval #1 (hr/transfer: B를 QA팀으로 전보) approved by the user: 좋습니다. Proceed.'])
  const no = await $.command.run({ ...RUN, args: 'reject 2' })
  expect(no.text).toBe('⛔ #2 반려했습니다.')
  expect(no.context?.[0]).toContain('Approval #2 (committee/deploy: 운영 배포) rejected by the user. Do not proceed')
  expect((await $.command.run({ ...RUN, args: 'approve 2' })).text).toBe('#2은(는) 이미 반려 상태입니다.')
  expect((await $.command.run({ ...RUN, args: 'approve 9' })).text).toContain('결재 9번이 없습니다')
  expect((await $.command.run({ ...RUN, args: 'approvals' })).text).toBe('열린 결재가 없습니다.')
  const after = await status($)
  expect(after).not.toContain('📝 결재 대기')
  expect(after).not.toContain('👥 심의 중')

  const third = await approval($, { action: 'open', kind: 'committee', category: 'publish', subject: 'npm 배포' })
  expect(third.result).toContain('#3')
  expect((await approval($, { action: 'withdraw', id: 3 })).result).toContain('Withdrew approval #3')
  expect(refusal(await approval($, { action: 'open', kind: 'boss', subject: 'x' }))).toContain('kind must be one of')
  const fromEmployee = await $.tool.call({ tool: 'mcp__chairman__Approval', action: 'open', kind: 'hr', subject: 'x', agentId: 'agent-A' } as never)
  expect(refusal(fromEmployee)).toContain('Only the Chairman')
})

test('approve and reject take every locale alias, and the list command too', { options: { language: 'ja' } }, async ($, on) => {
  engine(on)
  await start($)
  await turnOn($)
  const words = ['approve', '승인', '承認', '批准', 'reject', '반려', '却下', '驳回']
  for (const [i, word] of words.entries()) {
    await approval($, { action: 'open', kind: 'escalation', subject: `#case-${i}` })
    await approval($, { action: 'verdict', id: i + 1, verdict: 'approve' })
    const reply = await $.command.run({ ...RUN, args: `${word} ${i + 1}` })
    expect(reply.text).toBe(i < 4 ? `✅ #${i + 1} を承認しました。` : `⛔ #${i + 1} を却下しました。`)
  }
  await approval($, { action: 'open', kind: 'committee', category: 'force', subject: '強制 push' })
  for (const word of ['approvals', '결재함', '決裁', '审批']) expect((await $.command.run({ ...RUN, args: word })).text).toContain('#9 審議委員会/強制 · 審査中 — 強制 push')
  const card = await approval($, { action: 'verdict', id: 9, verdict: 'reject', reviewers: [] })
  expect(refusal(card)).toContain('0 given')
})

test('team, intern and parallel caps refuse before any state change; an approved parallel item lasts until the next prompt', KO, async ($, on) => {
  engine(on, { result: LAUNCHED.result })
  await start($)
  await turnOn($)
  for (let i = 1; i <= 5; i++) {
    await hire($, `[개발팀] 일${i}`, 'sonnet', 'low', { tool_use_id: `T${i}` })
    await spawn($, `T${i}`)
  }
  const sixth = await hire($, '[개발팀] 여섯', 'sonnet', 'low', { tool_use_id: 'T6' })
  expect(sixth.deny).toBe(STRINGS.ko.teamFull('개발팀', 5))
  const full = await status($)
  expect(full).not.toContain('여섯')
  expect(full).toContain('누적 5명')
  await report($, 'agent-T1')
  expect((await hire($, '[개발팀] 여섯', 'sonnet', 'low', { tool_use_id: 'T6' })).deny).toBeUndefined()
  await spawn($, 'T6')

  await hire($, '[QA팀] (팀장) 리드', 'opus', 'high', { tool_use_id: 'L' })
  await spawn($, 'L')
  for (let i = 1; i <= 3; i++) expect((await hire($, `조사${i}`, 'haiku', 'low', { tool_use_id: `I${i}`, agentId: 'agent-L' })).deny).toBeUndefined()
  const fourth = await hire($, '조사4', 'haiku', 'low', { tool_use_id: 'I4', agentId: 'agent-L' })
  expect(fourth.deny).toBe(STRINGS.ko.internsFull(3))
  expect(await status($)).not.toContain('조사4')

  await hire($, '[디자인팀] 시안', 'opus', 'high', { tool_use_id: 'D1' })
  await spawn($, 'D1')
  await hire($, '[디자인팀] 아이콘', 'sonnet', 'low', { tool_use_id: 'D2' })
  const ninth = await hire($, '[문서팀] README', 'sonnet', 'low', { tool_use_id: 'N' })
  expect(ninth.deny).toBe(STRINGS.ko.parallelFull(8))
  expect(await status($)).not.toContain('README')

  const item = await approval($, { action: 'open', kind: 'committee', category: 'parallel', subject: '9명 병렬' })
  expect(item.result).toContain('#1')
  await approval($, { action: 'verdict', id: 1, verdict: 'approve', reviewers: ['L', 'D1'] })
  const yes = await $.command.run({ ...RUN, args: '승인 1' })
  expect(yes.context?.[0]).toContain('It covers your next turn')
  await $.prompt.submit(submit('진행해'))
  await turn($, 't-go')
  expect((await hire($, '[문서팀] README', 'sonnet', 'low', { tool_use_id: 'N' })).deny).toBeUndefined()
  await $.prompt.submit(submit('작업 알림', 'task-notification'))
  await turn($, 't-auto')
  expect((await hire($, '[문서팀] 예제', 'sonnet', 'low', { tool_use_id: 'N1' })).deny).toBeUndefined()
  await $.prompt.submit(submit('다음 지시'))
  expect((await hire($, '[문서팀] 가이드', 'sonnet', 'low', { tool_use_id: 'N2' })).deny).toBe(STRINGS.ko.parallelFull(8))
})

test('risky employee Bash needs an approved committee item; the main session is untouched', KO, async ($, on) => {
  engine(on, { result: LAUNCHED.result })
  await start($, '/work/app')
  await turnOn($)
  await hire($, '[인프라팀] 배포', 'opus', 'high', { tool_use_id: 'R' })
  await spawn($, 'R')
  await hire($, '[QA팀] 검증', 'opus', 'high', { tool_use_id: 'Q' })
  await spawn($, 'Q')
  const bash = (command: string) => $.tool.call({ tool: 'Bash', command, agentId: 'agent-R' } as never)
  for (const [command, category] of [
    ['git push --force origin main', 'force'],
    ['git reset --hard origin/main', 'force'],
    ['npm publish', 'publish'],
    ['gh release create v1', 'publish'],
    ['rm -rf /', 'delete'],
    ['rm -rf ~', 'delete'],
    ['rm -rf /work/other', 'delete'],
  ] as const) {
    expect((await bash(command)).deny).toBe(STRINGS.ko.riskyBash(category))
  }
  for (const command of ['git push origin main', 'rm -rf /work/app/dist', 'npm publish --dry-run']) expect((await bash(command)).deny).toBeUndefined()
  const main = await $.tool.call({ tool: 'Bash', command: 'npm publish' })
  expect(main.deny).toBe(STRINGS.ko.denyReason)

  await approval($, { action: 'open', kind: 'committee', category: 'publish', subject: 'v1 공개' })
  await approval($, { action: 'verdict', id: 1, verdict: 'approve', reviewers: ['R', 'Q'] })
  expect((await bash('npm publish')).deny).toBe(STRINGS.ko.riskyBash('publish'))
  await $.command.run({ ...RUN, args: 'approve 1' })
  expect((await bash('npm publish')).deny).toBeUndefined()
  await $.prompt.submit(submit('진행해'))
  expect((await bash('npm publish')).deny).toBeUndefined()
  await turn($, 't-go')
  expect((await bash('gh release create v1')).deny).toBeUndefined()
  expect((await bash('bash -c "npm publish"')).deny).toBeUndefined()
  expect((await bash('git push -f')).deny).toBe(STRINGS.ko.riskyBash('force'))
  await $.prompt.submit(submit('다음'))
  expect((await bash('npm publish')).deny).toBe(STRINGS.ko.riskyBash('publish'))
  expect((await bash('bash -c "npm publish"')).deny).toBe(STRINGS.ko.riskyBash('publish'))
})

test('committeeGate prompt turns off the risky-Bash gate and the partner-CLI rule', { options: { language: 'ko', committeeGate: 'prompt' } }, async ($, on) => {
  engine(on, { installed: ['agy'], result: LAUNCHED.result })
  await start($)
  await turnOn($)
  await hire($, '[QA팀] 검증', 'sonnet', 'low', { tool_use_id: 'Q' })
  await spawn($, 'Q')
  expect((await $.tool.call({ tool: 'Bash', command: 'git push --force', agentId: 'agent-Q' } as never)).deny).toBeUndefined()
  expect((await $.tool.call({ tool: 'Bash', command: 'agy -p "check"', agentId: 'agent-Q' } as never)).deny).toBeUndefined()
  expect(await status($)).toContain('🤝 Antigravity')
})

test('the 4th call on a #slug is refused and escalated; approval resets it, rejection keeps the block', KO, async ($, on) => {
  engine(on, { result: LAUNCHED.result })
  await start($)
  await turnOn($)
  for (let i = 1; i <= 3; i++) expect((await hire($, `[개발본부/백엔드팀] #login-500 수정${i}`, 'sonnet', 'low', { tool_use_id: `F${i}` })).deny).toBeUndefined()
  await spawn($, 'F1')
  const fourth = await hire($, '[개발본부/백엔드팀] #login-500 수정4', 'sonnet', 'low', { tool_use_id: 'F4' })
  expect(fourth.deny).toBe(STRINGS.ko.loopCap('login-500', 1))
  expect(await status($)).toContain('📝 결재 대기 #1')
  const message = await $.tool.call({ tool: 'SendMessage', to: 'agent-F1', message: '#login-500 한 번 더' } as never)
  expect(message.deny).toBe(STRINGS.ko.loopCap('login-500', 1))
  expect(await status($)).not.toContain('↻1')
  expect((await hire($, '[감사실] #login-500 검증', 'sonnet', 'low', { tool_use_id: 'AU' })).deny).toBeUndefined()
  expect((await hire($, '[QA팀] #other 다른 일', 'sonnet', 'low', { tool_use_id: 'O1' })).deny).toBeUndefined()

  const yes = await $.command.run({ ...RUN, args: '승인 1' })
  expect(yes.context).toEqual(['Approval #1 (escalation: #login-500) approved by the user. Proceed.'])
  expect((await $.tool.call({ tool: 'SendMessage', to: 'agent-F1', message: '#login-500 한 번 더' } as never)).deny).toBeUndefined()
  expect((await hire($, '[개발본부/프론트팀] #login-500 수정5', 'sonnet', 'low', { tool_use_id: 'F5' })).deny).toBeUndefined()
  expect((await hire($, '[개발본부/프론트팀] #LOGIN-500 수정6', 'sonnet', 'low', { tool_use_id: 'F6' })).deny).toBeUndefined()
  expect((await hire($, '[개발본부/프론트팀] #login-500 수정7', 'sonnet', 'low', { tool_use_id: 'F7' })).deny).toBe(STRINGS.ko.loopCap('login-500', 2))
  await $.command.run({ ...RUN, args: '반려 2' })
  expect((await hire($, '[개발본부/프론트팀] #login-500 수정8', 'sonnet', 'low', { tool_use_id: 'F8' })).deny).toBe(STRINGS.ko.loopRejected('login-500'))
  expect((await $.command.run({ ...RUN, args: 'approvals' })).text).toBe('열린 결재가 없습니다.')
})

test('the 3rd Chairman hire since the user spoke needs a Brief; interns pass; only a user prompt resets it', KO, async ($, on) => {
  engine(on, { result: LAUNCHED.result })
  await start($)
  await $.command.run({ ...RUN, args: 'on' })
  expect((await hire($, '[개발팀] 하나', 'sonnet', 'low')).deny).toBeUndefined()
  expect((await hire($, '[개발팀] 둘', 'sonnet', 'low')).deny).toBeUndefined()
  expect((await hire($, '[개발팀] 셋', 'sonnet', 'low')).deny).toBe(STRINGS.ko.briefFirst)
  expect(await status($)).not.toContain('셋')
  expect((await hire($, '[개발팀] (인턴) 조사', 'haiku', 'low')).deny).toBeUndefined()
  const fromEmployee = await $.tool.call({ tool: 'mcp__chairman__Brief', plan: 'x', agentId: 'agent-1' } as never)
  expect(refusal(fromEmployee)).toContain('Only the Chairman')
  expect(refusal(await $.tool.call({ tool: 'mcp__chairman__Brief', plan: ' ' } as never))).toBe('The plan is empty.')
  const filed = await $.tool.call({ tool: 'mcp__chairman__Brief', plan: '개발팀 3명, sonnet low' } as never)
  expect(filed.result).toContain('Plan filed')
  expect((await hire($, '[개발팀] 셋', 'sonnet', 'low')).deny).toBeUndefined()
  await $.prompt.submit(submit('작업 알림', 'task-notification'))
  expect((await hire($, '[QA팀] 넷', 'sonnet', 'low')).deny).toBeUndefined()
  await $.prompt.submit(submit('/chairman status', 'composer', 'chairman'))
  expect((await hire($, '[QA팀] 다섯', 'sonnet', 'low')).deny).toBeUndefined()
  await $.prompt.submit(submit('다음 지시'))
  expect((await hire($, '[QA팀] 여섯', 'sonnet', 'low')).deny).toBeUndefined()
  expect((await hire($, '[QA팀] 일곱', 'sonnet', 'low')).deny).toBeUndefined()
  expect((await hire($, '[문서팀] 여덟', 'sonnet', 'low')).deny).toBe(STRINGS.ko.briefFirst)
})

test('an overloaded employee gets 🚨 and the Chairman one note', KO, async ($, on) => {
  engine(on, { result: LAUNCHED.result })
  await start($)
  await turnOn($)
  await hire($, '[개발팀] 로그인', 'sonnet', 'low', { tool_use_id: 'R' })
  await spawn($, 'R')
  for (let i = 0; i < 4; i++) await $.tool.call({ tool: 'SendMessage', to: 'agent-R', message: '더' } as never)
  expect(await status($)).toMatch(/↻4 🚨 ● 로그인/)
  const first = await $.prompt.submit(submit('다음'))
  expect(JSON.stringify(first)).toContain('is overloaded: have it write its handoff note, stop it, hire a fresh employee who starts from the note.')
  const second = await $.prompt.submit(submit('또'))
  expect(JSON.stringify(second)).not.toContain('is overloaded')

  await hire($, '[QA팀] 회귀', 'sonnet', 'low', { tool_use_id: 'F' })
  await spawn($, 'F')
  await report($, 'agent-F', 'failed')
  expect(await status($)).not.toMatch(/🚨 ✗ 회귀/)
  await $.tool.call({ tool: 'SendMessage', to: 'agent-F', message: '다시' } as never)
  await report($, 'agent-F', 'failed')
  expect(await status($)).toMatch(/↻1 🚨 ✗ 회귀/)
  const note = await $.prompt.submit(submit('작업 알림', 'task-notification'))
  expect(JSON.stringify(note)).toContain('is overloaded')

  await hire($, '[문서팀] 장문', 'sonnet', 'low', { tool_use_id: 'W' })
  await spawn($, 'W')
  const long = Array.from({ length: 61 }, (_, i) => `line ${i}`).join('\n')
  const short = Array.from({ length: 60 }, (_, i) => `line ${i}`).join('\n')
  await $.agent.report({ agentId: 'agent-W', subagentType: 'general-purpose', provider: { plugin: 'engine' }, status: 'completed', text: short } as never)
  await $.tool.call({ tool: 'SendMessage', to: 'agent-W', message: '더' } as never)
  await $.agent.report({ agentId: 'agent-W', subagentType: 'general-purpose', provider: { plugin: 'engine' }, status: 'completed', text: long } as never)
  await $.agent.report({ agentId: 'agent-W', subagentType: 'general-purpose', provider: { plugin: 'engine' }, status: 'completed', text: long } as never)
  expect(await status($)).not.toMatch(/🚨 ✓ 장문/)
  await $.tool.call({ tool: 'SendMessage', to: 'agent-W', message: '더' } as never)
  await $.agent.report({ agentId: 'agent-W', subagentType: 'general-purpose', provider: { plugin: 'engine' }, status: 'completed', text: long } as never)
  expect(await status($)).toMatch(/🚨 ✓ 장문/)
})

test('firing a partner with live contracts asks first', KO, async ($, on) => {
  engine(on)
  await start($)
  await $.command.run({ ...RUN, args: 'demo' })
  const ask = await $.command.run({ ...RUN, args: '해고 codex' })
  expect(ask.text).toBe(STRINGS.ko.partnerFireConfirm('Codex', 1, '/chairman 해고 codex 확인'))
  expect(await status($)).toContain('🤝 Codex')
  const sure = await $.command.run({ ...RUN, args: '해고 codex 확인' })
  expect(sure.text).toBe(STRINGS.ko.partnerFired('Codex', 1))
})

test('a lead picked by title keeps hiring interns after a higher title joins', KO, async ($, on) => {
  engine(on, { result: LAUNCHED.result })
  await start($)
  await turnOn($)
  await hire($, '[QA팀] 회귀', 'opus', 'high', { tool_use_id: 'A' })
  await hire($, '[QA팀] 보조', 'sonnet', 'low', { tool_use_id: 'B' })
  await spawn($, 'A')
  await hire($, '[QA팀] 총괄 검증', 'fable', 'max', { tool_use_id: 'C' })
  await spawn($, 'C')
  await spawn($, 'B')
  expect((await hire($, '조사', 'haiku', 'low', { agentId: 'agent-A' })).deny).toBeUndefined()
  expect((await hire($, '조사2', 'haiku', 'low', { agentId: 'agent-B' })).deny).toBe(STRINGS.ko.nonLeadNoHire)
})

test('a dropped continuation leaves the cycle counter unarmed', KO, async ($, on) => {
  engine(on, { drop: 'drop me' })
  await start($)
  await turnOn($)
  await $.prompt.submit(submit('drop me', 'task-notification'))
  const next = await $.prompt.submit(submit('작업 알림', 'task-notification'))
  expect(JSON.stringify(next)).toContain('자율 후속 2회째(최대 5회)')
})

test('fire asks once a team name falls through to the office of that name', KO, async ($, on) => {
  engine(on)
  await start($)
  await turnOn($)
  await hire($, '[개발본부/플랫폼] 운영', 'sonnet', 'low')
  await hire($, '[개발본부/플랫폼/백엔드팀] API', 'opus', 'high')
  expect((await $.command.run({ ...RUN, args: 'fire 개발본부/플랫폼' })).text).toContain('🔥 1명 해고')
  const ask = await $.command.run({ ...RUN, args: 'fire 개발본부/플랫폼' })
  expect(ask.text).toContain('/chairman fire 개발본부/플랫폼 확인')
  expect(await status($)).toContain('API')
})

test('an office head next to a same-name team gets an office prefix, and its interns land in the office', KO, async ($, on) => {
  const prompts: Record<string, string> = {}
  engine(on, { result: LAUNCHED.result, prompts })
  await start($)
  await turnOn($)
  await hire($, '[개발본부/플랫폼] 운영', 'fable', 'max', { tool_use_id: 'X' })
  await hire($, '[개발본부/플랫폼/백엔드팀] API', 'opus', 'high', { tool_use_id: 'O' })
  await hire($, '[개발본부/플랫폼/프론트팀] 화면', 'sonnet', 'low', { tool_use_id: 'T' })
  await spawn($, 'O')
  expect(prompts.O?.startsWith('x\n\n당신은 개발본부/플랫폼의 실장입니다')).toBe(true)
  expect(prompts.O).toContain('"[개발본부/플랫폼/*] (인턴) 할 일"')
  expect(prompts.O).toContain('.chairman/개발본부/플랫폼.office.md')
  expect((await hire($, '[개발본부/플랫폼/*] (인턴) 조사', 'haiku', 'low', { agentId: 'agent-O' })).deny).toBeUndefined()
  const text = await status($)
  expect(text).toMatch(/▸ 플랫폼 · 실장 \S+\n +├ ↳ 인턴 \S+ ● 조사/)
  expect(text).toContain('플랫폼 (근무중 1 · 완료 0 · 누적 1명)')
})

test('a staff head shows the staff unit position, in the chart and in its paragraph', KO, async ($, on) => {
  const prompts: Record<string, string> = {}
  engine(on, { result: LAUNCHED.result, prompts })
  await start($)
  await turnOn($)
  await hire($, '[인사팀/채용팀] 채용', 'opus', 'high', { tool_use_id: 'H1' })
  await hire($, '[인사팀/평가팀] 평가', 'sonnet', 'low', { tool_use_id: 'H2' })
  await spawn($, 'H1')
  expect(prompts.H1?.startsWith('x\n\n당신은 인사팀의 팀장입니다')).toBe(true)
  await hire($, '[감사실] 점검', 'opus', 'high', { tool_use_id: 'A1' })
  await hire($, '[감사실] 재점검', 'sonnet', 'low', { tool_use_id: 'A2' })
  await spawn($, 'A1')
  expect(prompts.A1?.startsWith('x\n\n당신은 감사실의 실장입니다')).toBe(true)
  const ui = await mountPane($, 200, 60)
  const rows = (await paneRows(ui)).join('\n')
  expect(rows).toMatch(/🧾 채용팀[^\n]*\n.*\S+ 상무 · 팀장/)
  expect(rows).toMatch(/🛂 감사실[^\n]*\n.*\S+ 상무 · 실장/)
  expect(rows).not.toContain('본부장')
  await ui.unmount()
})

test('one failed foreground run counts once, even when its report and its tool result both say so', KO, async ($, on) => {
  engine(on, {
    agentHook: async e => {
      const id = (e as { tool_use_id?: string }).tool_use_id ?? ''
      await spawn($, id)
      await report($, `agent-${id}`, 'failed')
      return { result: { status: 'failed' }, isError: true, text: 'Agent failed' }
    },
  })
  await start($)
  await turnOn($)
  await hire($, '[개발팀] 한번실패', 'sonnet', 'low', { tool_use_id: 'X' })
  const line = (await status($)).split('\n').find(row => row.includes('한번실패')) ?? ''
  expect(line).toContain('✗')
  expect(line).not.toContain('🚨')
})

test('only the user decides, and only once reviewers have spoken; code escalations need no verdict', KO, async ($, on) => {
  engine(on, { result: LAUNCHED.result })
  await start($)
  await turnOn($)
  await approval($, { action: 'open', kind: 'committee', category: 'force', subject: 'force push' })
  const early = await $.command.run({ ...RUN, args: 'approve #1' })
  expect(early.text).toBe(STRINGS.ko.approvalInReview(1))
  expect(early.context).toBeUndefined()
  await approval($, { action: 'open', kind: 'hr', category: 'hire', subject: '채용' })
  expect((await $.command.run({ ...RUN, args: 'reject 2' })).text).toBe(STRINGS.ko.approvalInReview(2))
  await approval($, { action: 'open', kind: 'escalation', subject: '#stuck' })
  expect((await $.command.run({ ...RUN, args: '승인 3' })).text).toBe(STRINGS.ko.approvedReply(3))
  for (const origin of [{ kind: 'plugin', name: 'other' }, { kind: 'task-notification' }, { kind: 'unclassified' }]) {
    const forged = await $.command.run({ ...RUN, origin, args: 'approve 1' } as never)
    expect(forged.text).toBe(STRINGS.ko.approvalUserOnly)
  }
  expect((await $.command.run({ ...RUN, args: 'approvals' })).text).toContain('#1 심의위원회/강제 · 검토 중 — force push')
  await hire($, '[인프라팀] 배포', 'opus', 'high', { tool_use_id: 'R' })
  await spawn($, 'R')
  expect((await $.tool.call({ tool: 'Bash', command: 'git push -f', agentId: 'agent-R' } as never)).deny).toBe(STRINGS.ko.riskyBash('force'))
})

test('a partner CLI hidden behind a wrapper still needs Procurement', KO, async ($, on) => {
  engine(on, { result: LAUNCHED.result })
  await start($)
  await turnOn($)
  await hire($, '[QA팀] 검증', 'sonnet', 'low', { tool_use_id: 'Q' })
  await spawn($, 'Q')
  for (const command of ['bash -c "codex exec hi"', 'npx @openai/codex exec hi', 'timeout 60 codex exec', '(codex exec hi)', '\\codex exec', 'nohup codex exec', 'sudo codex exec']) {
    expect([command, (await $.tool.call({ tool: 'Bash', command, agentId: 'agent-Q' } as never)).deny]).toEqual([command, STRINGS.ko.partnerViaProcurement])
  }
})

async function liftFloors(clock: { advance: (ms: number) => Promise<unknown> }, ui: { drawn: () => Promise<unknown> }, ms: number) {
  const floors: string[] = []
  let delivered = false
  for (let at = 0; at < ms; at += 60) {
    await clock.advance(60)
    const rows = await paneRows(ui)
    const top = rows.findIndex(row => /┬─\[\d+F\]/.test(row))
    const floor = /┬─\[(\d+)F\]/.exec(rows[top] ?? '')?.[1] ?? '-'
    if (floors[floors.length - 1] !== floor) floors.push(floor)
    if (rows.slice(top, top + 3).some(row => row.includes('│📨▀█'))) delivered = true
  }
  return { floors, delivered }
}

function reportCount(text: string): number {
  return text.split('\n').filter(line => line.startsWith('📨 보고:')).length
}

test('the demo rides one report up to the top floor, then sends one employee home', KO, async ($, on) => {
  const clock = engine(on)
  await start($)
  await $.command.run({ ...RUN, args: '데모' })
  const ui = await mountPane($, 100, 40)
  expect(reportCount(await status($))).toBe(1)
  const up = await liftFloors(clock, ui, 1440)
  expect(up.floors).toEqual(['5'])
  const report = await liftFloors(clock, ui, 3000)
  expect(report.floors).toEqual(['5', '4', '3', '2', '3', '4', '5'])
  expect(report.delivered).toBe(true)
  const text = await status($)
  expect(reportCount(text)).toBe(2)
  expect(text).toContain('✓ 결제 API 구현')
  expect((await paneRows(ui)).join('\n')).not.toContain('퇴근')
  const home = await liftFloors(clock, ui, 6000)
  expect(home.floors).toEqual(['5', '4', '3', '2', '1'])
  expect(home.delivered).toBe(false)
  const rows = (await paneRows(ui)).join('\n')
  expect(rows).toContain('퇴근 1')
  expect(rows).not.toContain('DB 인덱스')
  expect(await status($)).toContain('DB 인덱스')
  const still = await liftFloors(clock, ui, 3000)
  expect(still.floors).toEqual(['1'])
})

test('demo off in the middle of a ride stops the lift, timers and logs, and the demo can start over', KO, async ($, on) => {
  const clock = engine(on)
  await start($)
  await $.command.run({ ...RUN, args: '데모' })
  const ui = await mountPane($, 100, 40)
  await liftFloors(clock, ui, 1800)
  await $.command.run({ ...RUN, args: 'demo off' })
  expect(await status($)).toContain('아직 직원이 없습니다')
  const quiet = await liftFloors(clock, ui, 12000)
  expect(quiet.floors.length).toBe(1)
  expect(quiet.delivered).toBe(false)
  expect((await paneRows(ui)).join('\n')).not.toContain('퇴근')
  await $.command.run({ ...RUN, args: '데모' })
  expect(reportCount(await status($))).toBe(1)
  expect(await status($)).toContain('● 결제 API 구현')
  const again = await liftFloors(clock, ui, 4440)
  expect(again.delivered).toBe(true)
  expect(reportCount(await status($))).toBe(2)
  await liftFloors(clock, ui, 6000)
  expect((await paneRows(ui)).join('\n')).toContain('퇴근 1')
})

test('running the demo again restarts its timeline instead of doubling it', KO, async ($, on) => {
  const clock = engine(on)
  await start($)
  await $.command.run({ ...RUN, args: '데모' })
  const ui = await mountPane($, 100, 40)
  await liftFloors(clock, ui, 1200)
  await $.command.run({ ...RUN, args: '데모' })
  const early = await liftFloors(clock, ui, 1200)
  expect(early.floors.length).toBe(1)
  expect(reportCount(await status($))).toBe(1)
  await liftFloors(clock, ui, 9000)
  expect(reportCount(await status($))).toBe(2)
  const rows = (await paneRows(ui)).join('\n')
  expect(rows).toContain('퇴근 1')
  expect(rows).not.toContain('퇴근 2')
})

test('with reduced motion the demo only changes the numbers', KO, async ($, on) => {
  const clock = engine(on)
  on('settings.read', () => ({ value: { prefersReducedMotion: true } }))
  await start($)
  await $.command.run({ ...RUN, args: '데모' })
  const ui = await mountPane($, 100, 40)
  const first = await liftFloors(clock, ui, 9000)
  expect(first.floors).toEqual(['-'])
  expect(first.delivered).toBe(false)
  expect(reportCount(await status($))).toBe(2)
  expect((await paneRows(ui)).join('\n')).toContain('퇴근 1')
})

test('a narrow pane gets the same demo without drawing the lift', KO, async ($, on) => {
  const clock = engine(on)
  await start($)
  await $.command.run({ ...RUN, args: '데모' })
  const ui = await mountPane($, 50, 40)
  const run = await liftFloors(clock, ui, 9000)
  expect(run.floors).toEqual(['-'])
  expect(run.delivered).toBe(false)
  expect(reportCount(await status($))).toBe(2)
})
