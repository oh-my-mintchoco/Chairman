import type { ChairmanEmployee, ChairmanEngagement, ChairmanOffice, ChairmanReport } from '../types'
import { stringsOf } from './i18n'
import type { DepartmentKey, EffortLevel, Locale, ModelTier, Strings } from './i18n'

export type ChartTone =
  | 'header'
  | 'report'
  | 'ceo'
  | 'line'
  | 'dept'
  | 'reporting'
  | 'working'
  | 'done'
  | 'failed'
  | 'empty'

export type ChartStyle = { color?: string; dim?: boolean; bold?: boolean; blink?: boolean }

export type ChartSegment = ChartStyle & { text: string }

export type ChartRow = { text: string; tone: ChartTone; segments: ChartSegment[] }

export type ChartOptions = { rows?: number }

const MODEL_TIERS: readonly ModelTier[] = ['haiku', 'sonnet', 'opus', 'fable']

const EFFORT_LEVELS: readonly EffortLevel[] = ['low', 'medium', 'high', 'xhigh', 'max']

const MAX_REPORT_LINES = 3

const DEPARTMENT_ICONS: Readonly<Record<DepartmentKey | 'general', string>> = {
  engineering: '💻',
  research: '🔍',
  qa: '🧪',
  docs: '📝',
  design: '🎨',
  infra: '🔧',
  general: '📋',
}

const ICON_KEYWORDS: readonly (readonly [DepartmentKey | 'general', readonly string[]])[] = [
  ['general', ['총무', 'general affairs', '総務', '行政']],
  ['qa', ['qa', '품질', '테스트', 'quality', 'testing', '品質', '测试', '质量', '质检']],
  ['docs', ['문서', 'docs', 'documentation', 'writing', '文書', 'ドキュメント', '文档']],
  ['design', ['디자인', 'design', 'デザイン', '设计']],
  ['infra', ['인프라', 'infra', 'devops', '운영', 'インフラ', '运维', '基础设施']],
  ['research', ['리서치', '연구', '조사', 'research', '調査', 'リサーチ', '研究', '调研', '调查']],
  ['engineering', ['개발', 'engineering', 'development', 'dev', '開発', '开发', '研发']],
]

const EXTRA_ICONS: readonly string[] = [
  '📦',
  '📊',
  '🔒',
  '🚀',
  '📡',
  '🧭',
  '💡',
  '🎯',
  '📈',
  '🧩',
  '🌐',
  '📣',
  '💰',
  '🤝',
  '🧠',
  '📚',
]

export function hashOf(text: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash >>> 0
}

function keyOf(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function knownIcon(name: string): string | undefined {
  const key = keyOf(name)
  const found = ICON_KEYWORDS.find(([, words]) => words.some(word => key.includes(word)))
  return found === undefined ? undefined : DEPARTMENT_ICONS[found[0]]
}

export function departmentIcon(name: string): string {
  return knownIcon(name) ?? EXTRA_ICONS[hashOf(keyOf(name)) % EXTRA_ICONS.length] ?? '📦'
}

export function splitPath(path: string): { division: string; team?: string } {
  const parts = path
    .split('/')
    .map(part => part.trim())
    .filter(part => part !== '')
  const division = parts[0] ?? path.trim()
  const team = parts.slice(1).join('/')
  return team === '' ? { division } : { division, team }
}

export function pickName(id: string, used: ReadonlySet<string>, pool: readonly string[]): string {
  if (pool.length === 0) return ''
  const start = hashOf(id) % pool.length
  for (let round = 1; ; round++) {
    for (let i = 0; i < pool.length; i++) {
      const base = pool[(start + i) % pool.length] ?? ''
      const name = round === 1 ? base : `${base}${round}`
      if (!used.has(name)) return name
    }
  }
}

export function tierOf(model: string | undefined): ModelTier | undefined {
  const name = (model ?? '').toLowerCase()
  return MODEL_TIERS.find(tier => name.includes(tier))
}

export function outranks(model: string | undefined, chairmanModel: string | undefined): boolean {
  const mine = tierOf(model)
  const boss = tierOf(chairmanModel)
  if (mine === undefined || boss === undefined) return false
  return MODEL_TIERS.indexOf(mine) > MODEL_TIERS.indexOf(boss)
}

export function rankOf(model: string | undefined, locale: Locale): string {
  const s = stringsOf(locale)
  const tier = tierOf(model)
  return tier === undefined ? s.unsetRank : s.ranks[tier]
}

export function yearsOf(effort: string | undefined, locale: Locale): string {
  const s = stringsOf(locale)
  const level = EFFORT_LEVELS.find(one => one === (effort ?? '').toLowerCase())
  return level === undefined ? s.unsetYears : s.years[level]
}

export type Role = 'lead' | 'head' | 'intern'

const ROLE_WORDS: Readonly<Record<Role, readonly string[]>> = {
  lead: ['lead', 'team lead', '팀장', 'リーダー', 'チームリーダー', '组长'],
  head: ['head', '부서장', '본부장', '部門長', '部長', '部门负责人', '部长'],
  intern: ['intern', '인턴', '알바', 'インターン', 'バイト', '实习生'],
}

function roleOf(word: string): Role | undefined {
  const key = word.trim().toLowerCase()
  return (Object.keys(ROLE_WORDS) as Role[]).find(role => ROLE_WORDS[role].includes(key))
}

export type ParsedDepartment = { department: string; division: string; team?: string; task: string; role?: Role }

function takeRole(text: string): { role?: Role; task: string } {
  const match = /^\s*[(（]([^)）\n]{1,16})[)）]\s*([\s\S]*)$/.exec(text)
  const role = match?.[1] !== undefined ? roleOf(match[1]) : undefined
  return role === undefined ? { task: text.trim() } : { role, task: (match?.[2] ?? '').trim() }
}

export function parseDepartment(description: string, locale: Locale): ParsedDepartment {
  const match = /^\s*[[［【]([^\]］】\n]{1,48})[\]］】]\s*([\s\S]*)$/.exec(description)
  const raw = match?.[1]?.trim() ?? ''
  const place = splitPath(raw)
  if (match && raw !== '' && place.division !== '' && !/^\/+$/.test(raw)) {
    const department = place.team === undefined ? place.division : `${place.division}/${place.team}`
    const { role, task } = takeRole(match[2] ?? '')
    return { department, ...place, task: task || department, ...(role !== undefined ? { role } : {}) }
  }
  const fallback = stringsOf(locale).fallbackDepartment
  const { role, task } = takeRole(description)
  return { department: fallback, division: fallback, task, ...(role !== undefined ? { role } : {}) }
}

function isZeroWidth(cp: number): boolean {
  return (
    (cp >= 0x0300 && cp <= 0x036f) ||
    (cp >= 0x1160 && cp <= 0x11ff) ||
    cp === 0x200b ||
    cp === 0x200c ||
    cp === 0x200d ||
    (cp >= 0xfe00 && cp <= 0xfe0f) ||
    (cp >= 0xe0100 && cp <= 0xe01ef)
  )
}

function isWide(cp: number): boolean {
  return (
    (cp >= 0x1100 && cp <= 0x115f) ||
    (cp >= 0x2e80 && cp <= 0x303e) ||
    (cp >= 0x3041 && cp <= 0x33ff) ||
    (cp >= 0x3400 && cp <= 0x4dbf) ||
    (cp >= 0x4e00 && cp <= 0x9fff) ||
    (cp >= 0xa000 && cp <= 0xa4cf) ||
    (cp >= 0xa960 && cp <= 0xa97f) ||
    (cp >= 0xac00 && cp <= 0xd7a3) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0xfe30 && cp <= 0xfe4f) ||
    (cp >= 0xff00 && cp <= 0xff60) ||
    (cp >= 0xffe0 && cp <= 0xffe6) ||
    (cp >= 0x1f300 && cp <= 0x1f64f) ||
    (cp >= 0x1f900 && cp <= 0x1f9ff) ||
    (cp >= 0x1f680 && cp <= 0x1f6ff) ||
    (cp >= 0x1fa70 && cp <= 0x1faff) ||
    (cp >= 0x20000 && cp <= 0x3fffd)
  )
}

function charWidth(cp: number): number {
  if (cp < 0x20 || (cp >= 0x7f && cp < 0xa0)) return 0
  if (isZeroWidth(cp)) return 0
  return isWide(cp) ? 2 : 1
}

function isRegional(cp: number): boolean {
  return cp >= 0x1f1e6 && cp <= 0x1f1ff
}

function isExtender(cp: number): boolean {
  return (
    isZeroWidth(cp) ||
    cp === 0x20e3 ||
    (cp >= 0x1f3fb && cp <= 0x1f3ff) ||
    (cp >= 0xe0020 && cp <= 0xe007f)
  )
}

function isLoneRegional(cluster: string): boolean {
  const cps = [...cluster]
  return cps.length === 1 && isRegional(cps[0]?.codePointAt(0) ?? 0)
}

export function graphemes(text: string): string[] {
  const out: string[] = []
  let joinNext = false
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0
    const last = out.length - 1
    const prev = out[last]
    if (prev !== undefined && (joinNext || isExtender(cp) || (isRegional(cp) && isLoneRegional(prev)))) {
      out[last] = prev + ch
    } else {
      out.push(ch)
    }
    joinNext = cp === 0x200d
  }
  return out
}

const EMOJI_PRESENTATION = /\p{Emoji_Presentation}/u
const PICTOGRAPHIC = /\p{Extended_Pictographic}/u

function clusterWidth(cluster: string): number {
  const cps = [...cluster].map(ch => ch.codePointAt(0) ?? 0)
  const first = cps[0] ?? 0
  if (isRegional(first)) return 2
  if (cps.includes(0xfe0f)) return 2
  if (cps.includes(0x200d) && PICTOGRAPHIC.test(cluster)) return 2
  if (EMOJI_PRESENTATION.test(cluster)) return 2
  return cps.reduce((sum, cp) => sum + charWidth(cp), 0)
}

function graphemeWidth(cluster: string): number {
  const cps = [...cluster]
  if (cps.length === 1) {
    const cp = cps[0]?.codePointAt(0) ?? 0
    if (EMOJI_PRESENTATION.test(cluster) || isRegional(cp)) return 2
    return charWidth(cp)
  }
  return clusterWidth(cluster)
}

export function displayWidth(text: string): number {
  let width = 0
  for (const cluster of graphemes(text)) width += graphemeWidth(cluster)
  return width
}

export function truncate(text: string, max: number): string {
  if (max <= 0) return ''
  if (displayWidth(text) <= max) return text
  let out = ''
  let width = 0
  for (const cluster of graphemes(text)) {
    const w = graphemeWidth(cluster)
    if (width + w > max - 1) break
    out += cluster
    width += w
  }
  return out + '…'
}

export function padEnd(text: string, width: number): string {
  return text + ' '.repeat(Math.max(0, width - displayWidth(text)))
}

const MARKS: Readonly<Record<ChairmanEmployee['status'], string>> = {
  working: '●',
  done: '✓',
  failed: '✗',
  fired: '✗',
}

const REPORT_MARK = '📨'

const HEADER_STYLE: ChartStyle = { color: 'claude', bold: true }
const REPORT_STYLE: ChartStyle = { color: 'warning', bold: true }
const CEO_STYLE: ChartStyle = { bold: true }
const PLAIN: ChartStyle = {}
const EMPTY_STYLE: ChartStyle = { dim: true }
const DEPT_STYLE: ChartStyle = { color: 'claude', bold: true }
const PARTNER_STYLE: ChartStyle = { color: 'suggestion', bold: true }
const PARTNER_NAME_STYLE: ChartStyle = { bold: true }
const PARTNER_GAP = 4

const ENGAGEMENT_MARKS: Readonly<Record<ChairmanEngagement['status'], { mark: string; style: ChartStyle; tone: ChartTone }>> = {
  contracted: { mark: '○', style: { dim: true }, tone: 'working' },
  working: { mark: '●', style: { color: 'success', bold: true, blink: true }, tone: 'working' },
  delivered: { mark: '✓', style: { dim: true }, tone: 'done' },
  failed: { mark: '✗', style: { color: 'error', bold: true }, tone: 'failed' },
  terminated: { mark: '✗', style: { dim: true }, tone: 'done' },
}

const MARK_STYLES: Readonly<Record<ChairmanEmployee['status'], ChartStyle>> = {
  working: { color: 'success', bold: true, blink: true },
  done: { dim: true },
  failed: { color: 'error', bold: true },
  fired: { dim: true },
}

function sameStyle(a: ChartStyle, b: ChartStyle): boolean {
  return a.color === b.color && a.dim === b.dim && a.bold === b.bold && a.blink === b.blink
}

function joined(segments: readonly ChartSegment[]): string {
  return segments.map(one => one.text).join('')
}

export function truncateSegments(segments: readonly ChartSegment[], max: number): ChartSegment[] {
  if (max <= 0) return []
  if (displayWidth(joined(segments)) <= max) return [...segments]
  const out: ChartSegment[] = []
  let width = 0
  for (const segment of segments) {
    let text = ''
    for (const cluster of graphemes(segment.text)) {
      const w = graphemeWidth(cluster)
      if (width + w > max - 1) {
        out.push({ ...segment, text: text + '…' })
        return out
      }
      text += cluster
      width += w
    }
    if (text !== '') out.push({ ...segment, text })
  }
  return out
}

class Line {
  readonly segments: ChartSegment[] = []

  add(text: string, style: ChartStyle = PLAIN): this {
    if (text === '') return this
    const last = this.segments[this.segments.length - 1]
    if (last !== undefined && sameStyle(last, style)) last.text += text
    else this.segments.push({ ...style, text })
    return this
  }

  row(tone: ChartTone, width?: number): ChartRow {
    const segments = width === undefined ? this.segments : truncateSegments(this.segments, width)
    return { text: joined(segments), tone, segments }
  }
}

function plainRow(text: string, tone: ChartTone, style: ChartStyle, width?: number): ChartRow {
  return new Line().add(text, style).row(tone, width)
}

type Team = {
  name: string
  path: string
  icon?: string
  staff: ChairmanEmployee[]
  interns: ChairmanEmployee[]
  hired: number
  fired: number
  internsUsed: number
  isReporting: boolean
}

type Department = {
  name: string
  icon: string
  staff: ChairmanEmployee[]
  direct: ChairmanEmployee[]
  directInterns: ChairmanEmployee[]
  teams: Team[]
  hired: number
  fired: number
  internsUsed: number
  isReporting: boolean
}

type Context = {
  s: Strings
  locale: Locale
  reports: readonly ChairmanReport[]
  reportingIds: ReadonlySet<string>
  reportingPaths: ReadonlySet<string>
  reportingDivisions: ReadonlySet<string>
  engagements: readonly ChairmanEngagement[]
  partnerNames: Readonly<Record<string, string>>
  leads: Set<string>
  heads: Set<string>
  company?: string
}

type Layout = { pad: number; gap: number; tall: boolean; spaced: boolean }

const COMPACT: Layout = { pad: 1, gap: 2, tall: false, spaced: false }

const ROOMY: Layout = { pad: 2, gap: 4, tall: true, spaced: true }

function contextOf(office: ChairmanOffice, locale: Locale): Context {
  const reports = office.reports ?? []
  return {
    s: stringsOf(locale),
    locale,
    reports,
    reportingIds: new Set(reports.map(one => one.id)),
    reportingPaths: new Set(reports.filter(one => one.partner === undefined).map(one => one.department)),
    reportingDivisions: new Set(reports.filter(one => one.partner === undefined).map(one => splitPath(one.department).division)),
    engagements: office.engagements ?? [],
    partnerNames: office.partnerNames ?? {},
    leads: new Set(),
    heads: new Set(),
    ...(office.company !== undefined ? { company: office.company } : {}),
  }
}

export function placeOf(one: ChairmanEmployee): { division: string; team?: string } {
  if (one.division !== undefined && one.division !== '') {
    return one.team !== undefined && one.team !== '' ? { division: one.division, team: one.team } : { division: one.division }
  }
  return splitPath(one.department)
}

export function isIntern(one: ChairmanEmployee): boolean {
  return one.tier === 'intern'
}

export const RANK_ORDER: Readonly<Record<ModelTier | 'inherit', number>> = { haiku: 0, sonnet: 1, inherit: 2, opus: 3, fable: 4 }

export function rankOrder(one: ChairmanEmployee, inheritModel?: string): number {
  const tier = tierOf(one.model) ?? tierOf(inheritModel)
  return RANK_ORDER[tier ?? 'inherit']
}

export function topOf(
  list: readonly ChairmanEmployee[],
  named: (one: ChairmanEmployee) => boolean,
  inheritModel?: string,
): ChairmanEmployee | undefined {
  const regular = list.filter(one => !isIntern(one) && one.status !== 'fired')
  const chosen = regular.filter(named)
  if (chosen.length > 0) return chosen[chosen.length - 1]
  let best: ChairmanEmployee | undefined
  for (const one of regular) if (best === undefined || rankOrder(one, inheritModel) > rankOrder(best, inheritModel)) best = one
  return best
}

export function leaderOf(staff: readonly ChairmanEmployee[], path: string, inheritModel?: string): ChairmanEmployee | undefined {
  const place = splitPath(path)
  const inDivision = staff.filter(one => placeOf(one).division === place.division)
  if (place.team !== undefined) {
    const team = inDivision.filter(one => placeOf(one).team === place.team)
    return topOf(team, one => one.isLead === true, inheritModel) ?? topOf(inDivision, one => one.isHead === true, inheritModel)
  }
  return topOf(inDivision, one => one.isHead === true || one.isLead === true, inheritModel)
}

function departmentsOf(office: ChairmanOffice, ctx: Context): Department[] {
  const order: Department[] = []
  const byName = new Map<string, Department>()
  const ensure = (name: string): Department => {
    let dept = byName.get(name)
    if (!dept) {
      dept = {
        name,
        icon: departmentIcon(name),
        staff: [],
        direct: [],
        directInterns: [],
        teams: [],
        hired: 0,
        fired: 0,
        internsUsed: 0,
        isReporting: ctx.reportingDivisions.has(name),
      }
      byName.set(name, dept)
      order.push(dept)
    }
    return dept
  }
  const ensureTeam = (dept: Department, name: string): Team => {
    let team = dept.teams.find(one => one.name === name)
    if (!team) {
      const path = `${dept.name}/${name}`
      const icon = knownIcon(name)
      team = {
        name,
        path,
        staff: [],
        interns: [],
        hired: 0,
        fired: 0,
        internsUsed: 0,
        isReporting: ctx.reportingPaths.has(path),
        ...(icon !== undefined ? { icon } : {}),
      }
      dept.teams.push(team)
    }
    return team
  }
  const direct = new Map<Department, number>()
  for (const [key, count] of Object.entries(office.hired)) {
    const place = splitPath(key)
    const dept = ensure(place.division)
    if (place.team === undefined) direct.set(dept, (direct.get(dept) ?? 0) + count)
    else {
      const team = ensureTeam(dept, place.team)
      team.hired += count
    }
  }
  for (const [key, count] of Object.entries(office.fired ?? {})) {
    const place = splitPath(key)
    const dept = ensure(place.division)
    if (place.team === undefined) dept.fired += count
    else ensureTeam(dept, place.team).fired += count
  }
  for (const [key, count] of Object.entries(office.interns ?? {})) {
    const place = splitPath(key)
    const dept = ensure(place.division)
    if (place.team === undefined) dept.internsUsed += count
    else ensureTeam(dept, place.team).internsUsed += count
  }
  for (const one of office.staff) {
    if (one.status === 'fired') continue
    const place = placeOf(one)
    const dept = ensure(place.division)
    if (isIntern(one)) {
      if (place.team === undefined) dept.directInterns.push(one)
      else ensureTeam(dept, place.team).interns.push(one)
      continue
    }
    dept.staff.push(one)
    if (place.team === undefined) dept.direct.push(one)
    else ensureTeam(dept, place.team).staff.push(one)
  }
  for (const dept of order) {
    for (const team of dept.teams) team.hired = Math.max(team.hired, team.staff.length)
    const directHired = Math.max(direct.get(dept) ?? 0, dept.direct.length)
    dept.hired = directHired + dept.teams.reduce((sum, team) => sum + team.hired, 0)
    dept.fired += dept.teams.reduce((sum, team) => sum + team.fired, 0)
    dept.internsUsed += dept.teams.reduce((sum, team) => sum + team.internsUsed, 0)
  }
  const living = (list: readonly ChairmanEmployee[]): ChairmanEmployee[] => list.filter(one => !isIntern(one))
  const shows = (one: ChairmanEmployee | undefined, members: number, interns: readonly ChairmanEmployee[], named: boolean): boolean =>
    one !== undefined && (members > 1 || named || interns.some(intern => intern.parentId === one.id))
  for (const dept of order) {
    if (dept.teams.length === 0) {
      const lead = topOf(dept.direct, one => one.isHead === true || one.isLead === true, office.mainModel)
      if (lead !== undefined && shows(lead, living(dept.direct).length, dept.directInterns, lead.isHead === true || lead.isLead === true)) ctx.leads.add(lead.id)
      continue
    }
    const head = topOf(dept.staff, one => one.isHead === true, office.mainModel)
    const allInterns = [...dept.directInterns, ...dept.teams.flatMap(team => team.interns)]
    const wide = dept.teams.length + (living(dept.direct).length > 0 ? 1 : 0) > 1
    if (head !== undefined && (head.isHead === true || (wide && head.isLead !== true && shows(head, living(dept.staff).length, allInterns, false)))) ctx.heads.add(head.id)
    for (const team of dept.teams) {
      const lead = topOf(team.staff, one => one.isLead === true, office.mainModel)
      if (lead !== undefined && !ctx.heads.has(lead.id) && shows(lead, living(team.staff).length, team.interns, lead.isLead === true)) ctx.leads.add(lead.id)
    }
  }
  return order
}

function countOf(staff: readonly ChairmanEmployee[], status: ChairmanEmployee['status']): number {
  return staff.filter(one => one.status === status).length
}

function deptName(dept: Department): string {
  const label = `${dept.icon} ${dept.name}`
  return dept.isReporting ? `${REPORT_MARK} ${label}` : label
}

function deptStyle(): ChartStyle {
  return DEPT_STYLE
}

function summaryOf(label: string, staff: readonly ChairmanEmployee[], hired: number, fired: number, interns: number, s: Strings): string {
  const working = countOf(staff, 'working')
  const done = countOf(staff, 'done')
  const failed = countOf(staff, 'failed')
  const parts = [s.working(working), s.done(done)]
  if (failed > 0) parts.push(s.failed(failed))
  parts.push(s.total(hired))
  if (fired > 0) parts.push(s.firedCount(fired))
  if (interns > 0) parts.push(s.internsUsed(interns))
  return `${label} (${parts.join(' · ')})`
}

function deptSummary(dept: Department, s: Strings): string {
  return summaryOf(deptName(dept), dept.staff, dept.hired, dept.fired, dept.internsUsed, s)
}

function teamName(team: Team): string {
  const label = team.icon !== undefined ? `${team.icon} ${team.name}` : team.name
  return team.isReporting ? `${REPORT_MARK} ${label}` : label
}

function teamSummary(team: Team, s: Strings): string {
  return summaryOf(teamName(team), team.staff, team.hired, team.fired, team.internsUsed, s)
}

const TEAM_STYLE: ChartStyle = { bold: true }

function headerRow(office: ChairmanOffice, departments: number, s: Strings): string {
  const staff = office.staff.filter(one => one.status !== 'fired' && !isIntern(one))
  const working = countOf(staff, 'working')
  const done = countOf(staff, 'done')
  const failed = countOf(staff, 'failed')
  const scouts = staff.filter(one => one.isScout === true).length
  const fired = Object.values(office.fired ?? {}).reduce((sum, n) => sum + n, 0)
  const parts = [...(companyTitle(office.company) !== undefined ? [`🏢 ${companyTitle(office.company) ?? ""}`] : []), office.isOn ? s.modeOn : s.modeOff]
  if (office.isOn && office.isAuto === true) parts.push(s.autoBadge)
  parts.push(s.working(working), s.done(done))
  if (failed > 0) parts.push(s.failed(failed))
  if (fired > 0) parts.push(s.firedCount(fired))
  parts.push(s.departmentCount(departments))
  if (scouts > 0) parts.push(s.scouts(scouts))
  return parts.join(' · ')
}

export function latestReports(reports: readonly ChairmanReport[], count: number): ChairmanReport[] {
  return [...reports].sort((a, b) => b.seq - a.seq).slice(0, count)
}

const SLOT = '\u0000'

export function partnerName(id: string, names: Readonly<Record<string, string>>): string {
  return names[id] ?? id
}

function reportLine(report: ChairmanReport, locale: Locale, names: Readonly<Record<string, string>> = {}): Line {
  const s = stringsOf(locale)
  if (report.partner !== undefined) {
    const [lead = '', tail = ''] = s.deliveredLine(SLOT, report.task).split(SLOT)
    const delivered = new Line().add(lead, REPORT_STYLE).add(partnerName(report.partner, names), PARTNER_NAME_STYLE).add(tail, REPORT_STYLE)
    if (report.status === 'failed') delivered.add(` ${MARKS.failed} ${s.reportFailed}`, MARK_STYLES.failed)
    return delivered
  }
  const [before = '', after = ''] = s.reportLine(report.department, SLOT, report.task).split(SLOT)
  const line = new Line().add(before, REPORT_STYLE)
  addPerson(line, report.name, rankOf(report.model, locale), yearsOf(report.effort, locale), report.model)
  line.add(after, REPORT_STYLE)
  if (report.status === 'failed') line.add(` ${MARKS.failed} ${s.reportFailed}`, MARK_STYLES.failed)
  return line
}

export function reportText(report: ChairmanReport, locale: Locale, names: Readonly<Record<string, string>> = {}): string {
  return joined(reportLine(report, locale, names).segments)
}

function reportRows(ctx: Context, width: number): ChartRow[] {
  return latestReports(ctx.reports, MAX_REPORT_LINES).map(report => reportLine(report, ctx.locale, ctx.partnerNames).row('report', width))
}

function junction(up: boolean, down: boolean, left: boolean, right: boolean): string {
  const key = `${up ? 'u' : ''}${down ? 'd' : ''}${left ? 'l' : ''}${right ? 'r' : ''}`
  const table: Record<string, string> = {
    udlr: '┼',
    ulr: '┴',
    dlr: '┬',
    udr: '├',
    udl: '┤',
    dr: '┌',
    dl: '┐',
    ur: '└',
    ul: '┘',
    lr: '─',
    ud: '│',
  }
  return table[key] ?? ' '
}

function boxWithMark(inner: number, top: boolean, markAt: number | undefined, mark: string): string {
  const chars = [top ? '┌' : '└', ...'─'.repeat(inner), top ? '┐' : '┘']
  if (markAt !== undefined) chars[markAt] = mark
  return chars.join('')
}

function padded(text: string, pad: number): string {
  const space = ' '.repeat(pad)
  return `${space}${text}${space}`
}

export const COMPANY_COLUMNS = 24

export function companyTitle(name: string | undefined): string | undefined {
  const trimmed = (name ?? '').replace(/\s+/g, ' ').trim()
  return trimmed === '' ? undefined : truncate(trimmed, COMPANY_COLUMNS)
}

function ceoLabelOf(ctx: Context, pad: number): string {
  const label = padded(ctx.s.ceoLabel, pad)
  const title = companyTitle(ctx.company)
  if (title === undefined) return label
  const need = displayWidth(title) + 4 - displayWidth(label)
  if (need <= 0) return label
  const left = Math.floor(need / 2)
  return `${' '.repeat(left)}${label}${' '.repeat(need - left)}`
}

function titledTop(inner: number, title: string | undefined): string {
  if (title === undefined) return boxWithMark(inner, true, undefined, '')
  const text = `─ ${title} `
  return `┌${text}${'─'.repeat(Math.max(0, inner - displayWidth(text)))}┐`
}

function ceoBox(label: string, indent: string, bottomMark: number | undefined, layout: Layout, company?: string): ChartRow[] {
  const inner = displayWidth(label)
  const box = (text: string): ChartRow => new Line().add(indent).add(text, CEO_STYLE).row('ceo')
  const blank = `│${' '.repeat(inner)}│`
  return [
    box(titledTop(inner, companyTitle(company))),
    ...(layout.tall ? [box(blank)] : []),
    box(`│${label}│`),
    ...(layout.tall ? [box(blank)] : []),
    box(boxWithMark(inner, false, bottomMark, '┬')),
  ]
}

type Tier = ModelTier | 'unset'

type TierStyle = { name: ChartStyle; rank: ChartStyle; open: string; close: string }

export const TIER_STYLES: Readonly<Record<Tier, TierStyle>> = {
  haiku: { name: { color: 'text' }, rank: {}, open: '[', close: ']' },
  sonnet: { name: { bold: true }, rank: { bold: true }, open: '[', close: ']' },
  unset: { name: { bold: true, color: 'suggestion' }, rank: { bold: true, color: 'suggestion' }, open: '[', close: ']' },
  opus: { name: { bold: true, color: 'claude' }, rank: { bold: true, color: 'claude' }, open: '【', close: '】' },
  fable: { name: { bold: true, color: 'permission' }, rank: { bold: true, color: 'permission' }, open: '★', close: '★' },
}

export function tierStyleOf(model: string | undefined): TierStyle {
  return TIER_STYLES[tierOf(model) ?? 'unset']
}

export function rankBadge(rank: string, model: string | undefined): string {
  const tier = tierStyleOf(model)
  return `${tier.open}${rank}${tier.close}`
}

function addPerson(line: Line, name: string | undefined, rank: string, years: string, model: string | undefined): Line {
  const tier = tierStyleOf(model)
  if (name) line.add(name, tier.name).add(' ')
  return line.add(rankBadge(rank, model), tier.rank).add(` ${years}`)
}

function taskStyle(one: ChairmanEmployee, ctx: Context): ChartStyle {
  if (ctx.reportingIds.has(one.id)) return { bold: true }
  if (one.status === 'done') return { dim: true }
  return PLAIN
}

const INTERN_STYLE: ChartStyle = { dim: true }
const HEAD_STYLE: ChartStyle = { bold: true, color: 'warning' }

function addEmployee(line: Line, one: ChairmanEmployee, compact: boolean, ctx: Context): Line {
  if (isIntern(one)) {
    return line
      .add(`↳ ${ctx.s.internTag}`, INTERN_STYLE)
      .add(one.name ? ` ${one.name}` : '')
      .add(compact ? ' ' : '  ')
      .add(MARKS[one.status], MARK_STYLES[one.status])
      .add(` ${one.task}`, taskStyle(one, ctx))
  }
  if (ctx.reportingIds.has(one.id)) line.add(`${REPORT_MARK} `, REPORT_STYLE)
  if (one.isScout === true) line.add(ctx.s.scoutBadge)
  addPerson(line, one.name, one.rank, one.years, one.model)
  if (ctx.heads.has(one.id)) line.add(' ').add(ctx.s.headBadge, HEAD_STYLE)
  else if (ctx.leads.has(one.id)) line.add(' ').add(ctx.s.leadBadge, { ...tierStyleOf(one.model).rank, bold: true })
  if ((one.reengaged ?? 0) > 0) line.add(' ').add(`↻${one.reengaged ?? 0}`, { color: 'suggestion' })
  return line
    .add(compact ? ' ' : '  ')
    .add(MARKS[one.status], MARK_STYLES[one.status])
    .add(` ${one.task}`, taskStyle(one, ctx))
}

function toneOf(one: ChairmanEmployee, ctx: Context): ChartTone {
  if (ctx.reportingIds.has(one.id)) return 'reporting'
  return one.status === 'fired' ? 'done' : one.status
}

function deptTone(dept: Department): ChartTone {
  return dept.isReporting ? 'reporting' : 'dept'
}

function teamTone(team: Team): ChartTone {
  return team.isReporting ? 'reporting' : 'dept'
}

type Item = { kind: 'employee'; one: ChairmanEmployee } | { kind: 'team'; team: Team }

export function arrange(regulars: readonly ChairmanEmployee[], interns: readonly ChairmanEmployee[]): ChairmanEmployee[] {
  const placed = new Set<string>()
  const out: ChairmanEmployee[] = []
  for (const one of regulars) {
    out.push(one)
    for (const intern of interns) {
      if (intern.parentId === one.id && !placed.has(intern.id)) {
        out.push(intern)
        placed.add(intern.id)
      }
    }
  }
  return [...out, ...interns.filter(one => !placed.has(one.id))]
}

function itemsOf(dept: Department): Item[] {
  return [
    ...arrange(dept.direct, dept.directInterns).map(one => ({ kind: 'employee' as const, one })),
    ...dept.teams.map(team => ({ kind: 'team' as const, team })),
  ]
}

function wideRows(departments: Department[], width: number, ctx: Context, layout: Layout): ChartRow[] | undefined {
  const ceoLabel = ceoLabelOf(ctx, layout.pad)
  const ceoInner = displayWidth(ceoLabel)
  const ceoOuter = ceoInner + 2
  const boxes = departments.map(dept => {
    const label = padded(deptName(dept), layout.pad)
    const inner = displayWidth(label)
    return { dept, label, inner, outer: inner + 2 }
  })
  const gap = layout.gap
  const rowWidth = boxes.reduce((sum, box) => sum + box.outer, 0) + gap * Math.max(0, boxes.length - 1)
  const centers: number[] = []
  let offset = 0
  for (const box of boxes) {
    centers.push(offset + Math.floor(box.outer / 2))
    offset += box.outer + gap
  }
  const first = centers[0] ?? 0
  const last = centers[centers.length - 1] ?? 0
  let ceoCenter = Math.round((first + last) / 2)
  const near = centers.find(c => Math.abs(c - ceoCenter) <= 1)
  if (near !== undefined) ceoCenter = near
  const ceoMark = Math.floor(ceoOuter / 2)
  const shift = Math.max(0, ceoMark - ceoCenter)
  ceoCenter += shift
  for (let i = 0; i < centers.length; i++) centers[i] = (centers[i] ?? 0) + shift
  const start = shift
  const ceoLeft = ceoCenter - ceoMark
  const canvas = Math.max(start + rowWidth, ceoLeft + ceoOuter)
  if (canvas > width) return undefined

  const rows: ChartRow[] = ceoBox(ceoLabel, ' '.repeat(ceoLeft), ceoMark, layout, ctx.company)

  const low = Math.min(ceoCenter, ...centers)
  const high = Math.max(ceoCenter, ...centers)
  const connector: string[] = []
  for (let p = 0; p <= high; p++) {
    if (p < low) {
      connector.push(' ')
      continue
    }
    connector.push(junction(p === ceoCenter, centers.includes(p), p > low, p < high))
  }
  rows.push(plainRow(connector.join(''), 'line', PLAIN))

  const boxRow = (draw: (box: (typeof boxes)[number]) => string): ChartRow => {
    const line = new Line().add(' '.repeat(start))
    boxes.forEach((box, i) => {
      if (i > 0) line.add(' '.repeat(gap))
      line.add(draw(box), deptStyle())
    })
    return line.row('dept')
  }
  const blank = (box: (typeof boxes)[number]): string => `│${' '.repeat(box.inner)}│`
  rows.push(boxRow(box => boxWithMark(box.inner, true, Math.floor(box.outer / 2), '┴')))
  if (layout.tall) rows.push(boxRow(blank))
  rows.push(boxRow(box => `│${box.label}│`))
  if (layout.tall) rows.push(boxRow(blank))
  rows.push(boxRow(box => boxWithMark(box.inner, false, Math.floor(box.outer / 2), '┬')))

  const stems = (count: number, length: number): Line => {
    const line = new Line()
    for (let p = 0; p < length; p++) {
      line.add(centers.slice(0, count).includes(p) ? '│' : ' ')
    }
    return line
  }

  for (let d = departments.length - 1; d >= 0; d--) {
    const dept = departments[d]
    const center = centers[d]
    if (dept === undefined || center === undefined) continue
    const items = itemsOf(dept)
    rows.push(
      stems(d, center)
        .add(`${items.length > 0 ? '│' : '└'} `)
        .add(deptSummary(dept, ctx.s), deptStyle())
        .row(deptTone(dept), width),
    )
    items.forEach((item, i) => {
      const isLast = i === items.length - 1
      const line = stems(d, center).add(`${isLast ? '└' : '├'} `)
      if (item.kind === 'employee') {
        rows.push(addEmployee(line, item.one, true, ctx).row(toneOf(item.one, ctx), width))
        return
      }
      const team = item.team
      rows.push(line.add(teamSummary(team, ctx.s), TEAM_STYLE).row(teamTone(team), width))
      const members = arrange(team.staff, team.interns)
      members.forEach((one, j) => {
        const sub = stems(d, center).add(`${isLast ? ' ' : '│'} ${j === members.length - 1 ? '└' : '├'} `)
        rows.push(addEmployee(sub, one, true, ctx).row(toneOf(one, ctx), width))
      })
    })
    if (layout.spaced && d > 0) rows.push(stems(d, (centers[d - 1] ?? 0) + 1).row('line'))
  }
  return rows
}

function ceoLine(ctx: Context): string {
  const title = companyTitle(ctx.company)
  return title === undefined ? ctx.s.ceoLabel : `${ctx.s.ceoLabel} · ${title}`
}

function narrowRows(departments: Department[], width: number, ctx: Context, layout: Layout): ChartRow[] {
  const rows: ChartRow[] = [plainRow(ceoLine(ctx), 'ceo', CEO_STYLE, width)]
  departments.forEach((dept, d) => {
    const isLastDept = d === departments.length - 1
    rows.push(
      new Line()
        .add(isLastDept ? '└─ ' : '├─ ')
        .add(deptSummary(dept, ctx.s), deptStyle())
        .row(deptTone(dept), width),
    )
    const stem = isLastDept ? '    ' : '│   '
    const items = itemsOf(dept)
    items.forEach((item, i) => {
      const isLast = i === items.length - 1
      const branch = isLast ? '└─ ' : '├─ '
      if (item.kind === 'employee') {
        rows.push(addEmployee(new Line().add(stem + branch), item.one, false, ctx).row(toneOf(item.one, ctx), width))
        return
      }
      const team = item.team
      rows.push(new Line().add(stem + branch).add(teamSummary(team, ctx.s), TEAM_STYLE).row(teamTone(team), width))
      const sub = stem + (isLast ? '    ' : '│   ')
      const members = arrange(team.staff, team.interns)
      members.forEach((one, j) => {
        const leaf = j === members.length - 1 ? '└─ ' : '├─ '
        rows.push(addEmployee(new Line().add(sub + leaf), one, false, ctx).row(toneOf(one, ctx), width))
      })
    })
    if (layout.spaced && !isLastDept) rows.push(plainRow('│', 'line', PLAIN))
  })
  return rows
}

function emptyRows(width: number, ctx: Context, layout: Layout): ChartRow[] | undefined {
  const label = ceoLabelOf(ctx, layout.pad)
  if (displayWidth(label) + 2 > width) return undefined
  return [
    ...ceoBox(label, '', undefined, layout, ctx.company),
    ...(layout.spaced ? [plainRow('', 'empty', EMPTY_STYLE)] : []),
    plainRow(ctx.s.empty, 'empty', EMPTY_STYLE, width),
  ]
}

function bodyRows(departments: Department[], width: number, ctx: Context, layout: Layout): ChartRow[] | undefined {
  if (departments.length === 0) return emptyRows(width, ctx, layout)
  return wideRows(departments, width, ctx, layout)
}

function partnerRows(ctx: Context): ChartRow[] {
  const visible = ctx.engagements.filter(one => one.status !== 'terminated')
  if (visible.length === 0) return []
  const order: string[] = []
  for (const one of visible) if (!order.includes(one.partner)) order.push(one.partner)
  const rows: ChartRow[] = [plainRow(ctx.s.partnersHeading, 'header', PARTNER_STYLE)]
  order.forEach((id, p) => {
    if (p > 0) rows.push(plainRow('', 'line', PLAIN))
    const label = ` 🤝 ${partnerName(id, ctx.partnerNames)} `
    const inner = displayWidth(label)
    rows.push(plainRow(boxWithMark(inner, true, undefined, ''), 'dept', PARTNER_STYLE))
    rows.push(plainRow(`│${label}│`, 'dept', PARTNER_STYLE))
    rows.push(plainRow(boxWithMark(inner, false, 1, '┬'), 'dept', PARTNER_STYLE))
    const contracts = visible.filter(one => one.partner === id).sort((a, b) => a.seq - b.seq)
    contracts.forEach((one, i) => {
      const look = ENGAGEMENT_MARKS[one.status]
      const reporting = ctx.reportingIds.has(one.id)
      const line = new Line().add(` ${i === contracts.length - 1 ? '└' : '├'} `)
      if (reporting) line.add(`${REPORT_MARK} `, REPORT_STYLE)
      if (one.model !== undefined) line.add(one.model, PARTNER_NAME_STYLE).add(' ')
      line.add(look.mark, look.style).add(` ${one.task}`, reporting ? { bold: true } : one.status === 'delivered' ? { dim: true } : PLAIN)
      if (one.department !== undefined) line.add(` ${ctx.s.orderedBy(one.department)}`, { dim: true })
      rows.push(line.row(reporting ? 'reporting' : look.tone))
    })
  })
  return rows
}

function besideOrBelow(ours: ChartRow[], theirs: ChartRow[], width: number): ChartRow[] {
  if (theirs.length === 0) return ours
  const ourWidth = ours.reduce((max, row) => Math.max(max, displayWidth(row.text)), 0)
  const theirWidth = theirs.reduce((max, row) => Math.max(max, displayWidth(row.text)), 0)
  if (ourWidth + PARTNER_GAP + theirWidth <= width) {
    const count = Math.max(ours.length, theirs.length)
    return Array.from({ length: count }, (_, i) => {
      const left = ours[i]
      const right = theirs[i]
      const line = new Line()
      for (const segment of left?.segments ?? []) line.add(segment.text, segment)
      if (right === undefined) return line.row(left?.tone ?? 'line')
      line.add(' '.repeat(ourWidth - displayWidth(left?.text ?? '') + PARTNER_GAP))
      for (const segment of right.segments) line.add(segment.text, segment)
      return line.row(left?.tone ?? right.tone)
    })
  }
  return [
    ...ours,
    plainRow('', 'line', PLAIN),
    ...theirs.map(row => {
      const line = new Line()
      for (const segment of row.segments) line.add(segment.text, segment)
      return line.row(row.tone, width)
    }),
  ]
}

function ourChartParts(
  office: ChairmanOffice,
  width: number,
  locale: Locale,
  options: ChartOptions = {},
): { head: ChartRow[]; body: ChartRow[] } {
  const room = Math.max(8, Math.floor(width))
  const ctx = contextOf(office, locale)
  const departments = departmentsOf(office, ctx)
  const head: ChartRow[] = [
    plainRow(headerRow(office, departments.length, ctx.s), 'header', HEADER_STYLE, room),
    ...reportRows(ctx, room),
  ]
  const fits = (body: ChartRow[] | undefined): body is ChartRow[] =>
    body !== undefined && (options.rows === undefined || head.length + body.length <= options.rows)
  if (options.rows !== undefined) {
    const roomy = bodyRows(departments, room, ctx, ROOMY)
    if (fits(roomy)) return { head, body: roomy }
  }
  const compact = bodyRows(departments, room, ctx, COMPACT)
  if (compact !== undefined) return { head, body: compact }
  if (departments.length === 0) {
    return {
      head,
      body: [plainRow(ceoLine(ctx), 'ceo', CEO_STYLE, room), plainRow(ctx.s.empty, 'empty', EMPTY_STYLE, room)],
    }
  }
  if (options.rows !== undefined) {
    const spaced = narrowRows(departments, room, ctx, ROOMY)
    if (fits(spaced)) return { head, body: spaced }
  }
  return { head, body: narrowRows(departments, room, ctx, COMPACT) }
}

export function renderChartParts(
  office: ChairmanOffice,
  width: number,
  locale: Locale,
  options: ChartOptions = {},
): { head: ChartRow[]; body: ChartRow[] } {
  const room = Math.max(8, Math.floor(width))
  const { head, body } = ourChartParts(office, room, locale, options)
  return { head, body: besideOrBelow(body, partnerRows(contextOf(office, locale)), room) }
}

export function centerOffset(rows: readonly ChartRow[], width: number): number {
  const widest = rows.reduce((max, row) => Math.max(max, displayWidth(row.text)), 0)
  return Math.max(0, Math.floor((Math.floor(width) - widest) / 2))
}

export function centerRows(rows: readonly ChartRow[], width: number): ChartRow[] {
  const offset = centerOffset(rows, width)
  if (offset === 0) return [...rows]
  const indent = ' '.repeat(offset)
  return rows.map(row => {
    const line = new Line().add(indent)
    for (const segment of row.segments) line.add(segment.text, segment)
    return line.row(row.tone)
  })
}

export function renderChartRows(office: ChairmanOffice, width: number, locale: Locale, options: ChartOptions = {}): ChartRow[] {
  const { head, body } = renderChartParts(office, width, locale, options)
  return [...head, ...body]
}

export function renderPaneRows(office: ChairmanOffice, width: number, locale: Locale, options: ChartOptions = {}): ChartRow[] {
  const { head, body } = renderChartParts(office, width, locale, options)
  return [...head, ...centerRows(body, Math.max(8, Math.floor(width)))]
}

export function renderChart(office: ChairmanOffice, width: number, locale: Locale): string[] {
  return renderChartRows(office, width, locale).map(row => row.text)
}
