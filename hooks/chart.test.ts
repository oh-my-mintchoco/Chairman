import { describe, expect, test } from 'claude-code/testing'

import type { ChairmanEmployee, ChairmanOffice } from '../types'
import {
  arrange,
  centerOffset,
  companyTitle,
  departmentIcon,
  displayWidth,
  isIntern,
  knownIcon,
  leaderOf,
  rankBadge,
  splitPath,
  TIER_STYLES,
  tierStyleOf,
  topOf,
  outranks,
  parseDepartment,
  pickName,
  rankOf,
  renderChart,
  renderChartParts,
  renderChartRows,
  renderPaneRows,
  reportText,
  truncate,
  truncateSegments,
  yearsOf,
} from './chart'
import { matchFire, matchUnit, withoutUnit } from './office'
import { findPartner, isEngageable, isGated, PARTNERS, partnerArgv, partnerInputError, partnerRegistry, detectPartnerCommand, TASK_SLOT } from './partners'
import type { PartnerSpec } from './partners'
import { chairmanSection, LOCALES, localeFromName, normalizeLocale, resolveLocale, STRINGS, stringsOf } from './i18n'

const MODEL_OF: Record<string, string> = { 사원: 'haiku', 과장: 'sonnet', 부장: 'opus', 이사: 'fable', Staff: 'haiku', Manager: 'sonnet', Director: 'opus', Executive: 'fable' }

function employee(id: string, department: string, task: string, status: ChairmanEmployee['status'], rank = '부장', years = '5년차'): ChairmanEmployee {
  const model = MODEL_OF[rank]
  return { id, department, task, rank, years, status, ...(model !== undefined ? { model } : {}) }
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
    const lines = renderChart(office, 80, 'ko')
    const mid = lines.findIndex(line => line.includes('✅QA팀 │'))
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
    expect(rankOf('haiku', 'ko')).toBe('사원')
    expect(rankOf('sonnet', 'ko')).toBe('과장')
    expect(rankOf('opus', 'ko')).toBe('부장')
    expect(rankOf('fable', 'ko')).toBe('이사')
    expect(rankOf('claude-opus-5-5', 'ko')).toBe('부장')
    expect(rankOf(undefined, 'ko')).toBe('실장')
    expect(rankOf('inherit', 'ko')).toBe('실장')
  })

  test('years follow the effort', () => {
    expect(yearsOf('low', 'ko')).toBe('1년차')
    expect(yearsOf('medium', 'ko')).toBe('3년차')
    expect(yearsOf('high', 'ko')).toBe('5년차')
    expect(yearsOf('xhigh', 'ko')).toBe('7년차')
    expect(yearsOf('max', 'ko')).toBe('10년차')
    expect(yearsOf(undefined, 'ko')).toBe('신입')
  })

  test('department prefix is parsed', () => {
    expect(parseDepartment('[개발팀] 로그인 API 구현', 'ko')).toEqual({ department: '개발팀', division: '개발팀', task: '로그인 API 구현' })
    expect(parseDepartment('  [ QA팀 ]  회귀 테스트', 'ko')).toEqual({ department: 'QA팀', division: 'QA팀', task: '회귀 테스트' })
    expect(parseDepartment('그냥 일', 'ko')).toEqual({ department: '총무팀', division: '총무팀', task: '그냥 일' })
    expect(parseDepartment('[] 빈 부서', 'ko')).toEqual({ department: '총무팀', division: '총무팀', task: '[] 빈 부서' })
  })
})

describe('renderChart', () => {
  test('wide layout puts departments side by side', () => {
    const lines = renderChart(OFFICE, 100, 'ko')
    expect(lines[0]).toBe('👔 사장 모드 ON · 근무중 2 · 완료 1 · 실패 1 · 부서 3')
    expect(lines.some(line => /└─+┬─+┘/.test(line))).toBe(true)
    const boxRow = lines.find(line => line.includes('│ 💻 개발팀 │'))
    expect(boxRow).toBeDefined()
    expect(boxRow).toContain('│ 🔍 리서치팀 │')
    expect(boxRow).toContain('│ 🧪 QA팀 │')
    expect(lines.some(line => line.includes('👔 사장 (나)'))).toBe(true)
    expect(lines.some(line => /^ +├ 【부장】 5년차 팀장 ● 로그인 API 구현$/.test(line))).toBe(true)
    expect(lines.some(line => /^ +└ \[과장\] 3년차 ✓ 테스트 정리$/.test(line))).toBe(true)
    expect(lines.some(line => /│ +│ 🔍 리서치팀 \(근무중 1 · 완료 0 · 누적 1명\)$/.test(line))).toBe(true)
    for (const line of lines) expect(displayWidth(line)).toBeLessThanOrEqual(100)
  })

  test('box rows line up in display width', () => {
    const lines = renderChart(OFFICE, 100, 'ko')
    const top = lines.findIndex(line => line.includes('│ 💻 개발팀 │')) - 1
    expect(top).toBeGreaterThan(1)
    const widths = [lines[top], lines[top + 1], lines[top + 2]].map(line => displayWidth(line ?? ''))
    expect(widths[0]).toBe(widths[1])
    expect(widths[1]).toBe(widths[2])
    const ceo = lines.findIndex(line => line.includes('사장 (나)'))
    expect(displayWidth(lines[ceo - 1] ?? '')).toBe(displayWidth(lines[ceo] ?? ''))
  })

  test('connector meets every department center', () => {
    const lines = renderChart(OFFICE, 100, 'ko')
    const top = lines.findIndex(line => line.includes('│ 💻 개발팀 │')) - 1
    const connector = lines[top - 1] ?? ''
    const tops = lines[top] ?? ''
    for (let i = 0; i < tops.length; i++) {
      if (tops[i] === '┴') expect(['┌', '┐', '┬', '┼', '├', '┤']).toContain(connector[i])
    }
    expect(connector).not.toContain('┴┬')
    expect(connector).not.toContain('┬┴')
  })

  test('employees hang under their department box', () => {
    const lines = renderChart(OFFICE, 100, 'ko')
    const bottom = lines.find(line => line.includes('┬') && line.startsWith('└')) ?? ''
    const devStem = bottom.indexOf('┬')
    const devRow = lines.find(line => line.includes('【부장】 5년차 팀장 ● 로그인 API 구현')) ?? ''
    expect(devRow[devStem]).toBe('├')
  })

  test('departments keep their cumulative counts', () => {
    const office: ChairmanOffice = { ...OFFICE, hired: { 보안팀: 3, 개발팀: 9, 리서치팀: 1, QA팀: 1 } }
    const lines = renderChart(office, 120, 'ko')
    expect(lines[0]).toContain('부서 4')
    expect(lines.some(line => line.includes('보안팀 │'))).toBe(true)
    expect(lines.some(line => line.includes('보안팀 (근무중 0 · 완료 0 · 누적 3명)'))).toBe(true)
    expect(lines.some(line => line.includes('개발팀 (근무중 1 · 완료 1 · 누적 9명)'))).toBe(true)
  })

  test('narrow layout stacks departments as a tree', () => {
    const lines = renderChart(OFFICE, 30, 'ko')
    expect(lines[1]).toBe('👔 사장 (나)')
    expect(lines[2]).toBe('├─ 💻 개발팀 (근무중 1 · 완료…')
    expect(lines[3]?.startsWith('│   ├─ 【부장】 5년차 팀장  ●')).toBe(true)
    expect(lines[lines.length - 2]).toBe('└─ 🧪 QA팀 (근무중 0 · 완료 0…')
    for (const line of lines) expect(displayWidth(line)).toBeLessThanOrEqual(30)
  })

  test('an empty office invites the first order', () => {
    const lines = renderChart({ isOn: true, staff: [], hired: {} }, 80, 'ko')
    expect(lines.some(line => line.includes('👔 사장 (나)'))).toBe(true)
    expect(lines[lines.length - 1]).toBe('아직 직원이 없습니다. 지시를 내려보세요.')
  })
})

describe('locales', () => {
  test('every locale fills every rank, years and department label', () => {
    for (const locale of LOCALES) {
      const s = stringsOf(locale)
      expect(Object.values(s.ranks).every(Boolean)).toBe(true)
      expect(Object.values(s.years).every(Boolean)).toBe(true)
      expect(Object.values(s.departments).every(Boolean)).toBe(true)
      expect(s.fallbackDepartment).not.toBe('')
      expect(new Set(s.names).size).toBe(s.names.length)
      expect(s.names.length).toBeGreaterThanOrEqual(40)
    }
  })

  test('English labels', () => {
    expect(rankOf('haiku', 'en')).toBe('Staff')
    expect(rankOf('sonnet', 'en')).toBe('Manager')
    expect(rankOf('opus', 'en')).toBe('Director')
    expect(rankOf('fable', 'en')).toBe('Executive')
    expect(rankOf(undefined, 'en')).toBe('Chief of Staff')
    expect(yearsOf('low', 'en')).toBe('1y')
    expect(yearsOf('max', 'en')).toBe('10y')
    expect(yearsOf(undefined, 'en')).toBe('new hire')
    expect(parseDepartment('plain task', 'en')).toEqual({ department: 'General Affairs', division: 'General Affairs', task: 'plain task' })
    expect(rankOf('opus', 'ja')).toBe('部長')
    expect(rankOf('fable', 'zh-CN')).toBe('董事')
  })

  test('department prefixes parse in any language and bracket style', () => {
    expect(parseDepartment('[Engineering] Build the login API', 'en')).toEqual({ department: 'Engineering', division: 'Engineering', task: 'Build the login API' })
    expect(parseDepartment('[開発部] ログイン API の実装', 'ja')).toEqual({ department: '開発部', division: '開発部', task: 'ログイン API の実装' })
    expect(parseDepartment('【研发部】实现登录 API', 'zh-CN')).toEqual({ department: '研发部', division: '研发部', task: '实现登录 API' })
    expect(parseDepartment('［調査部］ 調べる', 'ja')).toEqual({ department: '調査部', division: '調査部', task: '調べる' })
    expect(parseDepartment('[개발팀] 로그인', 'en')).toEqual({ department: '개발팀', division: '개발팀', task: '로그인' })
  })

  test('language names and locale tags normalize to a supported locale', () => {
    for (const name of ['한국어', 'korean', 'Korean', ' ko ', 'ko', 'ko-KR', 'ko_KR.UTF-8', 'KO_kr', '韓国語']) {
      expect(localeFromName(name)).toBe('ko')
    }
    for (const name of ['English', 'english', '영어', 'en-US', 'en_GB.UTF-8', 'C', 'POSIX']) {
      expect(localeFromName(name)).toBe('en')
    }
    for (const name of ['日本語', 'japanese', 'ja', 'ja-JP', 'ja_JP.eucJP', '일본어']) {
      expect(localeFromName(name)).toBe('ja')
    }
    for (const name of ['中文', '简体中文', 'chinese', 'zh', 'zh-CN', 'zh-Hans', 'zh_TW.UTF-8', '중국어']) {
      expect(localeFromName(name)).toBe('zh-CN')
    }
    for (const name of ['', '   ', 'french', 'de_DE.UTF-8', undefined, 42, null]) {
      expect(localeFromName(name)).toBeUndefined()
    }
  })

  test('odd inputs never leave the strings table undefined', () => {
    for (const value of [undefined, null, '', 'ko-KR', 'ko_KR.UTF-8', 'korean', 'xx', 7, {}]) {
      expect(LOCALES).toContain(normalizeLocale(value))
      expect(stringsOf(value).modeOn).toBeDefined()
    }
    expect(stringsOf('ko-KR').modeOn).toBe('👔 사장 모드 ON')
    expect(stringsOf('nonsense').modeOn).toBe('👔 Chairman mode ON')
    expect(renderChart({ isOn: true, staff: [], hired: {} }, 80, 'ko_KR.UTF-8' as never)[0]).toContain('사장 모드 ON')
  })

  test('auto picks the setting first, then the OS locale, then English', () => {
    expect(resolveLocale('ja', { setting: '한국어', env: ['ko_KR.UTF-8'] })).toBe('ja')
    expect(resolveLocale('auto', { setting: '한국어', env: ['en_US.UTF-8'] })).toBe('ko')
    expect(resolveLocale('auto', { setting: 'french', env: [undefined, '', 'ja_JP.UTF-8'] })).toBe('ja')
    expect(resolveLocale('auto', { env: ['C', 'ko_KR.UTF-8'] })).toBe('en')
    expect(resolveLocale('auto', { setting: undefined, env: [] })).toBe('en')
    expect(resolveLocale('auto', {})).toBe('en')
  })

  test('the system prompt section follows the locale and keeps the user-rules override', () => {
    const en = chairmanSection('en')
    expect(en).toContain('`[Engineering] Implement the login API`')
    expect(en).toContain('| opus | Director |')
    expect(en).toContain('| max | 10y |')
    expect(en).toContain('filed under General Affairs')
    expect(en).toContain('NOT a ceiling')
    expect(en).toContain('always override these tables')
    const ko = chairmanSection('ko')
    expect(ko).toContain('# Chairman mode (사장 모드)')
    expect(ko).toContain('`[개발팀] 로그인 API 구현`')
    expect(ko).toContain('| fable | 이사 |')
    expect(ko).toContain('| unspecified | 신입 |')
    expect(ko).toContain('filed under 총무팀')
    expect(ko).toContain('NOT a ceiling')
    expect(ko).toContain('always override these tables')
    expect(chairmanSection('ja')).toContain('| low | 1年目 |')
    expect(chairmanSection('zh-CN')).toContain('| sonnet | 经理 |')
    for (const locale of LOCALES) expect(STRINGS[locale].reminder).toContain('CLAUDE.md')
    expect(STRINGS.en.reminder).toContain('Chairman mode, which the user turned on, asks you to set effort on every Agent call')
    expect(STRINGS.ko.reminder).toContain('사용자가 켠 사장 모드가')
  })
})

describe('scouts', () => {
  test('a higher model outranks the chairman, the same or lower does not', () => {
    expect(outranks('fable', 'claude-opus-5-5')).toBe(true)
    expect(outranks('claude-opus-5-5', 'claude-sonnet-5')).toBe(true)
    expect(outranks('opus', 'claude-opus-5-5')).toBe(false)
    expect(outranks('haiku', 'claude-opus-5-5')).toBe(false)
    expect(outranks('mystery', 'claude-opus-5-5')).toBe(false)
  })

  test('a scout carries a badge and is counted in the header', () => {
    const office: ChairmanOffice = {
      isOn: true,
      staff: [{ ...employee('1', '개발팀', '어려운 일', 'working', '이사', '10년차'), isScout: true }],
      hired: {},
    }
    const lines = renderChart(office, 100, 'ko')
    expect(lines[0]).toContain('⭐ 스카우트 1')
    expect(lines.some(line => line.includes('⭐★이사★ 10년차 ● 어려운 일'))).toBe(true)
  })
})

describe('names', () => {
  test('a name is picked by the id hash, skips used names and numbers past the pool', () => {
    const pool = ['A', 'B', 'C']
    const first = pickName('tu-1', new Set(), pool)
    expect(pickName('tu-1', new Set(), pool)).toBe(first)
    expect(pool).toContain(first)
    const second = pickName('tu-1', new Set([first]), pool)
    expect(second).not.toBe(first)
    expect(pickName('tu-1', new Set(pool), pool)).toMatch(/^[ABC]2$/)
  })

  test('the name shows in chart rows and report lines', () => {
    const office: ChairmanOffice = {
      isOn: true,
      staff: [{ ...employee('1', '개발팀', '로그인 API 구현', 'done'), name: '민준' }],
      hired: {},
    }
    expect(renderChart(office, 100, 'ko').some(line => line.includes('민준 【부장】 5년차 ✓ 로그인 API 구현'))).toBe(true)
    const report = { id: '1', name: '민준', department: '개발팀', task: '로그인 API 구현', model: 'opus', effort: 'high', status: 'done' as const, seq: 1 }
    expect(reportText(report, 'ko')).toBe('📨 보고: 개발팀 민준 【부장】 5년차 — 로그인 API 구현')
    expect(reportText({ ...report, name: 'Alex', department: 'Engineering' }, 'en')).toBe('📨 Reporting: Engineering Alex 【Director】 5y — 로그인 API 구현')
  })
})

describe('reporting', () => {
  const reported: ChairmanOffice = {
    ...OFFICE,
    reports: [
      { id: '2', department: '개발팀', task: '테스트 정리', model: 'sonnet', effort: 'medium', status: 'done', seq: 1 },
      { id: '4', department: 'QA팀', task: '회귀 테스트', model: 'fable', effort: 'max', status: 'failed', seq: 2 },
    ],
  }

  test('report lines sit under the header, newest first', () => {
    const lines = renderChart(reported, 120, 'ko')
    expect(lines[1]).toBe('📨 보고: QA팀 ★이사★ 10년차 — 회귀 테스트 ✗ 실패')
    expect(lines[2]).toBe('📨 보고: 개발팀 [과장] 3년차 — 테스트 정리')
  })

  test('the reporting departments and employees are marked', () => {
    const rows = renderChartRows(reported, 120, 'ko')
    expect(rows.some(row => row.text.includes('│ 📨 🧪 QA팀 │'))).toBe(true)
    expect(rows.find(row => row.text.includes('📨 💻 개발팀 (근무중'))?.tone).toBe('reporting')
    expect(rows.find(row => row.text.includes('테스트 정리') && row.text.includes('📨 [과장]'))?.tone).toBe('reporting')
    expect(rows.find(row => row.text.includes('리서치팀 (근무중'))?.tone).toBe('dept')
  })
})

describe('icons and segments', () => {
  test('a department keeps its icon in every language, default departments differ', () => {
    expect(departmentIcon('개발팀')).toBe('💻')
    expect(departmentIcon('Engineering')).toBe('💻')
    expect(departmentIcon('開発部')).toBe('💻')
    expect(departmentIcon('開発チーム')).toBe('💻')
    expect(departmentIcon('开发部')).toBe('💻')
    expect(departmentIcon('研发部')).toBe('💻')
    expect(departmentIcon('리서치팀')).toBe('🔍')
    expect(departmentIcon('QA')).toBe('🧪')
    expect(departmentIcon('문서팀')).toBe('📝')
    expect(departmentIcon('Design')).toBe('🎨')
    expect(departmentIcon('运维部')).toBe('🔧')
    expect(departmentIcon('총무팀')).toBe('📋')
    expect(departmentIcon('General Affairs')).toBe('📋')
    expect(departmentIcon('総務部')).toBe('📋')
    for (const locale of LOCALES) {
      const icons = [...Object.values(STRINGS[locale].departments), STRINGS[locale].fallbackDepartment].map(departmentIcon)
      expect(new Set(icons).size).toBe(icons.length)
    }
    expect(departmentIcon('보안팀')).toBe(departmentIcon('보안팀'))
    expect(['💻', '🔍', '🧪', '📝', '🎨', '🔧', '📋']).not.toContain(departmentIcon('보안팀'))
    for (const name of ['보안팀', 'Security', '데이터팀', 'Data', 'セキュリティ部', '数据部', 'Legal', 'Sales']) {
      const icon = departmentIcon(name)
      expect([...icon].length).toBe(1)
      expect(/\p{Emoji_Presentation}/u.test(icon)).toBe(true)
      expect(displayWidth(icon)).toBe(2)
    }
  })

  test('segments add up to the plain row in every layout', () => {
    for (const [width, rows] of [[120, undefined], [120, 80], [30, undefined], [30, 80]] as const) {
      for (const row of renderChartRows(OFFICE, width, 'ko', rows === undefined ? {} : { rows })) {
        expect(row.segments.map(one => one.text).join('')).toBe(row.text)
        expect(row.segments.reduce((sum, one) => sum + displayWidth(one.text), 0)).toBe(displayWidth(row.text))
      }
    }
  })

  test('every department box shares one style, the CEO stays neutral and working markers blink', () => {
    const rows = renderChartRows(OFFICE, 120, 'ko')
    const box = rows.find(row => row.text.includes('│ 💻 개발팀 │'))
    const styled = box?.segments.filter(one => one.text.includes('│')) ?? []
    expect(styled.length).toBe(3)
    expect(new Set(styled.map(one => JSON.stringify({ color: one.color, bold: one.bold }))).size).toBe(1)
    expect(styled[0]?.color).toBe('claude')
    expect(styled[2]?.text).toContain('🧪 QA팀')
    const ceo = rows.find(row => row.text.includes('사장 (나)'))
    expect(ceo?.segments.every(one => one.color === undefined)).toBe(true)
    const working = rows.find(row => row.text.includes('로그인 API 구현'))
    expect(working?.segments.find(one => one.text === '●')).toEqual({ text: '●', color: 'success', bold: true, blink: true })
    const done = rows.find(row => row.text.includes('테스트 정리'))
    expect(done?.segments.find(one => one.text.includes('테스트 정리'))?.dim).toBe(true)
  })

  test('boxes with icons line up in display width', () => {
    const office: ChairmanOffice = {
      isOn: true,
      staff: [employee('1', '보안팀', 'x', 'done'), employee('2', 'Engineering', 'y', 'working'), employee('3', '数据部', 'z', 'failed')],
      hired: {},
      reports: [{ id: '1', department: '보안팀', task: 'x', status: 'done', seq: 1 }],
    }
    for (const rows of [renderChartRows(office, 100, 'ko'), renderChartRows(office, 100, 'ko', { rows: 60 })]) {
      const mid = rows.findIndex(row => /Engineering +│/.test(row.text))
      const top = rows.findIndex((row, i) => i < mid && row.text.includes('┴'))
      const bottom = rows.findIndex((row, i) => i > mid && row.text.includes('┬'))
      const widths = rows.slice(top, bottom + 1).map(row => displayWidth(row.text))
      expect(new Set(widths).size).toBe(1)
    }
  })

  test('cut segments end like the plain truncate', () => {
    const segments = [{ text: '로그인 ' }, { text: 'API 구현', color: 'blue' }]
    for (const width of [3, 6, 8, 10, 20]) {
      expect(truncateSegments(segments, width).map(one => one.text).join('')).toBe(truncate('로그인 API 구현', width))
    }
  })
})

describe('pane layout', () => {
  test('the chart block is centered with one offset for every row', () => {
    const width = 140
    const { head, body } = renderChartParts(OFFICE, width, 'ko', { rows: 60 })
    const centered = renderPaneRows(OFFICE, width, 'ko', { rows: 60 })
    expect(centered.slice(0, head.length).map(row => row.text)).toEqual(head.map(row => row.text))
    const offset = centerOffset(body, width)
    expect(offset).toBeGreaterThan(0)
    const widest = Math.max(...body.map(row => displayWidth(row.text)))
    expect(Math.abs(offset - (width - widest) / 2)).toBeLessThanOrEqual(1)
    centered.slice(head.length).forEach((row, i) => {
      expect(row.text).toBe(' '.repeat(offset) + (body[i]?.text ?? ''))
    })
  })

  test('spare rows give a roomier chart, a short pane keeps the compact one', () => {
    const roomy = renderChartRows(OFFICE, 140, 'ko', { rows: 60 })
    const compact = renderChartRows(OFFICE, 140, 'ko')
    expect(roomy.length).toBeGreaterThan(compact.length)
    expect(roomy.some(row => row.text.includes('│  💻 개발팀  │'))).toBe(true)
    expect(renderChartRows(OFFICE, 140, 'ko', { rows: compact.length }).map(row => row.text)).toEqual(compact.map(row => row.text))
    for (const row of roomy) expect(displayWidth(row.text)).toBeLessThanOrEqual(140)
  })

  test('the English chart reads in English', () => {
    const office: ChairmanOffice = {
      isOn: true,
      staff: [{ ...employee('1', 'Engineering', 'Build the login API', 'working', 'Director', '5y'), name: 'Alex' }],
      hired: {},
    }
    const lines = renderChart(office, 100, 'en')
    expect(lines[0]).toBe('👔 Chairman mode ON · working 1 · done 0 · depts 1')
    expect(lines.some(line => line.includes('│ 👔 CEO (me) │'))).toBe(true)
    expect(lines.some(line => line.includes('Engineering (working 1 · done 0 · total 1)'))).toBe(true)
    expect(lines.some(line => line.includes('Alex 【Director】 5y ● Build the login API'))).toBe(true)
    expect(renderChart({ isOn: false, staff: [], hired: {} }, 80, 'en').at(-1)).toBe('No employees yet. Give an order to get started.')
  })
})

describe('divisions and teams', () => {
  test('a prefix parses 1, 2 and 3+ levels, with role markers', () => {
    expect(parseDepartment('[QA팀] 회귀', 'ko')).toEqual({ department: 'QA팀', division: 'QA팀', task: '회귀' })
    expect(parseDepartment('[개발본부/백엔드팀] API', 'ko')).toEqual({ department: '개발본부/백엔드팀', division: '개발본부', team: '백엔드팀', task: 'API' })
    expect(parseDepartment('[개발본부 / 백엔드팀 / 결제] 정산', 'ko')).toEqual({ department: '개발본부/백엔드팀/결제', division: '개발본부', team: '백엔드팀/결제', task: '정산' })
    expect(parseDepartment('[Eng/Backend] (lead) API', 'en')).toMatchObject({ team: 'Backend', role: 'lead', task: 'API' })
    expect(parseDepartment('[개발본부] (부서장) 총괄', 'ko')).toMatchObject({ role: 'head', task: '총괄' })
    expect(parseDepartment('[QA팀] (알바) 로그 정리', 'ko')).toMatchObject({ role: 'intern', task: '로그 정리' })
    expect(parseDepartment('[QA팀] (중요) 회귀', 'ko')).toEqual({ department: 'QA팀', division: 'QA팀', task: '(중요) 회귀' })
    expect(splitPath('a/b/c')).toEqual({ division: 'a', team: 'b/c' })
  })

  const DIVISIONS: ChairmanOffice = {
    isOn: true,
    staff: [
      { ...employee('1', '개발본부/백엔드팀', 'API', 'working'), division: '개발본부', team: '백엔드팀' },
      { ...employee('2', '개발본부/백엔드팀', 'DB', 'done', '과장', '3년차'), division: '개발본부', team: '백엔드팀' },
      { ...employee('3', '개발본부/프론트엔드팀', '화면', 'working', '이사', '10년차'), division: '개발본부', team: '프론트엔드팀' },
      employee('4', 'QA팀', '회귀', 'failed', '사원', '1년차'),
      employee('5', '개발팀', '예전 직원', 'done'),
    ],
    hired: { '개발본부/백엔드팀': 2, '개발본부/프론트엔드팀': 1, QA팀: 1, 개발팀: 1 },
  }

  test('wide layout draws division boxes with team subtrees, and old employees still show', () => {
    const lines = renderChart(DIVISIONS, 140, 'ko')
    const box = lines.find(line => line.includes('│ 💻 개발본부 │')) ?? ''
    expect(box).toContain('│ 🧪 QA팀 │')
    expect(box).toContain('│ 💻 개발팀 │')
    expect(lines.some(line => line.includes('💻 개발본부 (근무중 2 · 완료 1 · 누적 3명)'))).toBe(true)
    expect(lines.some(line => /├ 백엔드팀 \(근무중 1 · 완료 1 · 누적 2명\)$/.test(line))).toBe(true)
    expect(lines.some(line => /└ 프론트엔드팀 \(근무중 1 · 완료 0 · 누적 1명\)$/.test(line))).toBe(true)
    expect(lines.some(line => /│ ├ 【부장】 5년차 팀장 ● API$/.test(line))).toBe(true)
    expect(lines.some(line => /  └ ★이사★ 10년차 부서장 ● 화면$/.test(line))).toBe(true)
    expect(lines.some(line => line.includes('예전 직원'))).toBe(true)
    expect(lines[0]).toContain('부서 3')
    for (const line of lines) expect(displayWidth(line)).toBeLessThanOrEqual(140)
    const top = lines.findIndex(line => line.includes('│ 💻 개발본부 │')) - 1
    expect(new Set([lines[top], lines[top + 1], lines[top + 2]].map(line => displayWidth(line ?? ''))).size).toBe(1)
  })

  test('narrow layout is a three-level tree', () => {
    const lines = renderChart(DIVISIONS, 38, 'ko')
    expect(lines[1]).toBe('👔 사장 (나)')
    expect(lines.some(line => line.startsWith('├─ 💻 개발본부 (근무중 2 · 완료 1'))).toBe(true)
    expect(lines.some(line => line.startsWith('│   ├─ 백엔드팀 (근무중 1 · 완료 1'))).toBe(true)
    expect(lines.some(line => line.startsWith('│   │   ├─ 【부장】 5년차 팀장'))).toBe(true)
    expect(lines.some(line => line.startsWith('│   └─ 프론트엔드팀'))).toBe(true)
    expect(lines.some(line => line.startsWith('│       └─ ★이사★ 10년차 부서장'))).toBe(true)
    for (const line of lines) expect(displayWidth(line)).toBeLessThanOrEqual(38)
  })

  test('the division chart is centered with one offset', () => {
    const { head, body } = renderChartParts(DIVISIONS, 200, 'ko', { rows: 80 })
    const centered = renderPaneRows(DIVISIONS, 200, 'ko', { rows: 80 })
    const offset = centerOffset(body, 200)
    const widest = Math.max(...body.map(row => displayWidth(row.text)))
    expect(Math.abs(offset - (200 - widest) / 2)).toBeLessThanOrEqual(1)
    centered.slice(head.length).forEach((row, i) => expect(row.text).toBe(' '.repeat(offset) + (body[i]?.text ?? '')))
  })

  test('the icon follows the division; a team gets one only when it names a default department', () => {
    expect(departmentIcon('개발본부')).toBe('💻')
    expect(departmentIcon('Engineering')).toBe('💻')
    expect(knownIcon('QA팀')).toBe('🧪')
    expect(knownIcon('백엔드팀')).toBeUndefined()
    const lines = renderChart(DIVISIONS, 140, 'ko')
    expect(lines.some(line => line.includes('├ 백엔드팀 ('))).toBe(true)
  })
})

describe('leads, heads and interns', () => {
  const opus = (id: string, extra: Partial<ChairmanEmployee> = {}): ChairmanEmployee => ({ ...employee(id, '개발본부/백엔드팀', id, 'working'), division: '개발본부', team: '백엔드팀', ...extra })

  test('the top rank leads, the earliest wins ties, and a marker overrides', () => {
    const list = [opus('a'), opus('b', { model: 'fable' }), opus('c', { model: 'fable' })]
    expect(topOf(list, () => false)?.id).toBe('b')
    expect(topOf([...list, opus('d', { model: 'haiku', isLead: true })], one => one.isLead === true)?.id).toBe('d')
    expect(leaderOf(list, '개발본부/백엔드팀')?.id).toBe('b')
    expect(topOf([opus('i', { tier: 'intern', model: 'fable' }), opus('a')], () => false)?.id).toBe('a')
  })

  test('a head is drawn above leads, a single-level department gets one badge', () => {
    const office: ChairmanOffice = {
      isOn: true,
      staff: [
        opus('1'),
        opus('2', { model: 'sonnet', rank: '과장' }),
        { ...opus('3', { model: 'fable', rank: '이사' }), department: '개발본부/프론트엔드팀', team: '프론트엔드팀' },
        { ...opus('4', { model: 'sonnet', rank: '과장' }), department: '개발본부/프론트엔드팀', team: '프론트엔드팀' },
        employee('5', 'QA팀', 'x', 'working'),
        employee('6', 'QA팀', 'y', 'working', '과장', '3년차'),
      ],
      hired: {},
    }
    const rows = renderChartRows(office, 160, 'ko')
    const text = rows.map(row => row.text)
    expect(text.some(line => line.includes('★이사★ 5년차 부서장 ● 3'))).toBe(true)
    expect(text.some(line => line.includes('【부장】 5년차 팀장 ● 1'))).toBe(true)
    expect(text.some(line => line.includes('[과장] 5년차 팀장'))).toBe(false)
    expect(text.filter(line => line.includes('부서장')).length).toBe(1)
    expect(text.some(line => line.includes('【부장】 5년차 팀장 ● x'))).toBe(true)
    const head = rows.find(row => row.text.includes('부서장'))?.segments.find(one => one.text === '부서장')
    const lead = rows.find(row => row.text.includes('팀장 ● 1'))?.segments.find(one => one.text === '팀장')
    expect(head?.color).toBe('warning')
    expect(lead?.color).toBe('claude')
  })

  test('interns hang under their lead with a light tag, and count apart', () => {
    const office: ChairmanOffice = {
      isOn: true,
      staff: [opus('L', { name: '민준' }), opus('M', { name: '서연', model: 'sonnet', rank: '과장' }), opus('I', { name: '하준', tier: 'intern', parentId: 'L', model: 'haiku' })],
      hired: { '개발본부/백엔드팀': 2 },
      interns: { '개발본부/백엔드팀': 3 },
    }
    expect(arrange(office.staff.filter(one => !isIntern(one)), office.staff.filter(isIntern)).map(one => one.id)).toEqual(['L', 'I', 'M'])
    const rows = renderChartRows(office, 140, 'ko')
    const at = rows.findIndex(row => row.text.includes('민준'))
    expect(rows[at + 1]?.text).toContain('↳ 인턴 하준 ● I')
    expect(rows[at + 1]?.segments.find(one => one.text.startsWith('↳'))?.dim).toBe(true)
    expect(rows.some(row => row.text.includes('누적 2명 · 인턴 3명 거쳐감'))).toBe(true)
    expect(rows[0]?.text).toContain('근무중 2 ·')
    expect(renderChart(office, 100, 'en').some(line => line.includes('↳ Intern 하준'))).toBe(true)
    expect(renderChart(office, 100, 'en').some(line => line.includes('3 interns used'))).toBe(true)
  })

  test('a re-engaged employee shows ↻ with its count', () => {
    const office: ChairmanOffice = { isOn: true, staff: [opus('1', { name: '민준', reengaged: 3 })], hired: {} }
    expect(renderChart(office, 100, 'ko').some(line => line.includes('민준 【부장】 5년차 ↻3 ● 1'))).toBe(true)
  })
})

describe('tiers', () => {
  test('each model tier has its own style and wrapper', () => {
    const keys = Object.keys(TIER_STYLES) as (keyof typeof TIER_STYLES)[]
    expect(new Set(keys.map(key => JSON.stringify(TIER_STYLES[key]))).size).toBe(keys.length)
    expect(rankBadge('사원', 'haiku')).toBe('[사원]')
    expect(rankBadge('과장', 'sonnet')).toBe('[과장]')
    expect(rankBadge('실장', undefined)).toBe('[실장]')
    expect(rankBadge('부장', 'opus')).toBe('【부장】')
    expect(rankBadge('이사', 'fable')).toBe('★이사★')
    expect(tierStyleOf('haiku').rank.bold).toBeUndefined()
    expect(tierStyleOf('fable').rank).toEqual({ bold: true, color: 'permission' })
  })

  test('a row styles name and rank by tier, years plain, and widths add up', () => {
    const office: ChairmanOffice = {
      isOn: true,
      staff: (['haiku', 'sonnet', 'opus', 'fable'] as const).map((model, i) => ({ ...employee(String(i), '개발팀', `t${i}`, i === 0 ? 'done' : 'working'), model, name: `n${i}` })),
      hired: {},
    }
    for (const row of renderChartRows(office, 120, 'ko')) {
      expect(row.segments.reduce((sum, one) => sum + displayWidth(one.text), 0)).toBe(displayWidth(row.text))
    }
    const fable = renderChartRows(office, 120, 'ko').find(row => row.text.includes('n3'))
    expect(fable?.segments.find(one => one.text === 'n3')).toMatchObject({ bold: true, color: 'permission' })
    expect(fable?.segments.find(one => one.text.includes('5년차'))?.bold).toBeUndefined()
    const done = renderChartRows(office, 120, 'ko').find(row => row.text.includes('n0'))
    expect(done?.segments.find(one => one.text.includes('t0'))?.dim).toBe(true)
  })
})

describe('partners and company', () => {
  test('every registry entry is complete; unverified ones need opting in', () => {
    for (const spec of PARTNERS) {
      expect(spec.argv.filter(word => word === TASK_SLOT).length).toBe(1)
      expect(spec.bin).not.toContain(' ')
    }
    const byId = new Map(PARTNERS.map(one => [one.id, one]))
    for (const id of ['cursor', 'kilo', 'openhands', 'junie', 'cline']) expect(byId.get(id)?.verified).toBe(false)
    for (const id of ['codex', 'agy', 'gemini', 'copilot', 'aider', 'opencode', 'grok', 'qwen', 'kiro']) expect(byId.get(id)?.verified).toBe(true)
    const installed = new Set(['cursor', 'agy'])
    const base = partnerRegistry({ templates: '', enabled: '' })
    expect(isEngageable(findPartner(base, 'cursor') as PartnerSpec, installed)).toBe(false)
    const opted = partnerRegistry({ templates: '', enabled: 'cursor' })
    expect(isEngageable(findPartner(opted, 'cursor') as PartnerSpec, installed)).toBe(true)
  })

  test('argv keeps the task as one element, safe by default, unsafe only when asked', () => {
    const base = partnerRegistry({ templates: '', enabled: '' })
    const nasty = 'fix it; rm -rf / && echo "$(whoami)"'
    const argv = (id: string, model?: string) => partnerArgv(findPartner(base, id) as PartnerSpec, nasty, model)
    expect(argv('codex')).toEqual(['codex', 'exec', '--skip-git-repo-check', nasty])
    expect(argv('agy', 'gemini-3')).toEqual(['agy', '--model', 'gemini-3', '-p', nasty])
    expect(argv('gemini')).toEqual(['gemini', '-p', nasty])
    expect(argv('copilot')).toEqual(['copilot', '-p', nasty, '-s', '--no-ask-user'])
    expect(argv('aider')).toEqual(['aider', '--message', nasty, '--no-auto-commits', '--no-pretty', '--no-stream'])
    expect(argv('grok')).toEqual(['grok', '--no-auto-update', '--no-alt-screen', '-p', nasty])
    expect(argv('kiro')).toEqual(['kiro-cli', 'chat', '--v3', '--no-interactive', nasty])
    const unattended = partnerRegistry({ templates: '', enabled: '', unattended: 'codex,gemini' })
    expect(partnerArgv(findPartner(unattended, 'codex') as PartnerSpec, 'x')).toEqual(['codex', 'exec', '--sandbox', 'workspace-write', '--skip-git-repo-check', 'x'])
    expect(partnerArgv(findPartner(unattended, 'gemini') as PartnerSpec, 'x')).toEqual(['gemini', '--approval-mode=auto_edit', '-p', 'x'])
    expect(partnerArgv(findPartner(unattended, 'gemini') as PartnerSpec, 'x', 'gemini-3')).toEqual(['gemini', '--approval-mode=auto_edit', '-m', 'gemini-3', '-p', 'x'])
    expect(partnerArgv(findPartner(unattended, 'agy') as PartnerSpec, 'x')).toEqual(['agy', '-p', 'x'])
    const custom = partnerRegistry({ templates: 'cursor=cursor-agent -p --output-format text {task}', enabled: '' })
    expect(partnerArgv(findPartner(custom, 'cursor') as PartnerSpec, 'x')).toEqual(['cursor-agent', '-p', '--output-format', 'text', 'x'])
  })

  test('model and unsafe flags go before the flag that takes the task, never between them', () => {
    const base = partnerRegistry({ templates: '', enabled: '' })
    const argv = (id: string, model?: string) => partnerArgv(findPartner(base, id) as PartnerSpec, 'T', model)
    expect(argv('copilot', 'M')).toEqual(['copilot', '--model', 'M', '-p', 'T', '-s', '--no-ask-user'])
    expect(argv('aider', 'M')).toEqual(['aider', '--model', 'M', '--message', 'T', '--no-auto-commits', '--no-pretty', '--no-stream'])
    expect(argv('gemini', 'M')).toEqual(['gemini', '-m', 'M', '-p', 'T'])
    expect(argv('amp', 'M')).toEqual(['amp', '--model', 'M', '-x', 'T'])
    expect(argv('goose', 'M')).toEqual(['goose', 'run', '--no-session', '-q', '--model', 'M', '-t', 'T'])
    expect(argv('vibe', 'M')).toEqual(['vibe', '--model', 'M', '--prompt', 'T'])
    expect(argv('opencode', 'M')).toEqual(['opencode', 'run', '-m', 'M', 'T'])
    const unattended = partnerRegistry({ templates: '', enabled: '', unattended: 'copilot,vibe' })
    expect(partnerArgv(findPartner(unattended, 'copilot') as PartnerSpec, 'T', 'M')).toEqual(['copilot', '--allow-all-tools', '--model', 'M', '-p', 'T', '-s', '--no-ask-user'])
    expect(partnerArgv(findPartner(unattended, 'vibe') as PartnerSpec, 'T')).toEqual(['vibe', '--auto-approve', '--prompt', 'T'])
  })

  test('a task or model that looks like a flag never becomes one', () => {
    const gemini = findPartner(partnerRegistry({ templates: '', enabled: '' }), 'gemini') as PartnerSpec
    expect(partnerArgv(gemini, '--yolo do it')).toEqual(['gemini', '-p', ' --yolo do it'])
    expect(partnerArgv(gemini, 'x', '--yolo')).toEqual(['gemini', '-p', 'x'])
    expect(partnerInputError('x', '--approval-mode=yolo')).toContain('may not start with "-"')
    expect(partnerInputError('', undefined)).toBe('The task is empty.')
    expect(partnerInputError('-v', 'gemini-3')).toBeUndefined()
  })

  test('partners that auto-approve by default stay gated until listed in partnerUnattended', () => {
    const installed = new Set(['opencode', 'cline', 'openhands', 'goose', 'codex'])
    const base = partnerRegistry({ templates: '', enabled: 'cline,openhands' })
    for (const id of ['opencode', 'cline', 'openhands']) {
      const spec = findPartner(base, id) as PartnerSpec
      expect(spec.unsafeByDefault).toBe(true)
      expect(spec.unsafeReason).toBeDefined()
      expect(isGated(spec)).toBe(true)
      expect(isEngageable(spec, installed)).toBe(false)
    }
    expect(isEngageable(findPartner(base, 'codex') as PartnerSpec, installed)).toBe(true)
    const goose = findPartner(base, 'goose') as PartnerSpec
    expect(isEngageable(goose, installed)).toBe(true)
    expect(goose.env).toEqual({ GOOSE_MODE: 'approve' })
    const opted = partnerRegistry({ templates: 'opencode=opencode run --format json {task}', enabled: 'cline,openhands', unattended: 'opencode,cline,openhands,goose' })
    for (const id of ['opencode', 'cline', 'openhands']) expect(isEngageable(findPartner(opted, id) as PartnerSpec, installed)).toBe(true)
    expect(findPartner(opted, 'goose')?.env).toEqual({ GOOSE_MODE: 'auto' })
    expect(isGated(findPartner(partnerRegistry({ templates: 'opencode=opencode run {task}', enabled: '' }), 'opencode') as PartnerSpec)).toBe(true)
  })

  test('a partner CLI is spotted in a shell command', () => {
    const base = partnerRegistry({ templates: '', enabled: '' })
    expect(detectPartnerCommand(base, 'cd src && agy -p "review"')?.id).toBe('agy')
    expect(detectPartnerCommand(base, 'FOO=1 /usr/local/bin/codex exec "x"')?.id).toBe('codex')
    expect(detectPartnerCommand(base, 'echo codex')).toBeUndefined()
  })

  const PARTNER_OFFICE: ChairmanOffice = {
    ...OFFICE,
    engagements: [
      { id: 'p1', partner: 'codex', department: 'QA팀', task: '교차 검증', status: 'working', seq: 1 },
      { id: 'p2', partner: 'codex', task: '두 번째', status: 'delivered', seq: 2 },
      { id: 'p3', partner: 'agy', task: '세 번째', status: 'failed', seq: 3 },
      { id: 'p4', partner: 'agy', task: '끊김', status: 'terminated', seq: 4 },
    ],
    partnerNames: { codex: '원장 연구소 (Codex)', agy: 'Antigravity' },
  }

  test('partner charts stand beside our chart when there is room, below otherwise, never merged', () => {
    const wide = renderChart(PARTNER_OFFICE, 160, 'ko')
    const beside = wide.find(line => line.includes('👔 사장 (나)')) ?? ''
    expect(wide.some(line => line.includes('🤝 협력사') && line.includes('┌'))).toBe(true)
    expect(wide.some(line => line.includes('│ 🤝 원장 연구소 (Codex) │'))).toBe(true)
    expect(wide.some(line => line.includes('● 교차 검증 (QA팀 발주)'))).toBe(true)
    expect(wide.some(line => line.includes('끊김'))).toBe(false)
    expect(beside).toBeDefined()
    const narrow = renderChart(PARTNER_OFFICE, 60, 'ko')
    const heading = narrow.indexOf('🤝 협력사')
    expect(heading).toBeGreaterThan(narrow.findIndex(line => line.includes('회귀 테스트')))
    for (const line of narrow) expect(displayWidth(line)).toBeLessThanOrEqual(60)
    for (const row of renderChartRows(PARTNER_OFFICE, 160, 'ko')) {
      expect(row.segments.reduce((sum, one) => sum + displayWidth(one.text), 0)).toBe(displayWidth(row.text))
    }
  })

  test('the company name titles the CEO box and the header, and boxes stay aligned', () => {
    const office: ChairmanOffice = { ...OFFICE, company: '페이플로우 주식회사' }
    for (const options of [{}, { rows: 80 }]) {
      const rows = renderChartRows(office, 140, 'ko', options).map(row => row.text)
      expect(rows[0]?.startsWith('🏢 페이플로우 주식회사 · 👔 사장 모드 ON')).toBe(true)
      const top = rows.findIndex(row => row.includes('┌─ 페이플로우 주식회사 ─'))
      expect(top).toBeGreaterThan(0)
      const bottom = rows.findIndex((row, i) => i > top && row.includes('┬'))
      expect(new Set(rows.slice(top, bottom + 1).map(row => displayWidth(row))).size).toBe(1)
    }
    expect(companyTitle('아주아주아주아주아주아주긴회사이름')?.endsWith('…')).toBe(true)
    expect(displayWidth(companyTitle('아주아주아주아주아주아주긴회사이름') ?? '')).toBeLessThanOrEqual(24)
    expect(renderChart({ ...office, staff: [] }, 80, 'ko').some(line => line.includes('┌─ 페이플로우 주식회사 ─'))).toBe(true)
    expect(renderChart(office, 30, 'ko')[1]).toBe('👔 사장 (나) · 페이플로우 주…')
  })
})

describe('office commands', () => {
  const STAFF: ChairmanEmployee[] = [
    { ...employee('1', '개발본부/백엔드팀', 'API', 'working'), name: '민준', division: '개발본부', team: '백엔드팀' },
    { ...employee('2', '개발본부/프론트엔드팀', '화면', 'done'), name: '민준', division: '개발본부', team: '프론트엔드팀' },
    { ...employee('3', 'QA팀', '회귀', 'done'), name: '서연' },
    { ...employee('4', 'QA팀', '예전', 'fired'), name: '하준' },
  ]

  test('fire matches a name, a path, done or all, and reports ambiguity', () => {
    expect(matchFire(STAFF, '서연')).toMatchObject({ kind: 'members', members: [{ id: '3' }] })
    expect(matchFire(STAFF, '민준').kind).toBe('ambiguous')
    expect(matchFire(STAFF, '개발본부/백엔드팀/민준')).toMatchObject({ kind: 'members', members: [{ id: '1' }] })
    expect(matchFire(STAFF, '개발본부')).toMatchObject({ kind: 'members', members: [{ id: '1' }, { id: '2' }] })
    expect(matchFire(STAFF, 'done')).toMatchObject({ kind: 'members', members: [{ id: '2' }, { id: '3' }] })
    expect(matchFire(STAFF, 'all').kind).toBe('members')
    expect(matchFire(STAFF, '하준').kind).toBe('none')
  })

  test('disband finds a unit and drops its counts', () => {
    const unit = matchUnit(STAFF, [{ '개발본부/백엔드팀': 1, '개발본부/프론트엔드팀': 1, QA팀: 2 }], '개발본부')
    expect(unit).toMatchObject({ kind: 'unit', path: '개발본부', isDivision: true })
    expect(withoutUnit({ '개발본부/백엔드팀': 1, '개발본부/프론트엔드팀': 1, QA팀: 2 }, '개발본부')).toEqual({ QA팀: 2 })
    expect(withoutUnit({ '개발본부/백엔드팀': 1, '개발본부/프론트엔드팀': 1 }, '개발본부/백엔드팀')).toEqual({ '개발본부/프론트엔드팀': 1 })
    expect(matchUnit(STAFF, [], '없는팀').kind).toBe('none')
  })
})

describe('the system prompt section in every locale', () => {
  test('it carries the intern criteria, the lead paragraphs, the context rules and company naming', () => {
    for (const locale of LOCALES) {
      const section = chairmanSection(locale)
      const s = STRINGS[locale]
      expect(section).toContain('### Intern hiring criteria')
      expect(section).toContain('Hire an intern only when ALL of these hold')
      expect(section).toContain('Do NOT hire an intern for')
      expect(section).toContain('at most about 3 concurrent interns per lead')
      expect(section).toContain('### Standard paragraph for a team lead')
      expect(section).toContain('### Standard paragraph for a department head')
      expect(section).toContain(s.leadParagraph('<team>', '.chairman/<team>.md', false).split('\n')[2]?.slice(0, 6) ?? '')
      expect(section).toContain('## Context distribution')
      expect(section).toContain('1. Report format.')
      expect(section).toContain('2. Handoff files.')
      expect(section).toContain("add a `.chairman/` line to that project's root .gitignore")
      expect(section).toContain('3. Keep specialists.')
      expect(section).toContain('SendMessage')
      expect(section).toContain('## Company names')
      expect(section).toContain('mcp__chairman__Company')
      expect(section).toContain('## Safeguards')
      expect(section).toContain('At most 5 consecutive follow-up rounds')
      expect(chairmanSection(locale, true, [], 8)).toContain('At most 8 consecutive follow-up rounds')
      for (const head of [false, true]) {
        const paragraph = s.leadParagraph('개발본부/백엔드팀', '.chairman/개발본부/백엔드팀.md', head)
        expect(paragraph).toContain('.chairman/개발본부/백엔드팀.md')
        expect(paragraph).toContain('.gitignore')
        expect(paragraph.split('\n').length).toBe(3)
        expect(paragraph).toContain('Intern hiring criteria')
        expect(paragraph).not.toContain('TaskStop')
      }
      expect(section.split('Do NOT hire an intern for').length).toBe(2)
      expect(section.length).toBeLessThan(11000)
      expect(section).toContain('Chairman mode, which the user turned on, asks you to set effort on every Agent call')
      expect(section).not.toContain("user's explicit instruction to set effort")
    }
    expect(chairmanSection('ko')).toContain('당신은 개발본부/백엔드팀의 팀장입니다')
    expect(chairmanSection('ko')).toContain('당신은 개발본부의 부서장입니다')
    expect(chairmanSection('en')).not.toContain('The same paragraph in English')
  })

  test('the cycle cap note counts up and then stops the run', () => {
    for (const locale of LOCALES) {
      const s = STRINGS[locale]
      expect(s.cycleNote(2, 5)).not.toBe(s.cycleNote(5, 5))
      expect(s.cycleNote(5, 5)).toContain('5/5')
    }
    expect(STRINGS.en.cycleNote(5, 5)).toContain('stop, report the Backlog')
  })
})
