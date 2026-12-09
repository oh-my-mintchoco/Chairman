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
  positionOfWord,
  positionsOf,
  rankBadge,
  splitPath,
  TITLE_KEYS,
  TITLE_ORDER,
  TITLE_STYLES,
  titleOf,
  titleStyleOf,
  topOf,
  outranks,
  coordinatedOf,
  joinPath,
  parseDepartment,
  positionUnit,
  resolveOffice,
  shownPath,
  scopesOf,
  staffKeyOf,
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
  deskTexts,
  isOverloaded,
  positionLabel,
  prefixOf,
  unitKeyOf,
} from './chart'
import {
  hasApproval,
  internsAreFull,
  issueTagOf,
  parallelIsFull,
  riskyCategory,
  teamIsFull,
  useApprovals,
  armApprovals,
  verdictProblem,
} from './governance'
import { matchFire, matchUnit, withoutUnit } from './office'
import { findPartner, isEngageable, isGated, mentionsEngagement, PARTNERS, partnerArgv, partnerInputError, partnerRegistry, detectPartnerCommand, reviewNote, TASK_SLOT } from './partners'
import type { PartnerSpec } from './partners'
import { chairmanSection, leadBrief, LOCALES, localeFromName, normalizeLocale, REPORT_FORMAT, resolveLocale, spawnAddendum, STRINGS, stringsOf } from './i18n'

const MODEL_OF: Record<string, string> = { 사원: 'haiku', 과장: 'sonnet', 부장: 'opus', 전무: 'fable', Associate: 'haiku', Manager: 'sonnet', Director: 'opus', SVP: 'fable' }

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
    employee('4', 'QA팀', '회귀 테스트', 'failed', '전무', '10년차'),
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
  test('the model sets the band and the effort sets the sub-title', () => {
    const ladder: Record<string, readonly string[]> = {
      ko: ['사원', '대리', '과장', '차장', '부장', '상무', '전무', '부사장'],
      en: ['Associate', 'Senior Associate', 'Manager', 'Senior Manager', 'Director', 'VP', 'SVP', 'EVP'],
      ja: ['社員', '主任', '課長', '次長', '部長', '常務', '専務', '副社長'],
      'zh-CN': ['专员', '高级专员', '经理', '高级经理', '总监', '副总裁', '高级副总裁', '执行副总裁'],
    }
    for (const locale of LOCALES) {
      const names = ladder[locale] ?? []
      ;(['haiku', 'sonnet', 'opus', 'fable'] as const).forEach((model, band) => {
        expect(rankOf(model, 'low', locale)).toBe(names[band * 2])
        expect(rankOf(model, 'medium', locale)).toBe(names[band * 2])
        for (const effort of ['high', 'xhigh', 'max']) expect(rankOf(model, effort, locale)).toBe(names[band * 2 + 1])
      })
    }
    expect(TITLE_KEYS.map(key => TITLE_ORDER[key])).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    expect(rankOf('claude-opus-5-5', 'xhigh', 'ko')).toBe('상무')
    expect(rankOf(undefined, 'high', 'ko')).toBe('미정')
    expect(rankOf('inherit', 'high', 'ko')).toBe('미정')
    expect(rankOf('inherit', 'high', 'ko', 'claude-sonnet-5')).toBe('차장')
    expect(rankOf(undefined, undefined, 'ko', 'claude-fable-5')).toBe('전무')
    expect(rankOf('mystery', 'max', 'en')).toBe('Unassigned')
    expect(rankOf('opus', 7, 'ko')).toBe('부장')
    expect(titleOf('haiku', undefined)).toBe('associate')
    expect(titleOf('fable', 'MAX')).toBe('evp')
    expect([stringsOf('ja').unsetRank, stringsOf('zh-CN').unsetRank]).toEqual(['未定', '待定'])
  })

  test('years follow the effort', () => {
    expect(yearsOf('low', 'ko')).toBe('1년차')
    expect(yearsOf('medium', 'ko')).toBe('3년차')
    expect(yearsOf('high', 'ko')).toBe('5년차')
    expect(yearsOf('xhigh', 'ko')).toBe('7년차')
    expect(yearsOf('max', 'ko')).toBe('10년차')
    expect(yearsOf(undefined, 'ko')).toBe('신입')
    expect(yearsOf(5, 'ko')).toBe('신입')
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
    expect(lines.some(line => /^ +├ 【부장】 5년차 · 팀장 ● 로그인 API 구현$/.test(line))).toBe(true)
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
    const devRow = lines.find(line => line.includes('【부장】 5년차 · 팀장 ● 로그인 API 구현')) ?? ''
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
    expect(lines[3]?.startsWith('│   ├─ 【부장】 5년차 · 팀장')).toBe(true)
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
      expect(TITLE_KEYS.every(key => s.titles[key] !== '')).toBe(true)
      expect(new Set(Object.values(s.titles)).size).toBe(8)
      expect(new Set(Object.values(s.positions)).size).toBe(5)
      expect(Object.values(s.years).every(Boolean)).toBe(true)
      expect(Object.values(s.departments).every(Boolean)).toBe(true)
      expect(s.fallbackDepartment).not.toBe('')
      expect(new Set(s.names).size).toBe(s.names.length)
      expect(s.names.length).toBeGreaterThanOrEqual(40)
    }
  })

  test('English labels', () => {
    expect(rankOf('haiku', 'low', 'en')).toBe('Associate')
    expect(rankOf('sonnet', 'high', 'en')).toBe('Senior Manager')
    expect(rankOf('opus', 'medium', 'en')).toBe('Director')
    expect(rankOf('fable', 'max', 'en')).toBe('EVP')
    expect(rankOf(undefined, 'low', 'en')).toBe('Unassigned')
    expect(yearsOf('low', 'en')).toBe('1y')
    expect(yearsOf('max', 'en')).toBe('10y')
    expect(yearsOf(undefined, 'en')).toBe('new hire')
    expect(parseDepartment('plain task', 'en')).toEqual({ department: 'General Affairs', division: 'General Affairs', task: 'plain task' })
    expect(rankOf('opus', 'low', 'ja')).toBe('部長')
    expect(rankOf('fable', 'high', 'zh-CN')).toBe('执行副总裁')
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
    expect(en).toContain('| opus | Director | VP |')
    expect(en).toContain('max 10y')
    expect(en).toContain('filed under General Affairs')
    expect(en).toContain('NOT a ceiling')
    expect(en).toContain('always override these tables')
    const ko = chairmanSection('ko')
    expect(ko).toContain('## Positions (직책)')
    expect(ko).toContain('| 팀장 | (팀장) or (lead) |')
    expect(ko).toContain('| 본부장 | (본부장) or (head) |')
    expect(ko).toContain('| 총괄 | (총괄) or (coordinator) | never')
    expect(ko).toContain('# Chairman mode (사장 모드)')
    expect(ko).toContain('`[개발팀] 로그인 API 구현`')
    expect(ko).toContain('| fable | 전무 | 부사장 |')
    expect(ko).toContain('unset 신입')
    expect(ko).toContain('an unknown model shows 미정')
    expect(ko).toContain('filed under 총무팀')
    expect(ko).toContain('NOT a ceiling')
    expect(ko).toContain('always override these tables')
    expect(chairmanSection('ja')).toContain('low 1年目')
    expect(chairmanSection('zh-CN')).toContain('| sonnet | 经理 | 高级经理 |')
    for (const locale of LOCALES) expect(chairmanSection(locale).trimEnd().endsWith('level those rules forbid.')).toBe(true)
    for (const locale of LOCALES) expect(STRINGS[locale].reminder).toContain('CLAUDE.md')
    expect(STRINGS.en.reminder).toContain('Chairman mode, which the user turned on, asks you to set effort on every Agent call')
    expect(STRINGS.ko.reminder).toContain('사용자가 켠 사장 모드가')
  })
})

describe('scouts', () => {
  test('a higher band, or the same band with more effort, outranks the chairman', () => {
    expect(outranks({ model: 'fable' }, { model: 'claude-opus-5-5' })).toBe(true)
    expect(outranks({ model: 'claude-opus-5-5', effort: 'low' }, { model: 'claude-sonnet-5', effort: 'max' })).toBe(true)
    expect(outranks({ model: 'opus' }, { model: 'claude-opus-5-5' })).toBe(false)
    expect(outranks({ model: 'haiku', effort: 'max' }, { model: 'claude-opus-5-5', effort: 'low' })).toBe(false)
    expect(outranks({ model: 'mystery' }, { model: 'claude-opus-5-5' })).toBe(false)
    expect(outranks({ model: 'opus', effort: 'xhigh' }, { model: 'claude-opus-5-5', effort: 'high' })).toBe(true)
    expect(outranks({ model: 'opus', effort: 'high' }, { model: 'claude-opus-5-5', effort: 'high' })).toBe(false)
    expect(outranks({ model: 'opus', effort: 'max' }, { model: 'claude-opus-5-5' })).toBe(false)
    expect(outranks({ model: 'opus', effort: 'max' }, { model: 'claude-opus-5-5', effort: 9 })).toBe(false)
  })

  test('a scout carries a badge and is counted in the header', () => {
    const office: ChairmanOffice = {
      isOn: true,
      staff: [{ ...employee('1', '개발팀', '어려운 일', 'working', '전무', '10년차'), isScout: true }],
      hired: {},
    }
    const lines = renderChart(office, 100, 'ko')
    expect(lines[0]).toContain('⭐ 스카우트 1')
    expect(lines.some(line => line.includes('⭐☆전무☆ 10년차 ● 어려운 일'))).toBe(true)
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
    expect(reportText(report, 'ko')).toBe('📨 보고: 개발팀 민준 【상무】 5년차 — 로그인 API 구현')
    expect(reportText({ ...report, name: 'Alex', department: 'Engineering' }, 'en')).toBe('📨 Reporting: Engineering Alex 【VP】 5y — 로그인 API 구현')
    expect(reportText({ ...report, model: undefined, effort: undefined }, 'ko', {}, 'claude-sonnet-5')).toBe('📨 보고: 개발팀 민준 [과장] 신입 — 로그인 API 구현')
    expect(reportText({ ...report, titleKey: 'director' }, 'ko')).toBe('📨 보고: 개발팀 민준 【부장】 5년차 — 로그인 API 구현')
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
    expect(lines[1]).toBe('📨 보고: QA팀 ★부사장★ 10년차 — 회귀 테스트 ✗ 실패')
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
  test('a prefix parses 1, 2 and 3+ levels, with position and intern markers', () => {
    expect(parseDepartment('[QA팀] 회귀', 'ko')).toEqual({ department: 'QA팀', division: 'QA팀', task: '회귀' })
    expect(parseDepartment('[개발본부/백엔드팀] API', 'ko')).toEqual({ department: '개발본부/백엔드팀', division: '개발본부', team: '백엔드팀', task: 'API' })
    expect(parseDepartment('[개발본부 / 플랫폼실 / 결제] 정산', 'ko')).toEqual({ department: '개발본부/플랫폼실/결제', division: '개발본부', office: '플랫폼실', team: '결제', task: '정산' })
    expect(parseDepartment('[Eng/Backend] (lead) API', 'en')).toMatchObject({ team: 'Backend', position: 'teamLead', task: 'API' })
    expect(parseDepartment('[개발본부] (부서장) 총괄', 'ko')).toMatchObject({ position: 'divisionHead', task: '총괄' })
    expect(parseDepartment('[개발본부] (head) 총괄', 'en')).toMatchObject({ position: 'divisionHead' })
    expect(parseDepartment('[QA팀] (알바) 로그 정리', 'ko')).toMatchObject({ intern: true, task: '로그 정리' })
    expect(parseDepartment('[QA팀] (알바) 로그 정리', 'ko').position).toBeUndefined()
    expect(parseDepartment('[개발본부/백엔드팀] (팀장) API', 'ja')).toMatchObject({ position: 'teamLead', task: 'API' })
    expect(parseDepartment('[開発本部] （本部長） 全体', 'ja')).toMatchObject({ position: 'divisionHead', task: '全体' })
    expect(parseDepartment('[研发中心] (总协调) 协调', 'zh-CN')).toMatchObject({ position: 'coordinator' })
    expect(parseDepartment('[Eng] (Group Coordinator) sync', 'en')).toMatchObject({ position: 'coordinator', task: 'sync' })
    const words: readonly [string, string][] = [
      ['대표', 'affiliateCeo'], ['President', 'affiliateCeo'], ['代表', 'affiliateCeo'], ['总经理', 'affiliateCeo'], ['president', 'affiliateCeo'],
      ['본부장', 'divisionHead'], ['Division Head', 'divisionHead'], ['本部长', 'divisionHead'], ['部門長', 'divisionHead'], ['部门负责人', 'divisionHead'],
      ['실장', 'officeHead'], ['Office Head', 'officeHead'], ['室長', 'officeHead'], ['室主任', 'officeHead'], ['office', 'officeHead'],
      ['팀장', 'teamLead'], ['Team Lead', 'teamLead'], ['リーダー', 'teamLead'], ['组长', 'teamLead'],
      ['총괄', 'coordinator'], ['統括', 'coordinator'], ['coordinator', 'coordinator'],
    ]
    for (const [word, position] of words) expect(positionOfWord(word)).toBe(position)
    expect(positionOfWord('부장')).toBeUndefined()
    expect(parseDepartment('[QA팀] (중요) 회귀', 'ko')).toEqual({ department: 'QA팀', division: 'QA팀', task: '(중요) 회귀' })
    expect(splitPath('a/b/c')).toEqual({ division: 'a', office: 'b', team: 'c' })
  })

  const DIVISIONS: ChairmanOffice = {
    isOn: true,
    staff: [
      { ...employee('1', '개발본부/백엔드팀', 'API', 'working'), division: '개발본부', team: '백엔드팀' },
      { ...employee('2', '개발본부/백엔드팀', 'DB', 'done', '과장', '3년차'), division: '개발본부', team: '백엔드팀' },
      { ...employee('3', '개발본부/프론트엔드팀', '화면', 'working', '전무', '10년차'), division: '개발본부', team: '프론트엔드팀' },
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
    expect(lines.some(line => /│ ├ 【부장】 5년차 · 팀장 ● API$/.test(line))).toBe(true)
    expect(lines.some(line => /  └ ☆전무☆ 10년차 · 본부장 ● 화면$/.test(line))).toBe(true)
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
    expect(lines.some(line => line.startsWith('│   │   ├─ 【부장】 5년차 · 팀장'))).toBe(true)
    expect(lines.some(line => line.startsWith('│   └─ 프론트엔드팀'))).toBe(true)
    expect(lines.some(line => line.startsWith('│       └─ ☆전무☆ 10년차 · 본부장'))).toBe(true)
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
    expect(topOf([opus('a', { effort: 'medium' }), opus('b', { effort: 'high' })], () => false)?.id).toBe('b')
    expect(topOf([opus('u', { model: undefined }), opus('h', { model: 'haiku' })], () => false)?.id).toBe('h')
    expect(leaderOf([opus('a'), opus('d', { model: 'haiku', position: 'teamLead' })], '개발본부/백엔드팀')?.id).toBe('d')
    expect(leaderOf(list, '개발본부/백엔드팀')?.id).toBe('b')
    expect(topOf([opus('i', { tier: 'intern', model: 'fable' }), opus('a')], () => false)?.id).toBe('a')
  })

  test('a head is drawn above leads, a single-level department gets one badge', () => {
    const office: ChairmanOffice = {
      isOn: true,
      staff: [
        opus('1'),
        opus('2', { model: 'sonnet', rank: '과장' }),
        { ...opus('3', { model: 'fable', rank: '전무' }), department: '개발본부/프론트엔드팀', team: '프론트엔드팀' },
        { ...opus('4', { model: 'sonnet', rank: '과장' }), department: '개발본부/프론트엔드팀', team: '프론트엔드팀' },
        employee('5', 'QA팀', 'x', 'working'),
        employee('6', 'QA팀', 'y', 'working', '과장', '3년차'),
      ],
      hired: {},
    }
    const rows = renderChartRows(office, 160, 'ko')
    const text = rows.map(row => row.text)
    expect(text.some(line => line.includes('☆전무☆ 5년차 · 본부장 ● 3'))).toBe(true)
    expect(text.some(line => line.includes('【부장】 5년차 · 팀장 ● 1'))).toBe(true)
    expect(text.some(line => line.includes('[과장] 5년차 · 팀장'))).toBe(false)
    expect(text.filter(line => line.includes('본부장')).length).toBe(1)
    expect(text.some(line => line.includes('【부장】 5년차 · 팀장 ● x'))).toBe(true)
    const head = rows.find(row => row.text.includes('본부장'))?.segments.find(one => one.text === '본부장')
    const lead = rows.find(row => row.text.includes('팀장 ● 1'))?.segments.find(one => one.text === '팀장')
    expect(head).toMatchObject({ color: 'permission', bold: true })
    expect(lead).toMatchObject({ color: 'claude', bold: true })
    for (const row of rows) expect(row.text.split(' · 본부장').length + row.text.split(' · 팀장').length).toBeLessThanOrEqual(3)
  })

  test('an explicit position beats the auto pick, one badge per person, and each threshold holds', () => {
    const sonnet = (id: string, team: string, extra: Partial<ChairmanEmployee> = {}): ChairmanEmployee => ({
      ...employee(id, `개발본부/${team}`, id, 'working', '과장'),
      division: '개발본부',
      team,
      ...extra,
    })
    const marked: ChairmanEmployee[] = [
      { ...opus('boss'), effort: 'high' },
      opus('b2'),
      sonnet('s1', '프론트엔드팀', { position: 'divisionHead' }),
      sonnet('s2', '프론트엔드팀'),
    ]
    const positions = positionsOf({ staff: marked, hired: {} })
    expect(positions.get('s1')).toBe('divisionHead')
    expect(positions.get('boss')).toBe('teamLead')
    expect(positions.get('s2')).toBeUndefined()
    expect([...positions.values()].filter(one => one === 'divisionHead').length).toBe(1)
    const text = renderChart({ isOn: true, staff: marked, hired: {} }, 200, 'ko')
    expect(text.some(line => line.includes('[과장] 5년차 · 본부장 ● s1'))).toBe(true)
    expect(text.some(line => line.includes('· 본부장') && line.includes('· 팀장'))).toBe(false)
    const auto = positionsOf({ staff: [opus('a'), { ...opus('top', { model: 'fable' }) }, sonnet('c', '프론트엔드팀')], hired: {} })
    expect(auto.get('top')).toBe('divisionHead')
    expect(auto.get('a')).toBeUndefined()
    expect(positionsOf({ staff: [opus('solo')], hired: {} }).size).toBe(0)
    expect(positionsOf({ staff: [opus('solo'), sonnet('f', '프론트엔드팀')], hired: {} }).get('solo')).toBe('divisionHead')
    const oneTeam = positionsOf({ staff: [opus('one'), opus('two', { model: 'sonnet' })], hired: {} })
    expect([...oneTeam.entries()]).toEqual([['one', 'teamLead']])
    expect(positionsOf({ staff: [opus('one'), opus('two', { model: 'sonnet' })], hired: { '개발본부/프론트엔드팀': 1 } }).get('one')).toBe('divisionHead')
    const single = positionsOf({ staff: [employee('q1', 'QA팀', 'x', 'working'), employee('q2', 'QA팀', 'y', 'working', '과장')], hired: {} })
    expect(single.get('q1')).toBe('teamLead')
    expect(positionsOf({ staff: [employee('q1', 'QA팀', 'x', 'working')], hired: {} }).size).toBe(0)
    const withIntern = positionsOf({ staff: [employee('q1', 'QA팀', 'x', 'working'), { ...employee('i1', 'QA팀', 'i', 'working', '사원'), tier: 'intern', parentId: 'q1' }], hired: {} })
    expect(withIntern.get('q1')).toBe('teamLead')
    const headInSingle = positionsOf({
      staff: [
        { ...employee('h1', 'QA팀', 'x', 'working', '사원'), position: 'divisionHead' },
        { ...employee('o1', 'QA팀', 'y', 'working'), effort: 'high' },
      ],
      hired: {},
    })
    expect([...headInSingle.entries()]).toEqual([['h1', 'divisionHead']])
    const rendered = renderChart({ isOn: true, staff: [{ ...employee('h1', 'QA팀', 'x', 'working', '사원'), position: 'divisionHead' }, employee('o1', 'QA팀', 'y', 'working')], hired: {} }, 120, 'ko')
    expect(rendered.filter(line => line.includes(' · 본부장') || line.includes(' · 팀장')).length).toBe(1)
    const legacy = positionsOf({ staff: [employee('h', 'QA팀', 'x', 'working', '사원'), { ...employee('l', 'QA팀', 'y', 'working'), isHead: true }], hired: {} })
    expect(legacy.get('l')).toBe('divisionHead')
    const last = positionsOf({ staff: [{ ...employee('c1', 'QA팀', 'x', 'working'), position: 'coordinator' }, { ...employee('c2', '개발팀', 'y', 'working', '사원'), position: 'coordinator' }], hired: {} })
    expect([...last.entries()]).toEqual([['c2', 'coordinator']])
    const unknown = positionsOf({ staff: [employee('u1', 'QA팀', 'x', 'working', '미정'), employee('u2', 'QA팀', 'y', 'working', '미정')], hired: {} })
    expect(unknown.size).toBe(0)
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

describe('titles', () => {
  test('each title has its own style and wrapper, and the upper sub-title adds weight', () => {
    const keys = Object.keys(TITLE_STYLES) as (keyof typeof TITLE_STYLES)[]
    expect(keys.length).toBe(9)
    expect(new Set(keys.map(key => JSON.stringify(TITLE_STYLES[key]))).size).toBe(keys.length)
    expect(rankBadge('사원', 'associate')).toBe('[사원]')
    expect(rankBadge('대리', 'senior-associate')).toBe('[대리]')
    expect(rankBadge('과장', 'manager')).toBe('[과장]')
    expect(rankBadge('차장', 'senior-manager')).toBe('[차장]')
    expect(rankBadge('미정', undefined)).toBe('[미정]')
    expect(rankBadge('부장', 'director')).toBe('【부장】')
    expect(rankBadge('상무', 'vp')).toBe('【상무】')
    expect(rankBadge('전무', 'svp')).toBe('☆전무☆')
    expect(rankBadge('부사장', 'evp')).toBe('★부사장★')
    expect(titleStyleOf('associate').rank.bold).toBeUndefined()
    expect(titleStyleOf('senior-associate').rank).toEqual({ bold: true })
    expect(titleStyleOf('manager')).toMatchObject({ name: { bold: true }, rank: { bold: true } })
    expect(titleStyleOf('senior-manager').rank).toEqual({ bold: true, color: 'suggestion' })
    expect(titleStyleOf('director')).toMatchObject({ name: { bold: true }, rank: { bold: true, color: 'claude' } })
    expect(titleStyleOf('vp').name).toEqual({ bold: true, color: 'claude' })
    expect(titleStyleOf('svp').rank).toEqual({ color: 'permission' })
    expect(titleStyleOf('evp').rank).toEqual({ bold: true, color: 'permission' })
    expect(titleStyleOf(undefined).rank).toEqual({ bold: true, color: 'suggestion' })
    expect(displayWidth('☆전무☆')).toBe(displayWidth('★전무★'))
  })

  test('every title row keeps its columns aligned', () => {
    const office: ChairmanOffice = {
      isOn: true,
      staff: TITLE_KEYS.map((titleKey, i) => ({ ...employee(String(i), '개발팀', `t${i}`, 'working'), titleKey, rank: STRINGS.ko.titles[titleKey], name: `n${i}` })),
      hired: {},
    }
    for (const width of [160, 40]) {
      for (const row of renderChartRows(office, width, 'ko')) {
        expect(row.segments.reduce((sum, one) => sum + displayWidth(one.text), 0)).toBe(displayWidth(row.text))
        expect(displayWidth(row.text)).toBeLessThanOrEqual(width)
      }
    }
    const rows = renderChart(office, 160, 'ko')
    for (const key of TITLE_KEYS) {
      const style = TITLE_STYLES[key]
      expect(rows.some(line => line.includes(`${style.open}${STRINGS.ko.titles[key]}${style.close} 5년차`))).toBe(true)
    }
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
    expect(fable?.segments.find(one => one.text === 'n3')).toMatchObject({ color: 'permission' })
    const max = renderChartRows({ ...office, staff: [{ ...employee('m', '개발팀', 'tm', 'working', '전무'), effort: 'max', name: 'nm' }] }, 120, 'ko')
    expect(max.find(row => row.text.includes('nm'))?.segments.find(one => one.text === 'nm')).toMatchObject({ bold: true, color: 'permission' })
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
  const PARTNERS3 = [
    { id: 'codex', displayName: 'Codex', vendor: 'OpenAI' },
    { id: 'agy', displayName: 'Antigravity', vendor: 'Google' },
    { id: 'gemini', displayName: 'Gemini CLI', vendor: 'Google' },
  ]

  test('it carries the ladder, positions, context rules and company naming, and leaves the lead paragraph to the office', () => {
    for (const locale of LOCALES) {
      const section = chairmanSection(locale)
      const s = STRINGS[locale]
      expect(section).not.toContain('### Intern hiring criteria')
      expect(section).not.toContain('Do NOT hire an intern for')
      expect(section).not.toContain('### Standard paragraph')
      expect(section).not.toContain(s.leadParagraph('<team>', '.chairman/<team>.md', 'teamLead').split('\n')[0] ?? '')
      expect(section).toContain('The office appends the standard lead paragraph')
      expect(section).toContain(`| ${s.positions.teamLead} | (${s.positions.teamLead}) or (lead) |`)
      expect(section).toContain(`| ${s.positions.officeHead} | (${s.positions.officeHead}) or (office) |`)
      expect(section).toContain(`| ${s.positions.affiliateCeo} | (${s.positions.affiliateCeo}) or (president) |`)
      expect(section).toContain(`\`[${s.divisionExample.division}/${s.divisionExample.office}/${s.divisionExample.teams[0]}]\``)
      expect(section).toContain('`[@payments-api/')
      for (const name of Object.values(s.staffNames)) expect(section).toContain(name)
      expect(section).toContain(`\`[${s.staffNames.audit}] #p<seq> …\``)
      expect(section).not.toContain('At most two levels')
      expect(section).toContain('## Context distribution')
      expect(section).toContain('1. Report format.')
      expect(section).toContain("The office appends this to every employee's prompt")
      expect(section).toContain('2. Handoff files.')
      expect(section).toContain("add a `.chairman/` line to that project's root .gitignore")
      expect(section).toContain('3. Keep specialists.')
      expect(section).toContain('SendMessage')
      expect(section).toContain('## Company names')
      expect(section).toContain('mcp__chairman__Company')
      expect(section).toContain('## Safeguards')
      expect(section).toContain('At most 5 consecutive follow-up rounds')
      expect(chairmanSection(locale, true, [], 8)).toContain('At most 8 consecutive follow-up rounds')
      expect(section).toContain('Chairman mode, which the user turned on, asks you to set effort on every Agent call')
      expect(section).not.toContain("user's explicit instruction to set effort")
    }
  })

  test('the section stays within its size budget in every locale, auto on and off', () => {
    for (const locale of LOCALES) {
      for (const auto of [true, false]) expect(chairmanSection(locale, auto, PARTNERS3, 5).length).toBeLessThanOrEqual(12000)
      expect(chairmanSection(locale, true, PARTNERS3, 5).length).toBeLessThanOrEqual(10500)
    }
  })

  test('the lead brief carries the paragraph, the intern criteria and the report format', () => {
    for (const locale of LOCALES) {
      const s = STRINGS[locale]
      for (const position of ['teamLead', 'divisionHead'] as const) {
        const paragraph = s.leadParagraph('개발본부/백엔드팀', '.chairman/개발본부/백엔드팀.md', position)
        expect(paragraph).toContain('.chairman/개발본부/백엔드팀.md')
        expect(paragraph).toContain('.gitignore')
        expect(paragraph.split('\n').length).toBe(3)
        expect(paragraph).toContain('Intern hiring criteria')
        expect(paragraph).toContain(s.positions[position])
        expect(paragraph).not.toContain('TaskStop')
      }
      const brief = leadBrief(locale, '개발본부/백엔드팀', 'teamLead')
      expect(brief).toContain('Hire an intern only when ALL of these hold')
      expect(brief).toContain('Do NOT hire an intern for')
      expect(brief).toContain('at most 3 interns at work')
      expect(brief).toContain('keep 3–5 direct reports')
      expect(brief).toContain(`${s.titles.associate} (haiku) or ${s.titles.manager} (sonnet)`)
      const solo = spawnAddendum(locale, { unit: 'QA', solo: true })
      expect(solo).toBe(`${s.soloNote('QA')}\n\n${REPORT_FORMAT}`)
      expect(s.soloNote('QA').split('\n').length).toBe(2)
      expect(s.soloNote('QA')).toContain('[QA]')
      expect(s.soloNote('QA')).not.toContain('Intern hiring criteria')
      const full = spawnAddendum(locale, { unit: '개발본부', position: 'divisionHead' })
      expect(full).toContain('.chairman/개발본부.md')
      expect(full.endsWith(REPORT_FORMAT)).toBe(true)
      expect(spawnAddendum(locale)).toBe(REPORT_FORMAT)
    }
    expect(leadBrief('ko', '개발본부/백엔드팀', 'teamLead')).toContain('당신은 개발본부/백엔드팀의 팀장입니다')
    expect(leadBrief('ko', '개발본부', 'divisionHead')).toContain('당신은 개발본부의 본부장입니다')
    expect(leadBrief('en', 'Eng', 'coordinator')).toContain('You are the Group Coordinator of Eng')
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

describe('affiliates, offices and staff functions', () => {
  test('prefix golden tests: 1, 2 and 3 levels, affiliates, folding and full-width brackets', () => {
    expect(parseDepartment('[a] t', 'ko')).toEqual({ department: 'a', division: 'a', task: 't' })
    expect(parseDepartment('[a/b] t', 'ko')).toEqual({ department: 'a/b', division: 'a', team: 'b', task: 't' })
    expect(parseDepartment('[a/b/c] t', 'ko')).toEqual({ department: 'a/b/c', division: 'a', office: 'b', team: 'c', task: 't' })
    expect(parseDepartment('[@x/a/b] t', 'ko')).toEqual({ department: '@x/a/b', affiliate: 'x', division: 'a', team: 'b', task: 't' })
    expect(parseDepartment('[계열사:x/a/b/c/d] t', 'ko')).toEqual({ department: '@x/a/b/c/d', affiliate: 'x', division: 'a', office: 'b', team: 'c/d', task: 't' })
    expect(parseDepartment('［@x / a / b］ t', 'ko')).toEqual({ department: '@x/a/b', affiliate: 'x', division: 'a', team: 'b', task: 't' })
    expect(parseDepartment('【affiliate: pay/Eng】 (lead) t', 'en')).toMatchObject({ department: '@pay/Eng', affiliate: 'pay', division: 'Eng', position: 'teamLead', task: 't' })
    expect(parseDepartment('[系列会社：pay/開発本部/QA] t', 'ja')).toMatchObject({ affiliate: 'pay', division: '開発本部', team: 'QA' })
    expect(parseDepartment('[子公司:pay/研发本部] t', 'zh-CN')).toMatchObject({ affiliate: 'pay', division: '研发本部' })
    expect(parseDepartment('[@pay] t', 'ko')).toEqual({ department: '@pay/총무팀', affiliate: 'pay', division: '총무팀', task: 't' })
    const long = `[${'가'.repeat(30)}/${'나'.repeat(33)}] t`
    expect(parseDepartment(long, 'ko').team).toBe('나'.repeat(33))
    expect(parseDepartment(`[${'가'.repeat(65)}] t`, 'ko').department).toBe('총무팀')
    expect(splitPath('@pay/개발본부/플랫폼실/백엔드팀')).toEqual({ affiliate: 'pay', division: '개발본부', office: '플랫폼실', team: '백엔드팀' })
    for (const key of ['QA팀', '개발본부/백엔드팀', '@pay/개발본부', '@pay/개발본부/플랫폼실/백엔드팀', 'a/b/c/d']) expect(joinPath(splitPath(key))).toBe(key)
    expect(scopesOf(splitPath('@pay/개발본부/플랫폼실/백엔드팀'))).toEqual(['@pay/개발본부/플랫폼실/백엔드팀', '@pay/개발본부/플랫폼실/*', '@pay/개발본부', '@pay'])
    expect(scopesOf(splitPath('QA팀'))).toEqual(['QA팀'])
  })

  test('staff functions match only as a single top-level segment and take the locale name', () => {
    expect(parseDepartment('[HR] 채용 검토', 'ko')).toEqual({ department: '인사팀', division: '인사팀', task: '채용 검토' })
    expect(parseDepartment('[audit] check', 'en').department).toBe('Audit')
    expect(parseDepartment('[구매팀] 발주', 'ja').department).toBe('購買部')
    expect(parseDepartment('[r&d] look', 'zh-CN').department).toBe('研发中心')
    expect(parseDepartment('[@pay/감사실] x', 'ko')).toMatchObject({ affiliate: 'pay', division: '감사실' })
    expect(parseDepartment('[감사실/보안팀] x', 'ko')).toMatchObject({ division: '감사실', team: '보안팀' })
    for (const locale of LOCALES) {
      const names = STRINGS[locale].staffNames
      expect(Object.keys(names).map(key => staffKeyOf(names[key as keyof typeof names]))).toEqual(['planning', 'hr', 'audit', 'shared', 'rnd', 'procurement'])
      expect(new Set(Object.values(STRINGS[locale].staffShort)).size).toBe(6)
    }
    expect(staffKeyOf('QA팀')).toBeUndefined()
    expect(staffKeyOf('개발본부')).toBeUndefined()
    for (const icon of ['📐', '🧾', '🛂', '🧰', '🔬', '🛒']) {
      expect(displayWidth(icon)).toBe(2)
      expect([...icon].length).toBe(1)
    }
  })

  const at = (id: string, department: string, model: string, status: ChairmanEmployee['status'] = 'working', extra: Partial<ChairmanEmployee> = {}): ChairmanEmployee => {
    const place = splitPath(department)
    return { id, name: id, department, ...place, task: `t${id}`, rank: rankOf(model, 'high', 'ko'), years: '5년차', model, effort: 'high', status, ...extra }
  }

  const GROUP: ChairmanOffice = {
    isOn: true,
    staff: [
      at('민준', '@pay/개발본부/백엔드팀', 'opus'),
      at('서연', '@pay/개발본부/백엔드팀', 'sonnet', 'done'),
      at('하준', '@pay/개발본부/플랫폼실/인프라팀', 'sonnet'),
      at('지우', '@pay/개발본부/플랫폼실/도구팀', 'haiku'),
      at('도윤', '@pay/QA팀', 'sonnet', 'done'),
      at('서윤', '@shop/개발본부/프론트팀', 'opus'),
      at('지호', '@shop/디자인팀', 'sonnet'),
      at('하윤', '기획팀', 'fable', 'working', { position: 'coordinator' }),
      at('예준', '감사실', 'opus'),
      at('지민', '구매팀', 'sonnet', 'done'),
      at('수아', '리서치팀', 'haiku'),
    ],
    hired: {},
  }

  test('wide charts draw affiliate bands side by side with office labels, the coordinator row and staff chips', () => {
    const rows = renderChartRows(GROUP, 220, 'ko')
    const text = rows.map(row => row.text)
    const bands = text.find(line => line.includes('╞═ 🏢 pay')) ?? ''
    expect(bands).toContain('╞═ 🏢 pay · 대표 민준 ═╡')
    expect(bands).toContain('╞═ 🏢 shop · 대표 서윤 ═╡')
    expect(bands.trimStart().startsWith('│')).toBe(true)
    const coordinator = text.findIndex(line => line.includes('┃ 총괄 하윤 ★부사장★ ┃'))
    const box = text.findIndex(line => line.includes('👔 사장 (나)'))
    const chips = text.findIndex(line => line.includes('📐기획 ●1 ┄┄┄┼┄┄┄ 🛂감사 ●1  🛒구매 ✓1'))
    expect(coordinator).toBe(box + 2)
    expect(chips).toBe(coordinator + 1)
    const trunk = displayWidth((text[chips] ?? '').split('┼')[0] ?? '')
    expect(displayWidth((text[box + 1] ?? '').split('┬')[0] ?? '')).toBe(trunk)
    expect(displayWidth((text[chips + 1] ?? '').split('┴')[0] ?? '')).toBe(trunk)
    expect(text.some(line => /└ ▸ 플랫폼실 · 실장 하준$/.test(line))).toBe(true)
    expect(text.some(line => /  ├ 🔧 인프라팀 \(근무중 1 · 완료 0 · 누적 1명\)$/.test(line))).toBe(true)
    expect(text.some(line => line.includes('하준 [차장] 5년차 · 실장 ● t하준'))).toBe(true)
    expect(text.filter(line => line.includes('· 대표 ')).length).toBe(3)
    expect(text[0]).toContain('부서 8')
    for (const row of rows) {
      expect(displayWidth(row.text)).toBeLessThanOrEqual(220)
      expect(row.segments.reduce((sum, one) => sum + displayWidth(one.text), 0)).toBe(displayWidth(row.text))
    }
    const lines = renderChart({ isOn: true, staff: GROUP.staff.filter(one => one.department.startsWith('@')), hired: {} }, 220, 'ko')
    const label = lines.findIndex(line => line.includes('│ 💻 개발본부 │'))
    expect(new Set([lines[label - 1], lines[label], lines[label + 1]].map(line => displayWidth(line ?? ''))).size).toBe(1)
    expect(displayWidth((lines[label - 3] ?? '').split('╞')[0] ?? '')).toBe(displayWidth((lines[label - 2] ?? '').split('├')[0] ?? ''))
  })

  test('narrow charts stack affiliates on the trunk and drop the staff and partner columns below, in that order', () => {
    const office: ChairmanOffice = {
      ...GROUP,
      engagements: [{ id: 'p1', partner: 'codex', department: '구매팀', contact: '지민', task: '리뷰', status: 'delivered', review: 'pending', seq: 1 }],
    }
    const text = renderChart(office, 60, 'ko')
    const ceo = text.indexOf('👔 사장 (나)')
    expect(text[ceo + 1]).toBe('┃ 총괄 하윤 ★부사장★ ┃')
    expect(text[ceo + 2]).toBe('├┄ 📐기획 ●1  🛂감사 ●1  🛒구매 ✓1')
    expect(text).toContain('╞═ 🏢 pay · 대표 민준 ═╡')
    expect(text).toContain('╘═ 🏢 shop · 대표 서윤 ═╛')
    expect(text).toContain('│   │   └─ ▸ 플랫폼실 · 실장 하준')
    expect(text.some(line => line.startsWith('│   │       ├─ 🔧 인프라팀'))).toBe(true)
    expect(text.some(line => line.startsWith('    └─ 🎨 디자인팀'))).toBe(true)
    const staffAt = text.indexOf('스태프')
    const partnersAt = text.indexOf('🤝 협력사 · 담당 지민')
    expect(staffAt).toBeGreaterThan(text.findIndex(line => line.includes('t지호')))
    expect(partnersAt).toBeGreaterThan(staffAt)
    expect(text.some(line => line.includes('│ 🛂 감사실 │'))).toBe(true)
    expect(text.some(line => line.includes('✓ 리뷰 (구매팀 발주) 🛂 검수 대기'))).toBe(true)
    for (const line of text) expect(displayWidth(line)).toBeLessThanOrEqual(60)
    const wide = renderChart(office, 260, 'ko')
    const heading = wide.find(line => line.includes('스태프')) ?? ''
    expect(heading).toContain('🤝 협력사 · 담당 지민')
    expect(heading.indexOf('스태프')).toBeLessThan(heading.indexOf('🤝 협력사'))
  })

  test('the rows budget still picks the roomy or the compact layout with affiliates', () => {
    const compact = renderChartRows(GROUP, 220, 'ko').map(row => row.text)
    const roomy = renderChartRows(GROUP, 220, 'ko', { rows: 200 }).map(row => row.text)
    expect(roomy.length).toBeGreaterThan(compact.length)
    expect(renderChartRows(GROUP, 220, 'ko', { rows: compact.length }).map(row => row.text)).toEqual(compact)
  })

  test('the 총괄 row needs two affiliates, the office head two teams, the president two divisions', () => {
    const one: ChairmanOffice = { isOn: true, staff: GROUP.staff.filter(e => !e.department.startsWith('@shop')), hired: {} }
    const text = renderChart(one, 220, 'ko')
    expect(text.some(line => line.includes('┃ 총괄'))).toBe(false)
    expect(text.some(line => line.includes('★부사장★ 5년차 · 총괄 ● t하윤'))).toBe(true)
    const positions = positionsOf(GROUP)
    expect(positions.get('민준')).toBe('affiliateCeo')
    expect(positions.get('하준')).toBe('officeHead')
    expect(positions.get('서윤')).toBe('affiliateCeo')
    expect(positions.get('하윤')).toBe('coordinator')
    const oneTeam = positionsOf({ staff: [at('a', 'x/y/z', 'opus'), at('b', 'x/y/z', 'sonnet'), at('c', 'x/w', 'opus')], hired: {} })
    expect([...oneTeam.values()]).not.toContain('officeHead')
    expect(oneTeam.get('a')).toBe('divisionHead')
    const oneDivision = positionsOf({ staff: [at('a', '@p/x/y', 'opus'), at('b', '@p/x/z', 'sonnet')], hired: {} })
    expect([...oneDivision.values()]).not.toContain('affiliateCeo')
    expect(oneDivision.get('a')).toBe('divisionHead')
    const marked = positionsOf({ staff: [at('a', '@p/x/y', 'opus'), at('b', '@p/x/y', 'haiku', 'working', { position: 'affiliateCeo' })], hired: {} })
    expect(marked.get('b')).toBe('affiliateCeo')
    expect(positionUnit('teamLead', at('a', '@p/x/o/t', 'opus'))).toBe('@p/x/o/t')
    expect(positionUnit('officeHead', at('a', '@p/x/o/t', 'opus'))).toBe('@p/x/o')
    expect(positionUnit('divisionHead', at('a', '@p/x/o/t', 'opus'))).toBe('@p/x')
    expect(positionUnit('affiliateCeo', at('a', '@p/x/o/t', 'opus'))).toBe('@p')
    expect(positionUnit('coordinator', at('a', '기획팀', 'opus'))).toBe('기획팀')
    expect(coordinatedOf('페이플로우', ['@pay', '@shop'])).toBe('페이플로우 (@pay, @shop)')
    expect(coordinatedOf(undefined, ['@pay', '@shop'])).toBe('@pay, @shop')
    expect(coordinatedOf('페이플로우', [])).toBe('페이플로우')
    expect(coordinatedOf(undefined, [])).toBeUndefined()
    expect(leadBrief('ko', '기획팀', 'coordinator', '페이플로우 (@pay, @shop)')).toContain('당신은 페이플로우 (@pay, @shop)의 총괄입니다')
    expect(leadBrief('ko', '기획팀', 'coordinator', '페이플로우')).toContain('"[기획팀] (인턴) 할 일"')
    expect(leadBrief('en', 'Planning', 'coordinator', 'Payflow')).toContain('You are the Group Coordinator of Payflow.')
  })

  test('a staff-only office draws chips under the CEO box and a staff column', () => {
    const office: ChairmanOffice = { isOn: true, staff: [at('a', '인사팀', 'sonnet'), at('b', 'R&D센터', 'opus', 'done')], hired: { 기획팀: 1 } }
    const text = renderChart(office, 100, 'ko')
    expect(text.some(line => line.includes('📐기획 ┄┄┄┴┄┄┄ 🧾인사 ●1  🔬R&D ✓1'))).toBe(true)
    expect(text.some(line => line.includes('│ 🔬 R&D센터 │'))).toBe(true)
    expect(text.some(line => line.includes('아직 직원이 없습니다'))).toBe(false)
    const narrow = renderChart(office, 30, 'ko')
    expect(narrow[2]?.startsWith('└┄ 📐기획')).toBe(true)
    for (const line of narrow) expect(displayWidth(line)).toBeLessThanOrEqual(30)
  })

  test('fire and disband reach an affiliate, an office or a staff unit by any path prefix', () => {
    const staff = GROUP.staff
    expect(matchFire(staff, '@pay')).toMatchObject({ kind: 'members', isGroup: true })
    expect((matchFire(staff, '@pay') as { members: ChairmanEmployee[] }).members.map(one => one.id)).toEqual(['민준', '서연', '하준', '지우', '도윤'])
    expect((matchFire(staff, '@pay/개발본부/플랫폼실') as { members: ChairmanEmployee[] }).members.map(one => one.id)).toEqual(['하준', '지우'])
    expect((matchFire(staff, '계열사: shop') as { members: ChairmanEmployee[] }).members.map(one => one.id)).toEqual(['서윤', '지호'])
    expect(matchFire(staff, '개발본부').kind).toBe('none')
    expect(matchUnit(staff, [], '@pay')).toMatchObject({ kind: 'unit', path: '@pay', isDivision: true })
    expect(matchUnit(staff, [], '@pay/개발본부/플랫폼실')).toMatchObject({ kind: 'unit', isDivision: true })
    expect(matchUnit(staff, [], '@pay/QA팀')).toMatchObject({ kind: 'unit', isDivision: false })
    expect(matchUnit(staff, [], '감사실')).toMatchObject({ kind: 'unit', path: '감사실', isDivision: false, members: [{ id: '예준' }] })
    expect(matchUnit([], [{ '@solo/x': 1 }], '@solo')).toMatchObject({ kind: 'unit', isDivision: true, members: [] })
    const counts = { '@pay/개발본부/백엔드팀': 2, '@pay/QA팀': 1, '@shop/디자인팀': 1, 감사실: 1 }
    expect(withoutUnit(counts, '@pay')).toEqual({ '@shop/디자인팀': 1, 감사실: 1 })
    expect(withoutUnit({ 'a/b/c': 1, 'a/b/d': 1, 'a/e': 1 }, 'a/b/*')).toEqual({ 'a/e': 1 })
    expect(withoutUnit({ 'a/b': 1, 'a/b/c': 1 }, 'a/b')).toEqual({ 'a/b/c': 1 })
  })

  test('the partner review note names the audit unit and a hire mentioning #p<seq> or the partner clears it', () => {
    expect(reviewNote('감사실', 3)).toBe('Have 감사실 review this before use: `[감사실] #p3 …`')
    expect(mentionsEngagement('[감사실] #p3 검수', 3, 'codex')).toBe(true)
    expect(mentionsEngagement('[감사실] #p30 검수', 3, 'agy')).toBe(false)
    expect(mentionsEngagement('[감사실] codex 납품 검수', 7, 'codex')).toBe(true)
    expect(mentionsEngagement('[감사실] codexify', 7, 'codex')).toBe(false)
  })
})

describe('QA fixes for WP2 paths', () => {
  const one = (id: string, department: string, extra: Partial<ChairmanEmployee> = {}): ChairmanEmployee => ({
    id, name: id, department, ...splitPath(department), task: id, rank: '부장', years: '5년차', model: 'opus', status: 'done', ...extra,
  })

  test('a team and an office with the same name stay apart: the plain path is the team, path/* the office', () => {
    const staff = [one('t', '개발본부/플랫폼'), one('o1', '개발본부/플랫폼/백엔드팀'), one('o2', '개발본부/플랫폼/프론트팀')]
    const counts = [{ '개발본부/플랫폼': 1, '개발본부/플랫폼/백엔드팀': 1, '개발본부/플랫폼/프론트팀': 1 }]
    expect((matchFire(staff, '개발본부/플랫폼') as { members: ChairmanEmployee[] }).members.map(m => m.id)).toEqual(['t'])
    expect((matchFire(staff, '개발본부/플랫폼/*') as { members: ChairmanEmployee[] }).members.map(m => m.id)).toEqual(['o1', 'o2'])
    expect(matchUnit(staff, counts, '개발본부/플랫폼')).toMatchObject({ kind: 'unit', path: '개발본부/플랫폼', isDivision: false, members: [{ id: 't' }] })
    expect(matchUnit(staff, counts, '개발본부/플랫폼/*')).toMatchObject({ kind: 'unit', path: '개발본부/플랫폼/*', isDivision: true })
    expect(withoutUnit(counts[0] ?? {}, '개발본부/플랫폼')).toEqual({ '개발본부/플랫폼/백엔드팀': 1, '개발본부/플랫폼/프론트팀': 1 })
    expect(withoutUnit(counts[0] ?? {}, '개발본부/플랫폼/*')).toEqual({ '개발본부/플랫폼': 1 })
    const officeOnly = staff.slice(1)
    expect(matchUnit(officeOnly, [], '개발본부/플랫폼')).toMatchObject({ path: '개발본부/플랫폼/*', isDivision: true })
    expect((matchFire(officeOnly, '개발본부/플랫폼') as { members: ChairmanEmployee[] }).members.length).toBe(2)
    expect(joinPath(splitPath('개발본부/플랫폼/*'))).toBe('개발본부/플랫폼/*')
    const text = renderChart({ isOn: true, staff, hired: {} }, 160, 'ko')
    expect(text.filter(line => line.includes('▸ 플랫폼')).length).toBe(1)
    expect(text.some(line => line.includes('├ 플랫폼 (근무중 0 · 완료 1 · 누적 1명)'))).toBe(true)
  })

  test('a two-segment path names an existing office unless a team of that name has members; * never makes a team', () => {
    const office = [{ division: '개발본부', office: '플랫폼실', team: '도구팀' }]
    const resolved = resolveOffice(splitPath('개발본부/플랫폼실'), office, office)
    expect(resolved).toEqual({ division: '개발본부', office: '플랫폼실' })
    expect(joinPath(resolved)).toBe('개발본부/플랫폼실/*')
    expect(splitPath(joinPath(resolved))).toEqual(resolved)
    expect(shownPath(joinPath(resolved))).toBe('개발본부/플랫폼실')
    expect(resolveOffice(splitPath('개발본부/플랫폼실'), office, [...office, { division: '개발본부', team: '플랫폼실' }])).toEqual({ division: '개발본부', team: '플랫폼실' })
    expect(resolveOffice(splitPath('개발본부/도구팀'), office, office)).toEqual({ division: '개발본부', team: '도구팀' })
    expect(resolveOffice(splitPath('@pay/개발본부/플랫폼실'), office, office)).toEqual({ affiliate: 'pay', division: '개발본부', team: '플랫폼실' })
    expect(parseDepartment('[개발본부/플랫폼실/*] x', 'ko')).toMatchObject({ department: '개발본부/플랫폼실/*', office: '플랫폼실' })
    expect(parseDepartment('[개발본부/플랫폼실/*] x', 'ko').team).toBeUndefined()
    expect(parseDepartment('[개발본부/*/플랫폼실] x', 'ko')).toMatchObject({ department: '개발본부/플랫폼실', team: '플랫폼실' })
    expect(parseDepartment('[개발본부/*] x', 'ko')).toMatchObject({ department: '개발본부', division: '개발본부' })
    expect(parseDepartment('[인사팀/채용/*] x', 'ko')).toMatchObject({ department: '인사팀/채용', team: '채용' })
    expect(parseDepartment('[*] x', 'ko')).toMatchObject({ department: '총무팀', division: '총무팀' })
    const direct = one('d', '개발본부/플랫폼실/*')
    const staff = [direct, one('t', '개발본부/플랫폼실/도구팀'), one('i', '개발본부/플랫폼실/인프라팀')]
    expect(positionUnit('officeHead', staff[1] ?? direct)).toBe('개발본부/플랫폼실')
    expect(positionUnit('teamLead', direct)).toBe('개발본부/플랫폼실')
    expect((matchFire(staff, '개발본부/플랫폼실') as { members: ChairmanEmployee[] }).members.map(m => m.id)).toEqual(['d', 't', 'i'])
    const counts = [{ '개발본부/플랫폼실': 1, '개발본부/플랫폼실/*': 1, '개발본부/플랫폼실/도구팀': 1 }]
    expect(matchUnit(staff, counts, '개발본부/플랫폼실')).toMatchObject({ path: '개발본부/플랫폼실/*', isDivision: true, members: [{ id: 'd' }, { id: 't' }, { id: 'i' }] })
    const text = renderChart({ isOn: true, staff, hired: {} }, 160, 'ko')
    expect(text.some(line => line.includes('*'))).toBe(false)
    expect(text.some(line => /▸ 플랫폼실/.test(line))).toBe(true)
    expect(text.some(line => line.includes('플랫폼실 (근무중'))).toBe(false)
  })

  test('a bare staff name covers its teams, staff/team is one team, and an affiliate division of that name stays apart', () => {
    const staff = [one('s', '감사실'), one('l', '감사실/보안팀'), one('p', '@pay/감사실/보안팀')]
    expect((matchFire(staff, '감사실') as { members: ChairmanEmployee[] }).members.map(m => m.id)).toEqual(['s', 'l'])
    expect(matchUnit(staff, [], 'Audit')).toMatchObject({ path: '감사실', isDivision: true, members: [{ id: 's' }, { id: 'l' }] })
    expect(withoutUnit({ 감사실: 1, '감사실/보안팀': 1, Audit: 2, 'Audit/x': 1, '@pay/감사실/보안팀': 1 }, '감사실')).toEqual({ '@pay/감사실/보안팀': 1 })
    expect(matchUnit(staff, [], 'Audit/보안팀')).toMatchObject({ path: '감사실/보안팀', isDivision: false, members: [{ id: 'l' }] })
    expect(withoutUnit({ 감사실: 1, '감사실/보안팀': 1, 'Audit/보안팀': 1 }, '감사실/보안팀')).toEqual({ 감사실: 1 })
    expect(parseDepartment('[HR/채용팀/면접] x', 'ko')).toMatchObject({ department: '인사팀/채용팀/면접', division: '인사팀', team: '채용팀/면접' })
    expect(parseDepartment('[HR/채용팀/면접] x', 'ko').office).toBeUndefined()
  })

  test('fire and disband resolve staff names from every locale and alias', () => {
    const staff = [one('a', '감사실'), one('h', '인사팀')]
    for (const target of ['Audit', 'audit', '監査室', '审计室']) {
      expect(matchUnit(staff, [], target)).toMatchObject({ kind: 'unit', path: '감사실', members: [{ id: 'a' }] })
      expect((matchFire(staff, target) as { members: ChairmanEmployee[] }).members.map(m => m.id)).toEqual(['a'])
    }
    expect(matchUnit(staff, [], 'HR')).toMatchObject({ path: '인사팀', members: [{ id: 'h' }] })
    expect(matchUnit([], [{ HR: 1 }], '인사팀')).toMatchObject({ kind: 'unit', path: 'HR' })
  })

  test('staff units with names from several locales draw one chip and one box', () => {
    const office: ChairmanOffice = { isOn: true, staff: [one('a', '인사팀', { status: 'working' }), one('b', 'HR', { status: 'working' })], hired: { HR: 1, 인사팀: 1 } }
    const text = renderChart(office, 160, 'ko')
    expect(text.filter(line => line.includes('🧾인사')).length).toBe(1)
    expect(text.some(line => line.includes('🧾인사 ●2'))).toBe(true)
    expect(text.filter(line => line.includes('│ 🧾 인사팀 │')).length).toBe(1)
    expect(positionsOf(office).get('a')).toBe('teamLead')
    const marked = positionsOf({ staff: [one('a', 'HR'), one('b', '인사팀', { position: 'teamLead', model: 'haiku' })], hired: {} })
    expect([...marked.entries()]).toEqual([['b', 'teamLead']])
  })

  test('an empty affiliate is no affiliate', () => {
    expect(splitPath('@/a/b')).toEqual({ division: 'a', team: 'b' })
    expect(splitPath('계열사:/a')).toEqual({ division: 'a' })
    expect(splitPath('@')).toEqual({ division: '' })
    expect(parseDepartment('[@/a/b] t', 'ko')).toEqual({ department: 'a/b', division: 'a', team: 'b', task: 't' })
    expect(parseDepartment('[@] t', 'ko')).toMatchObject({ department: '총무팀', division: '총무팀' })
    expect(matchUnit([one('x', '@')], [], '@').kind).toBe('none')
  })
})

describe('governance predicates', () => {
  const one = (id: string, department: string, extra: Partial<ChairmanEmployee> = {}): ChairmanEmployee => ({
    id, name: id, department, ...splitPath(department), task: id, rank: '상무', years: '5년차', model: 'opus', effort: 'high', status: 'working', ...extra,
  })

  test('each risky pattern maps to its category; ordinary commands pass', () => {
    const cwd = '/work/app'
    const risky: [string, string][] = [
      ['git push --force origin main', 'force'],
      ['git push -f', 'force'],
      ['git push -uf origin x', 'force'],
      ['cd x && git push --force-with-lease', 'force'],
      ['git reset --hard origin/main', 'force'],
      ['git reset --hard origin', 'force'],
      ['npm publish', 'publish'],
      ['pnpm publish --access public', 'publish'],
      ['yarn npm publish', 'publish'],
      ['yarn publish', 'publish'],
      ['bun publish', 'publish'],
      ['gh release create v1.0.0', 'publish'],
      ['rm -rf /', 'delete'],
      ['rm -rf /*', 'delete'],
      ['rm -rf ~', 'delete'],
      ['rm -rf $HOME/', 'delete'],
      ['rm -fr /etc/x', 'delete'],
      ['sudo rm -r -f /usr/local', 'delete'],
      ['rm --recursive --force /work/other', 'delete'],
      ['rm -rf /work/app/../other', 'delete'],
      ['rm -rf /work/app', 'delete'],
      ['ls; rm -Rf "/var/lib/x"', 'delete'],
    ]
    for (const [command, category] of risky) expect([command, riskyCategory(command, cwd)]).toEqual([command, category])
    const safe = [
      'git push origin main',
      'git push -u origin feature',
      'git reset --hard HEAD~1',
      'npm publish --dry-run',
      'npm run build',
      'rm -rf node_modules',
      'rm -rf /work/app/dist',
      'rm -rf ./build ../app/tmp',
      'rm /tmp/x',
      'rm -r /tmp/x',
      'gh release view v1',
      'echo "git push --force"',
    ]
    for (const command of safe) expect([command, riskyCategory(command, cwd)]).toEqual([command, undefined])
    expect(riskyCategory('rm -rf ~/scratch', cwd, '/home/me')).toBe('delete')
    expect(riskyCategory('rm -rf ~/scratch', '/home/me', '/home/me')).toBeUndefined()
    expect(riskyCategory('rm -rf ~/proj/tmp', '/home/me/proj', '/home/me')).toBeUndefined()
  })

  test('QA probes: quoting, wrappers, nesting, refspecs, runners and paths are normalised before matching', () => {
    const cwd = '/Users/x/proj'
    const home = '/Users/x'
    const cases: [string, string | undefined][] = [
      ["git push -f", 'force'],
      ["git push --force-with-lease", 'force'],
      ["git push origin +main", 'force'],
      ["git push origin +HEAD:main", 'force'],
      ["git -C dir push -f", 'force'],
      ["git -C /x push --force", 'force'],
      ["\"git\" push -f", 'force'],
      ["'git' 'push' '-f'", 'force'],
      ["g\\it push -f", 'force'],
      ["bash -c \"git push -f\"", 'force'],
      ["sh -c 'git push --force'", 'force'],
      ["eval \"git push -f\"", 'force'],
      ["FOO=1 git push -f", 'force'],
      ["env FOO=1 git push -f", 'force'],
      ["env -i git push -f", 'force'],
      ["sudo -u x git push -f", 'force'],
      ["true && git push -f", 'force'],
      ["true; git push -f", 'force'],
      ["echo | git push -f", 'force'],
      ["(git push -f)", 'force'],
      ["{ git push -f; }", 'force'],
      ["$(git push -f)", 'force'],
      ["`git push -f`", 'force'],
      ["git push -uf origin main", 'force'],
      ["git push --mirror", 'force'],
      ["git push --delete origin main", 'force'],
      ["git push origin :main", 'force'],
      ["git -c x=y push -f", 'force'],
      ["/usr/bin/git push -f", 'force'],
      ["command git push -f", 'force'],
      ["nice git push -f", 'force'],
      ["timeout 10 git push -f", 'force'],
      ["git reset --hard origin/main", 'force'],
      ["git reset --hard @{u}", 'force'],
      ["git reset --hard upstream/main", 'force'],
      ["git reset --hard FETCH_HEAD", 'force'],
      ["npm publish", 'publish'],
      ["npx npm publish", 'publish'],
      ["npx -y npm publish", 'publish'],
      ["pnpm dlx npm publish", 'publish'],
      ["npm --prefix x publish", 'publish'],
      ["npm run publish", undefined],
      ["npm publish --dry-run", undefined],
      ["yarn npm publish", 'publish'],
      ["bunx npm publish", 'publish'],
      ["pnpm -r publish", 'publish'],
      ["npm pub", 'publish'],
      ["npm --registry x publish", 'publish'],
      ["gh release create v1", 'publish'],
      ["gh -R a/b release create v1", 'publish'],
      ["gh release upload v1 f", 'publish'],
      ["cargo publish", 'publish'],
      ["rm -rf /", 'delete'],
      ["rm -fr /etc", 'delete'],
      ["rm -r -f /etc", 'delete'],
      ["rm --recursive --force /etc", 'delete'],
      ["rm -Rf /etc", 'delete'],
      ["rm -rf ~", 'delete'],
      ["rm -rf ~/", 'delete'],
      ["rm -rf ~/docs", 'delete'],
      ["rm -rf $HOME", 'delete'],
      ["rm -rf \"$HOME\"", 'delete'],
      ["rm -rf \"${HOME}/x\"", 'delete'],
      ["rm -rf ~x", 'delete'],
      ["rm -rf ~root", 'delete'],
      ["rm -rf /tmp/../", 'delete'],
      ["rm -rf /Users/x/proj/../other", 'delete'],
      ["rm -rf ../other", 'delete'],
      ["rm -rf ../../", 'delete'],
      ["rm -rf ..", 'delete'],
      ["rm -rf /Users/x/proj", 'delete'],
      ["rm -rf /Users/x/projX", 'delete'],
      ["rm -rf $PWD/..", 'delete'],
      ["rm -rf $X", 'delete'],
      ["rm -rf *", undefined],
      ["rm -rf /*", 'delete'],
      ["rm -rf -- /etc", 'delete'],
      ["rm -r /etc", undefined],
      ["rm -rf ./build", undefined],
      ["rm -rf build", undefined],
      ["rm -rf /Users/x/proj/build", undefined],
      ["find / -delete", 'delete'],
      ["find ~ -exec rm -rf {} +", 'delete'],
      ["xargs rm -rf /etc", 'delete'],
      ["echo /etc | xargs rm -rf", 'delete'],
      ["cd / && rm -rf etc", 'delete'],
      ["cd ~ && rm -rf docs", 'delete'],
      ["git push", undefined],
      ["git push origin main", undefined],
      ["git push -u origin feat", undefined],
      ["echo \"git push -f\"", undefined],
      ["git commit -m 'git push -f'", undefined],
      ["git commit -m \"do not rm -rf /\"", undefined],
      ["git commit -m \"a; git push -f\"", undefined],
      ["echo \"x\" | grep -f pat", undefined],
      ["grep -rf pattern /etc", undefined],
      ["git log --format=%H -n1 && git push", undefined],
      ["git push --follow-tags", undefined],
      ["git push --force-if-includes", 'force'],
      ["npm view x && echo publish", undefined],
      ["gh pr create", undefined],
      ["rm -rf node_modules dist", undefined],
      ["rm -rf /tmp/foo", 'delete'],
      ["git commit -m \"fix && git push --force\"", undefined],
      ["echo \"a; rm -rf /\"", undefined],
      ["echo 'done; npm publish'", undefined],
      ["git commit -F - <<EOF\ngit push -f\nEOF", undefined],
      ["cat <<'EOF' > notes.md\nrm -rf /\nEOF\ngit status", undefined],
      ["git commit -F - <<EOF\nbody\nEOF\ngit push -f", 'force'],
      ["git push --force-if-includes origin main", 'force'],
      ["printf \"%s\\n\" \"x\" | rm -rf /tmp/x", 'delete'],
      ["rm -rf /Users/x/proj/", 'delete'],
      ["rm -rf /Users/x/proj/.", 'delete'],
      ["rm -rf /Users/x/proj/*", 'delete'],
      ["rm -rf \"/Users/x/proj/a b\"", undefined],
      ["git -C . push origin main", undefined],
      ["git push origin main 2>&1 | tail -f", undefined],
      ["git push origin main &", undefined],
      ["rm -rf build &", undefined],
      ["git log --oneline | head -5 && git push", undefined],
      ["echo foo > /dev/null; git status", undefined],
      ["rm -rf ~/.cache/foo", 'delete'],
      ["rm -rf /Users/x/proj/../proj/build", undefined],
      ["\\rm -rf /", 'delete'],
      ["\\git push -f", 'force'],
      ["cd .. && rm -rf proj", 'delete'],
      ["rm -rf \"$(pwd)/..\"", 'delete'],
      ["rm -rf /Users/x/proj/../../x", 'delete'],
      ["r\"\"m -rf /", 'delete'],
      ["git push -f origin main 2>/dev/null", 'force'],
      ["rm -rf -- -x /etc", 'delete'],
      ["rm -rf -v /etc", 'delete'],
      ["rm -r --force /etc", 'delete'],
      ["rm --recursive -f /etc", 'delete'],
      ["rm -dRf /etc", 'delete'],
      ["git push origin main --force", 'force'],
      ["git  push  -f", 'force'],
      ["git\tpush\t-f", 'force'],
      ["npm publish --tag next", 'publish'],
      ["npm --dry-run publish", undefined],
      ["npm publish --dry-run=false", 'publish'],
      ["cd /etc && rm -rf ssh", 'delete'],
      ["cd build && rm -rf out", undefined],
      ["cd $X && rm -rf out", 'delete'],
      ["rm -rf $PWD/build", undefined],
      ["zsh -c \"rm -rf /\"", 'delete'],
      ["bash -lc \"npm publish\"", 'publish'],
      ["sudo -u x bash -c \"git reset --hard upstream/main\"", 'force'],
      ["timeout 10 sh -c 'eval \"git push -f\"'", 'force'],
      ["{ cd /tmp; rm -rf x; }", 'delete'],
      ["echo $(npm publish)", 'publish'],
      ["npx -y npm@10 publish", 'publish'],
      ["yarn dlx npm publish", 'publish'],
      ["git reset --hard @{upstream}", 'force'],
      ["git reset --hard HEAD~2", undefined],
      ["find . -name \"*.tmp\" -delete", undefined],
      ["find /tmp/x -delete", 'delete'],
      ["bash scripts/build.sh", undefined],
      ["echo \"rm -rf $HOME\"", undefined],
    ]
    for (const [command, category] of cases) expect([command, riskyCategory(command, cwd, home)]).toEqual([command, category])
  })

  test('without a known project folder every absolute rm -rf target counts as outside', () => {
    expect(riskyCategory('rm -rf /Users/x/proj/build', '', '/Users/x')).toBe('delete')
    expect(riskyCategory('rm -rf build', '', '/Users/x')).toBeUndefined()
    expect(riskyCategory('rm -rf ../build', '', '/Users/x')).toBe('delete')
    expect(riskyCategory('git push -f', '', undefined)).toBe('force')
  })

  test('a partner CLI is found through the same normaliser', () => {
    const registry = partnerRegistry({ templates: '', enabled: '' })
    for (const command of ['codex exec hi', 'bash -c "codex exec hi"', 'npx @openai/codex exec hi', 'timeout 60 codex exec', '(codex exec hi)', '\\codex exec', 'nohup codex exec', 'sudo codex exec', 'FOO=1 codex exec', 'env -i codex exec', 'echo $(codex exec hi)']) {
      expect([command, detectPartnerCommand(registry, command)?.id]).toEqual([command, 'codex'])
    }
    expect(detectPartnerCommand(registry, 'echo x | gemini -p y')?.id).toBe('gemini')
    expect(detectPartnerCommand(registry, 'echo "codex exec hi"')).toBeUndefined()
    expect(detectPartnerCommand(registry, 'git commit -m "ask codex"')).toBeUndefined()
  })

  test('an issue tag is a #slug, never a partner seq or a number', () => {
    expect(issueTagOf('#login-500 fix the 500')).toBe('login-500')
    expect(issueTagOf('review #p3 and #12 then #Flaky_Test')).toBe('flaky_test')
    expect(issueTagOf('no tag here')).toBeUndefined()
    expect(issueTagOf('#a')).toBeUndefined()
  })

  test('caps count working regulars per team key, interns per lead and regulars overall', () => {
    const team = [1, 2, 3, 4, 5].map(i => one(`t${i}`, '개발본부/백엔드팀'))
    expect(teamIsFull(team, splitPath('개발본부/백엔드팀'))).toBe(true)
    expect(teamIsFull(team.slice(1), splitPath('개발본부/백엔드팀'))).toBe(false)
    expect(teamIsFull([...team.slice(1), one('d', '개발본부/백엔드팀', { status: 'done' })], splitPath('개발본부/백엔드팀'))).toBe(false)
    expect(teamIsFull([...team.slice(1), one('i', '개발본부/백엔드팀', { tier: 'intern' })], splitPath('개발본부/백엔드팀'))).toBe(false)
    const hr = [one('a', 'HR/채용팀'), one('b', '인사팀/채용팀'), one('c', 'HR/채용팀'), one('d', '人事部/채용팀'), one('e', '인사팀/채용팀')]
    expect(teamIsFull(hr, splitPath('인사팀/채용팀'))).toBe(true)
    expect(unitKeyOf(splitPath('HR/채용팀'))).toBe(unitKeyOf(splitPath('인사팀/채용팀')))
    const lead = one('L', 'QA팀', { agentId: 'agent-L' })
    const interns = [1, 2, 3].map(i => one(`i${i}`, 'QA팀', { tier: 'intern', parentId: 'L' }))
    expect(internsAreFull(interns, lead)).toBe(true)
    expect(internsAreFull(interns.slice(1), lead)).toBe(false)
    const eight = [1, 2, 3, 4, 5, 6, 7, 8].map(i => one(`p${i}`, `팀${i}`))
    expect(parallelIsFull(eight)).toBe(true)
    expect(parallelIsFull(eight.slice(1))).toBe(false)
    expect(parallelIsFull([...eight.slice(1), one('demo', 'x', { demo: true })])).toBe(false)
  })

  test('verdicts need an HR reviewer, or 2–4 senior reviewers from 2+ divisions', () => {
    const staff = [
      one('h', '인사팀', { model: 'sonnet', effort: 'low' }),
      one('a', '개발본부/백엔드팀'),
      one('b', '개발본부/프론트팀'),
      one('q', 'QA팀', { model: 'sonnet', effort: 'high' }),
      one('m', '디자인팀', { model: 'sonnet', effort: 'medium' }),
      one('x', '감사실'),
    ]
    expect(verdictProblem('hr', ['a'], staff)).toEqual({ kind: 'no-hr' })
    expect(verdictProblem('hr', ['h'], staff)).toBeUndefined()
    expect(verdictProblem('hr', ['nobody'], staff)).toEqual({ kind: 'unknown', names: ['nobody'] })
    expect(verdictProblem('committee', ['a'], staff)).toEqual({ kind: 'count', n: 1 })
    expect(verdictProblem('committee', ['a', 'b', 'q', 'x', 'h'], staff)).toEqual({ kind: 'count', n: 5 })
    expect(verdictProblem('committee', ['a', 'b'], staff)).toEqual({ kind: 'one-division' })
    expect(verdictProblem('committee', ['a', 'm'], staff)).toEqual({ kind: 'low-titles', names: ['m'] })
    expect(verdictProblem('committee', ['a', 'q'], staff)).toBeUndefined()
    expect(verdictProblem('committee', ['a', 'x'], staff)).toBeUndefined()
    expect(verdictProblem('escalation', [], staff)).toBeUndefined()
  })

  test('an approved committee item opens its gate, survives until a turn has run, then lapses', () => {
    const items = [
      { id: 1, seq: 1, kind: 'committee' as const, category: 'parallel' as const, subject: 's', status: 'approved' as const },
      { id: 2, seq: 2, kind: 'committee' as const, category: 'publish' as const, subject: 's', status: 'pending' as const },
      { id: 3, seq: 3, kind: 'hr' as const, category: 'hire' as const, subject: 's', status: 'approved' as const },
    ]
    expect(hasApproval(items, 'parallel')).toBe(true)
    expect(hasApproval(items, 'publish')).toBe(false)
    expect(useApprovals(items)).toEqual(items)
    const armed = armApprovals(items)
    expect(armed[0]?.isArmed).toBe(true)
    expect(hasApproval(armed, 'parallel')).toBe(true)
    const used = useApprovals(armed)
    expect(hasApproval(used, 'parallel')).toBe(false)
    expect(used[1]).toBe(items[1])
    expect(used[2]).toBe(items[2])
  })

  test('desk rows, the overload mark and staff head labels', () => {
    const s = STRINGS.ko
    const approvals = [
      { id: 3, seq: 3, kind: 'committee' as const, category: 'deploy' as const, subject: 's', status: 'pending' as const },
      { id: 4, seq: 4, kind: 'committee' as const, category: 'deploy' as const, subject: 's', status: 'review' as const },
      { id: 5, seq: 5, kind: 'escalation' as const, subject: '#x', status: 'pending' as const },
      { id: 6, seq: 6, kind: 'hr' as const, subject: 's', status: 'review' as const },
      { id: 7, seq: 7, kind: 'hr' as const, subject: 's', status: 'approved' as const },
    ]
    expect(deskTexts(approvals, s)).toEqual(['📝 결재 대기 #3 #5', '👥 심의 중 #4 배포', '🧾 인사 검토 #6'])
    const staff = [one('a', '개발팀', { reengaged: 4 }), one('b', 'QA팀', { degraded: 2, status: 'failed' }), one('c', '문서팀', { reengaged: 3, degraded: 1 })]
    expect(staff.map(isOverloaded)).toEqual([true, true, false])
    const text = renderChart({ isOn: true, staff, hired: {}, approvals }, 160, 'ko')
    expect(text[1]).toBe('📝 결재 대기 #3 #5')
    expect(text[2]).toBe('👥 심의 중 #4 배포')
    expect(text[3]).toBe('🧾 인사 검토 #6')
    expect(text.some(line => line.includes('↻4 🚨 ● a'))).toBe(true)
    expect(text.some(line => line.includes('5년차 🚨 ✗ b'))).toBe(true)
    expect(text.some(line => line.includes('↻3 ● c'))).toBe(true)
    for (const locale of LOCALES) {
      const head = one('h', '인사팀/채용팀')
      expect(positionLabel('divisionHead', head, STRINGS[locale])).toBe(STRINGS[locale].staffHeads.hr)
      expect(positionLabel('teamLead', head, STRINGS[locale])).toBe(STRINGS[locale].positions.teamLead)
      expect(positionLabel('teamLead', one('x', '감사실'), STRINGS[locale])).toBe(STRINGS[locale].staffHeads.audit)
      expect(positionLabel('divisionHead', one('d', '개발본부/백엔드팀'), STRINGS[locale])).toBe(STRINGS[locale].positions.divisionHead)
    }
    const heads = renderChart({ isOn: true, staff: [one('h1', '인사팀/채용팀'), one('h2', '인사팀/평가팀', { model: 'sonnet', effort: 'low' })], hired: {} }, 200, 'ko')
    expect(heads.some(line => line.includes('【상무】 5년차 · 팀장 ● h1'))).toBe(true)
    expect(heads.some(line => line.includes('본부장'))).toBe(false)
  })

  test('staff teams from several locales are one team, and the office head prefix avoids a same-name team', () => {
    const staff = [one('a', 'HR/채용팀', { status: 'done' }), one('b', '인사팀/채용팀', { model: 'sonnet', effort: 'low' })]
    const text = renderChart({ isOn: true, staff, hired: { 'HR/채용팀': 1, '인사팀/채용팀': 1 } }, 200, 'ko')
    expect(text.filter(line => line.includes('채용팀 (')).length).toBe(1)
    expect(text.some(line => line.includes('채용팀 (근무중 1 · 완료 1 · 누적 2명)'))).toBe(true)
    expect(text.some(line => line.includes('· 팀장'))).toBe(true)
    const team = [{ division: '개발본부', team: '플랫폼' }]
    expect(prefixOf('개발본부/플랫폼/*', team)).toBe('개발본부/플랫폼/*')
    expect(prefixOf('개발본부/플랫폼/*', [])).toBe('개발본부/플랫폼')
    expect(prefixOf('개발본부/백엔드팀', team)).toBe('개발본부/백엔드팀')
    expect(prefixOf('개발본부', team)).toBe('개발본부')
    expect(leadBrief('ko', '개발본부/플랫폼/*', 'officeHead', '개발본부/플랫폼')).toContain('.chairman/개발본부/플랫폼.office.md')
  })

  test('fire asks before an office, division, affiliate or staff unit, and before several people', () => {
    const staff = [one('t', '개발본부/플랫폼'), one('o', '개발본부/플랫폼/백엔드팀', { status: 'done' })]
    expect(matchFire(staff, '개발본부/플랫폼')).toMatchObject({ kind: 'members', isUnit: false, members: [{ id: 't' }] })
    expect(matchFire(staff.slice(1), '개발본부/플랫폼')).toMatchObject({ kind: 'members', isUnit: true, members: [{ id: 'o' }] })
    expect(matchFire(staff, '개발본부')).toMatchObject({ isUnit: true })
    expect(matchFire([one('h', '인사팀')], 'HR')).toMatchObject({ isUnit: true })
    expect(matchFire([one('h', '인사팀/채용팀')], 'HR/채용팀')).toMatchObject({ isUnit: false })
    expect(matchFire(staff, 'all')).toMatchObject({ isUnit: true })
  })
})
