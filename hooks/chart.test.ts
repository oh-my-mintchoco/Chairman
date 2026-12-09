import { describe, expect, test } from 'claude-code/testing'

import type { ChairmanEmployee, ChairmanOffice } from '../types'
import { displayWidth, parseDepartment, rankOf, renderChart, truncate, yearsOf } from './chart'

function employee(id: string, department: string, task: string, status: ChairmanEmployee['status'], rank = '부장', years = '5년차'): ChairmanEmployee {
  return { id, department, task, rank, years, status }
}

const OFFICE: ChairmanOffice = {
  isOn: true,
  staff: [
    employee('1', '개발팀', '로그인 API 구현', 'working'),
    employee('2', '개발팀', '테스트 정리', 'done', '과장', '3년차'),
    employee('3', '리서치팀', '라이브러리 조사', 'working', '사원', '1년차'),
    employee('4', 'QA팀', '회귀 테스트', 'failed', '이사', '10년차'),
  ],
  hired: { 개발팀: 2, 리서치팀: 1, QA팀: 1 },
}

describe('width', () => {
  test('Hangul and emoji count as two columns', () => {
    expect(displayWidth('abc')).toBe(3)
    expect(displayWidth('개발팀')).toBe(6)
    expect(displayWidth('👔')).toBe(2)
    expect(displayWidth('┌─┐')).toBe(3)
    expect(displayWidth('QA팀')).toBe(4)
  })

  test('emoji clusters count as two columns', () => {
    expect(displayWidth('✅')).toBe(2)
    expect(displayWidth('⏳')).toBe(2)
    expect(displayWidth('⭐')).toBe(2)
    expect(displayWidth('☀️')).toBe(2)
    expect(displayWidth('❤️')).toBe(2)
    expect(displayWidth('👨‍💻')).toBe(2)
    expect(displayWidth('🇰🇷')).toBe(2)
    expect(displayWidth('👍🏽')).toBe(2)
    expect(displayWidth('é')).toBe(1)
    expect(truncate('👨‍💻👨‍💻👨‍💻', 5)).toBe('👨‍💻👨‍💻…')
  })

  test('emoji department boxes stay aligned', () => {
    const office: ChairmanOffice = {
      isOn: true,
      staff: [employee('1', '✅QA팀', 'x', 'done'), employee('2', '👨‍💻개발팀', 'y', 'working')],
      hired: {},
    }
    const lines = renderChart(office, 80)
    const mid = lines.findIndex(line => line.includes('│ ✅QA팀 │'))
    expect(mid).toBeGreaterThan(1)
    const widths = [lines[mid - 1], lines[mid], lines[mid + 1]].map(line => displayWidth(line ?? ''))
    expect(widths[0]).toBe(widths[1])
    expect(widths[1]).toBe(widths[2])
  })

  test('truncate cuts by display width', () => {
    expect(truncate('로그인 API 구현', 8)).toBe('로그인 …')
    expect(truncate('로그인API', 6)).toBe('로그…')
    expect(displayWidth(truncate('가나다라마바사', 9))).toBeLessThanOrEqual(9)
    expect(truncate('short', 10)).toBe('short')
  })
})

describe('mapping', () => {
  test('rank follows the model', () => {
    expect(rankOf('haiku')).toBe('사원')
    expect(rankOf('sonnet')).toBe('과장')
    expect(rankOf('opus')).toBe('부장')
    expect(rankOf('fable')).toBe('이사')
    expect(rankOf('claude-opus-5-5')).toBe('부장')
    expect(rankOf(undefined)).toBe('실장')
    expect(rankOf('inherit')).toBe('실장')
  })

  test('years follow the effort', () => {
    expect(yearsOf('low')).toBe('1년차')
    expect(yearsOf('medium')).toBe('3년차')
    expect(yearsOf('high')).toBe('5년차')
    expect(yearsOf('xhigh')).toBe('7년차')
    expect(yearsOf('max')).toBe('10년차')
    expect(yearsOf(undefined)).toBe('신입')
  })

  test('department prefix is parsed', () => {
    expect(parseDepartment('[개발팀] 로그인 API 구현')).toEqual({ department: '개발팀', task: '로그인 API 구현' })
    expect(parseDepartment('  [ QA팀 ]  회귀 테스트')).toEqual({ department: 'QA팀', task: '회귀 테스트' })
    expect(parseDepartment('그냥 일')).toEqual({ department: '총무팀', task: '그냥 일' })
    expect(parseDepartment('[] 빈 부서')).toEqual({ department: '총무팀', task: '[] 빈 부서' })
  })
})

describe('renderChart', () => {
  test('wide layout puts departments side by side', () => {
    const lines = renderChart(OFFICE, 100)
    expect(lines[0]).toBe('👔 사장 모드 ON · 근무중 2 · 완료 1 · 실패 1 · 부서 3')
    expect(lines.some(line => /└─+┬─+┘/.test(line))).toBe(true)
    const boxRow = lines.find(line => line.includes('│ 개발팀 │'))
    expect(boxRow).toBeDefined()
    expect(boxRow).toContain('│ 리서치팀 │')
    expect(boxRow).toContain('│ QA팀 │')
    expect(lines.some(line => line.includes('👔 사장 (나)'))).toBe(true)
    expect(lines.some(line => /^ +├ 부장·5년차 ● 로그인 API 구현$/.test(line))).toBe(true)
    expect(lines.some(line => /^ +└ 과장·3년차 ✓ 테스트 정리$/.test(line))).toBe(true)
    expect(lines.some(line => /│ +│ 리서치팀 \(근무중 1 · 완료 0 · 누적 1명\)$/.test(line))).toBe(true)
    for (const line of lines) expect(displayWidth(line)).toBeLessThanOrEqual(100)
  })

  test('box rows line up in display width', () => {
    const lines = renderChart(OFFICE, 100)
    const top = lines.findIndex(line => line.includes('│ 개발팀 │')) - 1
    expect(top).toBeGreaterThan(1)
    const widths = [lines[top], lines[top + 1], lines[top + 2]].map(line => displayWidth(line ?? ''))
    expect(widths[0]).toBe(widths[1])
    expect(widths[1]).toBe(widths[2])
    const ceo = lines.findIndex(line => line.includes('사장 (나)'))
    expect(displayWidth(lines[ceo - 1] ?? '')).toBe(displayWidth(lines[ceo] ?? ''))
  })

  test('connector meets every department center', () => {
    const lines = renderChart(OFFICE, 100)
    const top = lines.findIndex(line => line.includes('│ 개발팀 │')) - 1
    const connector = lines[top - 1] ?? ''
    const tops = lines[top] ?? ''
    for (let i = 0; i < tops.length; i++) {
      if (tops[i] === '┴') expect(['┌', '┐', '┬', '┼', '├', '┤']).toContain(connector[i])
    }
    expect(connector).not.toContain('┴┬')
    expect(connector).not.toContain('┬┴')
  })

  test('employees hang under their department box', () => {
    const lines = renderChart(OFFICE, 100)
    const bottom = lines.find(line => line.includes('┬') && line.startsWith('└')) ?? ''
    const devStem = bottom.indexOf('┬')
    const devRow = lines.find(line => line.includes('부장·5년차 ● 로그인 API 구현')) ?? ''
    expect(devRow[devStem]).toBe('├')
  })

  test('departments keep their cumulative counts', () => {
    const office: ChairmanOffice = { ...OFFICE, hired: { 보안팀: 3, 개발팀: 9, 리서치팀: 1, QA팀: 1 } }
    const lines = renderChart(office, 120)
    expect(lines[0]).toContain('부서 4')
    expect(lines.some(line => line.includes('│ 보안팀 │'))).toBe(true)
    expect(lines.some(line => line.includes('└ 보안팀 (근무중 0 · 완료 0 · 누적 3명)'))).toBe(true)
    expect(lines.some(line => line.includes('개발팀 (근무중 1 · 완료 1 · 누적 9명)'))).toBe(true)
  })

  test('narrow layout stacks departments as a tree', () => {
    const lines = renderChart(OFFICE, 30)
    expect(lines[1]).toBe('👔 사장 (나)')
    expect(lines[2]).toBe('├─ 개발팀 (근무중 1 · 완료 1 …')
    expect(lines[3]?.startsWith('│   ├─ 부장 · 5년차  ● ')).toBe(true)
    expect(lines[lines.length - 2]).toBe('└─ QA팀 (근무중 0 · 완료 0 · …')
    for (const line of lines) expect(displayWidth(line)).toBeLessThanOrEqual(30)
  })

  test('an empty office invites the first order', () => {
    const lines = renderChart({ isOn: true, staff: [], hired: {} }, 80)
    expect(lines.some(line => line.includes('👔 사장 (나)'))).toBe(true)
    expect(lines[lines.length - 1]).toBe('아직 직원이 없습니다. 지시를 내려보세요.')
  })
})
