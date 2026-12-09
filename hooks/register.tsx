import { atom, read, update } from 'claude-code'
import type { Register, StateDollar } from 'claude-code'

import type { ChairmanEmployee, ChairmanOffice, ChairmanStatus } from '../types'
import { parseDepartment, rankOf, renderChart, renderChartRows, yearsOf } from './chart'
import type { ChartTone } from './chart'
import { ALLOWED_TOOLS, CHAIRMAN_REMINDER, CHAIRMAN_SECTION, DENY_REASON, OFF_NOTE } from './prompt'

const PANE = 'chairman-office'
const PANE_TITLE = 'Chairman · 조직도'
const STATUS_TEXT = '👔 사장 모드'
const MAX_STAFF = 60

const isOn = atom({ plugin: 'chairman', key: 'isOn' } as const, false)
const docksPane = atom({ plugin: 'chairman', key: 'docksPane' } as const, false)
const staff = atom({ plugin: 'chairman', key: 'staff' } as const, [] as ChairmanEmployee[], {
  shape: 'staff-1',
})
const hired = atom({ plugin: 'chairman', key: 'hired' } as const, {} as Record<string, number>, {
  shape: 'hired-1',
})

async function officeOf($: StateDollar): Promise<ChairmanOffice> {
  return {
    isOn: await read($, isOn),
    staff: await read($, staff),
    hired: await read($, hired),
  }
}

function setStatus(list: ChairmanEmployee[], match: (one: ChairmanEmployee) => boolean, status: ChairmanStatus, agentId?: string): ChairmanEmployee[] {
  return list.map(one =>
    match(one) ? { ...one, status, ...(agentId !== undefined ? { agentId } : {}) } : one,
  )
}

function statusOfResult(result: unknown): ChairmanStatus {
  if (result !== null && typeof result === 'object' && 'status' in result) {
    const status = (result as { status?: unknown }).status
    if (typeof status === 'string' && status.includes('launched')) return 'working'
  }
  return 'done'
}

function agentIdOfResult(result: unknown): string | undefined {
  if (result !== null && typeof result === 'object' && 'agentId' in result) {
    const id = (result as { agentId?: unknown }).agentId
    if (typeof id === 'string') return id
  }
  return undefined
}

const TONES: Record<ChartTone, { color?: string; dimColor?: boolean; bold?: boolean }> = {
  header: { color: 'claude', bold: true },
  ceo: { bold: true },
  line: {},
  dept: { bold: true },
  working: { color: 'success' },
  done: { dimColor: true },
  failed: { color: 'error' },
  empty: { dimColor: true },
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'chairman',
      description: '사장 모드: 이 세션은 지시만 하고 모든 일을 직원(subagent)에게 맡깁니다',
      argumentHint: '[on|off|status]',
    })
    if (await read($, isOn)) {
      $.ui.status(STATUS_TEXT)
      if (await read($, docksPane)) void $.ui.open({ id: PANE, title: PANE_TITLE })
    }
    return next(e)
  })

  on('command.run', { command: 'chairman' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    const width = Math.max(20, e.presentation.columns - 4)
    await update($, docksPane, () => e.presentation.isFullscreen, { lasts: 'transcript' })

    if (arg === 'off') {
      const wasOn = await read($, isOn)
      await update($, isOn, () => false, { lasts: 'transcript' })
      $.ui.status(undefined)
      await $.ui.close({ id: PANE })
      return {
        text: wasOn ? '사장 모드를 껐습니다. 이제 이 세션이 직접 일합니다.' : '사장 모드는 이미 꺼져 있습니다.',
        context: [OFF_NOTE],
      }
    }

    if (arg === 'status') {
      const office = await officeOf($)
      return {
        text: renderChart(office, width).join('\n'),
        isTextDisplayOnly: true,
      }
    }

    if (arg !== '' && arg !== 'on') {
      return { text: '사용법: /chairman [on|off|status]', isTextDisplayOnly: true }
    }

    const wasOn = await read($, isOn)
    await update($, isOn, () => true, { lasts: 'transcript' })
    $.ui.status(STATUS_TEXT)
    void $.ui.open({ id: PANE, title: PANE_TITLE })
    const office = await officeOf($)
    const intro = wasOn
      ? '사장 모드가 이미 켜져 있습니다. 현재 조직도입니다.'
      : '사장 모드를 켰습니다. 이제 이 세션은 지시만 하고, 모든 일은 부서별 직원(subagent)에게 맡깁니다. 직급 = 모델, 연차 = effort. 끄려면 /chairman off'
    return {
      text: [intro, '', ...renderChart(office, width)].join('\n'),
      context: [CHAIRMAN_SECTION],
    }
  })

  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    if (e.traits.includes('teammate') || !(await read($, isOn))) return composed
    return {
      sections: [
        ...composed.sections.filter(section => section.id !== 'chairman:ceo'),
        { id: 'chairman:ceo', text: CHAIRMAN_SECTION, scope: 'session' as const },
      ],
    }
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.command !== undefined || e.isMeta === true || !(await read($, isOn))) return next(e)
    return next({ ...e, context: [...(e.context ?? []), CHAIRMAN_REMINDER] })
  })

  on('tool.call', async ($, e, next) => {
    if (e.agentId !== undefined || next.origin.plugin !== 'engine') return next(e)
    if (ALLOWED_TOOLS.has(String(e.tool))) return next(e)
    if (!(await read($, isOn))) return next(e)
    return { deny: DENY_REASON }
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'Agent' }, async ($, e, next) => {
    if (e.agentId !== undefined || !(await read($, isOn))) return next(e)
    const id = e.tool_use_id
    try {
      const { department, task } = parseDepartment(e.description ?? '')
      const employee: ChairmanEmployee = {
        id,
        department,
        task,
        rank: rankOf(e.model),
        years: yearsOf(e.effort),
        status: 'working',
        ...(e.model !== undefined ? { model: e.model } : {}),
        ...(e.effort !== undefined ? { effort: e.effort } : {}),
        ...(e.subagent_type !== undefined ? { subagentType: e.subagent_type } : {}),
      }
      await update($, staff, list => [...list.filter(one => one.id !== id), employee].slice(-MAX_STAFF), { lasts: 'transcript' })
      await update($, hired, counts => ({ ...counts, [department]: (counts[department] ?? 0) + 1 }), { lasts: 'transcript' })
    } catch {}
    const ran = await next(e)
    try {
      const failed = ran.deny !== undefined || ran.isError === true
      const status = failed ? 'failed' : statusOfResult(ran.result)
      const agentId = failed ? undefined : agentIdOfResult(ran.result)
      await update($, staff, list =>
        setStatus(list, one => one.id === id && (one.status === 'working' || status !== 'working'), status, agentId),
        { lasts: 'transcript' },
      )
    } catch {}
    return ran
  })

  on('agent.spawn', async ($, e, next) => {
    const spawned = await next(e)
    try {
      if (spawned.agentId !== undefined && e.tool_use_id !== '' && e.parentAgentId === undefined) {
        const agentId = spawned.agentId
        const model = spawned.model
        await update(
          $,
          staff,
          list =>
            list.map(one =>
              one.id !== e.tool_use_id
                ? one
                : { ...one, agentId, ...(one.model === undefined && model ? { model, rank: rankOf(model) } : {}) },
            ),
          { lasts: 'transcript' },
        )
      }
    } catch {}
    return spawned
  })

  on('agent.report', async ($, e, next) => {
    try {
      const status: ChairmanStatus = e.status === 'completed' ? 'done' : 'failed'
      await update($, staff, list => setStatus(list, one => one.agentId === e.agentId, status), { lasts: 'transcript' })
    } catch {}
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const office = await officeOf($)
    const width = Math.max(20, e.props.bodyColumns)
    const rows = renderChartRows(office, width)
    return (
      <Box flexDirection="column">
        {!office.isOn && <Text dimColor>사장 모드가 꺼져 있습니다. /chairman 으로 켜세요.</Text>}
        <Box flexDirection="column" overflowX="scroll">
          {rows.map(row => (
            <Text {...TONES[row.tone]} wrap="truncate-end">
              {row.text === '' ? ' ' : row.text}
            </Text>
          ))}
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || !(await read($, isOn))) return next(e)
    const list = await read($, staff)
    const working = list.filter(one => one.status === 'working').length
    const departments = new Set([...Object.keys(await read($, hired)), ...list.map(one => one.department)]).size
    const { Text } = $.ui.resolve(e)
    return (
      <Text color="claude" wrap="truncate-end">
        👔 CHAIRMAN · 근무중 {working}명 · 부서 {departments}개
      </Text>
    )
  })
}
