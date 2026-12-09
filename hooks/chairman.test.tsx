import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'

function engine(on: On) {
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.close', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))
  on('agent.spawn', (_, e) => ({ model: 'claude-sonnet-5', agentId: `agent-${e.tool_use_id}` }))
}

const RUN = {
  command: 'chairman',
  origin: { kind: 'composer' },
  presentation: { isFullscreen: false, columns: 100 },
} as const

test('/chairman turns the mode on and off', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const opened = await $.command.run({ ...RUN, args: '' })
  expect(opened.text).toContain('사장 모드를 켰습니다')
  expect(opened.text).toContain('아직 직원이 없습니다')
  expect(opened.context?.[0]).toContain('Chairman mode')

  const again = await $.command.run({ ...RUN, args: 'status' })
  expect(again.text).toContain('👔 사장 모드 ON')

  const closed = await $.command.run({ ...RUN, args: 'off' })
  expect(closed.text).toContain('사장 모드를 껐습니다')

  const status = await $.command.run({ ...RUN, args: 'status' })
  expect(status.text).toContain('사장 모드 OFF')
})

test('the main session is refused work while the mode is on', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const before = await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect(before.deny).toBeUndefined()

  await $.command.run({ ...RUN, args: 'on' })
  const during = await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect(during.deny ?? (during.isError ? during.text : undefined)).toContain('사장은 직접 일하지 않습니다')

  const asked = await $.tool.call({ tool: 'AskUserQuestion', questions: [] } as never)
  expect(asked.deny).toBeUndefined()

  await $.command.run({ ...RUN, args: 'off' })
  const after = await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect(after.deny).toBeUndefined()
  expect(after.isError).toBeUndefined()
})

test('a subagent keeps working while the mode is on', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.command.run({ ...RUN, args: 'on' })

  const ran = await $.tool.call({ tool: 'Bash', command: 'ls', agentId: 'a1' })
  expect(ran.deny).toBeUndefined()
  expect(ran.isError).toBeUndefined()
})

test('an Agent call hires an employee into its department', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.command.run({ ...RUN, args: 'on' })

  await $.tool.call({
    tool: 'Agent',
    description: '[개발팀] 로그인 API 구현',
    prompt: 'do it',
    model: 'opus',
    effort: 'high',
  })
  await $.tool.call({ tool: 'Agent', description: '이름 없는 일', prompt: 'x', model: 'sonnet' })

  const status = await $.command.run({ ...RUN, args: 'status' })
  expect(status.text).toContain('│ 개발팀 │')
  expect(status.text).toContain('│ 총무팀 │')
  expect(status.text).toContain('부장·5년차 ✓ 로그인 API 구현')
  expect(status.text).toContain('과장·신입 ✓ 이름 없는 일')
})

test('the office pane draws the org chart on every surface', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.command.run({ ...RUN, args: 'on' })
  await $.tool.call({ tool: 'Agent', description: '[QA팀] 회귀 테스트', prompt: 'x', model: 'haiku', effort: 'low' })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({
      plugin: 'chairman',
      surface,
      component: 'Pane',
      requestId: 'chairman-office',
      props: {
        title: 'Chairman · 조직도',
        isFocused: false,
        bodyColumns: 28,
        placement: 'dock',
        scroll: { offset: 0, bodyRows: 20 },
        view: {},
      },
    })
    expect((await ui.find({ type: 'Text', text: /QA팀 \(근무중/ }))?.text).toMatch(/^ +│ QA팀 \(근무중 0 · /)
    expect(await ui.find({ type: 'Text', text: /└ 사원·1년차 ✓ 회귀/ })).toBeDefined()
    await ui.unmount()
  }
})

test('Agent calls made while the mode is off are not recorded', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.tool.call({ tool: 'Agent', description: '[개발팀] 예전 일', prompt: 'x', model: 'opus', effort: 'high' })
  await $.command.run({ ...RUN, args: 'on' })
  const status = await $.command.run({ ...RUN, args: 'status' })
  expect(status.text).toContain('아직 직원이 없습니다')
  expect(status.text).not.toContain('예전 일')
})

test('an employee hired without a model takes the rank of the model it runs on', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.command.run({ ...RUN, args: 'on' })
  await $.tool.call({ tool: 'Agent', description: '[리서치팀] 조사', prompt: 'x', effort: 'low', tool_use_id: 'tu1' } as never)
  await $.agent.spawn({
    tool_use_id: 'tu1',
    prompt: 'x',
    description: '[리서치팀] 조사',
    subagentType: 'general-purpose',
    provider: { plugin: 'engine' },
    parentModel: 'claude-opus-5-5',
    background: false,
    fork: false,
  } as never)
  const status = await $.command.run({ ...RUN, args: 'status' })
  expect(status.text).toContain('과장·1년차')
})
