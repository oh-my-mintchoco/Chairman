import type { ChairmanApproval, ChairmanEmployee, ChairmanEngagement, ChairmanOffice, ChairmanReport } from '../types'
import { LOCALES, STAFF_KEYS, STRINGS, stringsOf } from './i18n'
import type { DepartmentKey, EffortLevel, Locale, ModelTier, Position, StaffKey, Strings, TitleKey } from './i18n'

export type { Position, StaffKey, TitleKey } from './i18n'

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

export type Place = { affiliate?: string; division: string; office?: string; team?: string }

const AFFILIATE_MARK = /^(?:@|(?:계열사|affiliate|系列会社|子公司)\s*[:：])\s*/i

export function splitPath(path: string): Place {
  const trimmed = path.trim()
  const mark = AFFILIATE_MARK.exec(trimmed)
  const rest = mark ? trimmed.slice(mark[0].length) : trimmed
  const parts = rest
    .split('/')
    .map(part => part.trim())
    .filter(part => part !== '')
  const affiliate = mark && !rest.startsWith('/') && parts.length > 0 ? parts.shift() : undefined
  const division = parts[0] ?? (mark ? '' : trimmed)
  const aff = affiliate !== undefined ? { affiliate } : {}
  const tail = parts.slice(1)
  if (tail.length === 0) return { ...aff, division }
  if (affiliate === undefined && staffKeyOf(division) !== undefined) return { division, team: tail.join('/') }
  if (tail.length === 1) return tail[0] === OFFICE_MARK ? { ...aff, division } : { ...aff, division, team: tail[0] ?? '' }
  const office = tail[0] ?? ''
  const team = tail.slice(1).join('/')
  return team === OFFICE_MARK ? { ...aff, division, office } : { ...aff, division, office, team }
}

export function joinPath(place: Place): string {
  const head = place.affiliate !== undefined ? [`@${place.affiliate}`] : []
  const team = place.team ?? (place.office !== undefined && place.office !== '' ? OFFICE_MARK : '')
  return [...head, place.division, place.office ?? '', team].filter(part => part !== '').join('/')
}

export function shownPath(path: string): string {
  return path.endsWith(`/${OFFICE_MARK}`) ? path.slice(0, -OFFICE_MARK.length - 1) : path
}

export function withinPath(path: string, scope: string): boolean {
  return path === scope || path.startsWith(`${scope}/`)
}

export const OFFICE_MARK = '*'

export function officePath(place: Place): string {
  const aff = place.affiliate !== undefined ? { affiliate: place.affiliate } : {}
  return place.office !== undefined ? joinPath({ ...aff, division: place.division, office: place.office }) : `${joinPath({ ...aff, division: place.division })}/${OFFICE_MARK}`
}

export function isTeamPath(path: string): boolean {
  const team = splitPath(path).team
  return team !== undefined && team !== OFFICE_MARK
}

export function inPath(path: string, scope: string): boolean {
  const unit = splitPath(scope)
  const staffKey = staffKeyOfPlace(unit)
  if (staffKey !== undefined) {
    const place = splitPath(path)
    return staffKeyOfPlace(place) === staffKey && (unit.team === undefined || keyOf(place.team ?? '') === keyOf(unit.team))
  }
  if (scope.endsWith(`/${OFFICE_MARK}`)) return path.startsWith(scope.slice(0, -OFFICE_MARK.length))
  if (isTeamPath(scope)) return path === scope
  return withinPath(path, scope)
}

export function coordinatedOf(company: string | undefined, affiliates: readonly string[]): string | undefined {
  const list = affiliates.join(', ')
  if (company === undefined || company === '') return list === '' ? undefined : list
  return list === '' ? company : `${company} (${list})`
}

export function scopesOf(place: Place): string[] {
  const aff = place.affiliate !== undefined ? { affiliate: place.affiliate } : {}
  const out = [joinPath(place)]
  if (place.office !== undefined && place.team !== undefined) out.push(officePath(place))
  if (place.office !== undefined || place.team !== undefined) out.push(joinPath({ ...aff, division: place.division }))
  if (place.affiliate !== undefined) out.push(`@${place.affiliate}`)
  return out.filter((one, i) => one !== '' && out.indexOf(one) === i)
}

const STAFF_ICONS: Readonly<Record<StaffKey, string>> = {
  planning: '📐',
  hr: '🧾',
  audit: '🛂',
  shared: '🧰',
  rnd: '🔬',
  procurement: '🛒',
}

const STAFF_ALIASES: Readonly<Record<StaffKey, readonly string[]>> = {
  planning: ['planning'],
  hr: ['hr'],
  audit: ['audit'],
  shared: ['shared', 'shared services'],
  rnd: ['rnd', 'r&d', 'r&d center'],
  procurement: ['procurement'],
}

export function staffIcon(key: StaffKey): string {
  return STAFF_ICONS[key]
}

export function staffKeyOf(name: string): StaffKey | undefined {
  const key = keyOf(name)
  return STAFF_KEYS.find(one => STAFF_ALIASES[one].includes(key) || LOCALES.some(locale => keyOf(STRINGS[locale].staffNames[one]) === key))
}

export function staffKeyOfPlace(place: Place): StaffKey | undefined {
  if (place.affiliate !== undefined || place.office !== undefined) return undefined
  return staffKeyOf(place.division)
}

export function unitKeyOf(place: Place): string {
  const staffKey = staffKeyOfPlace(place)
  if (staffKey === undefined) return keyOf(joinPath(place))
  return place.team === undefined ? `staff:${staffKey}` : `staff:${staffKey}/${keyOf(place.team)}`
}

export function prefixOf(path: string, members: readonly Place[]): string {
  const shown = shownPath(path)
  if (shown === path || !isTeamPath(shown)) return shown
  return members.some(place => joinPath(place) === shown) ? path : shown
}

export function resolveOffice(place: Place, known: readonly Place[], members: readonly Place[]): Place {
  if (place.office !== undefined || place.team === undefined || staffKeyOfPlace(place) !== undefined) return place
  const same = (one: Place): boolean => one.affiliate === place.affiliate && keyOf(one.division) === keyOf(place.division)
  const name = keyOf(place.team)
  const office = known.find(one => same(one) && one.office !== undefined && keyOf(one.office) === name)?.office
  if (office === undefined) return place
  if (members.some(one => same(one) && one.office === undefined && keyOf(one.team ?? '') === name)) return place
  return { ...(place.affiliate !== undefined ? { affiliate: place.affiliate } : {}), division: place.division, office }
}

export function positionPath(position: Position, one: ChairmanEmployee): string {
  const place = placeOf(one)
  const aff = place.affiliate !== undefined ? { affiliate: place.affiliate } : {}
  if (position === 'teamLead') return joinPath(place)
  if (position === 'affiliateCeo' && place.affiliate !== undefined) return `@${place.affiliate}`
  if (position === 'officeHead' && place.office !== undefined) return joinPath({ ...aff, division: place.division, office: place.office })
  return joinPath({ ...aff, division: place.division })
}

export function positionUnit(position: Position, one: ChairmanEmployee): string {
  return shownPath(positionPath(position, one))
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

export const TITLE_KEYS: readonly TitleKey[] = ['associate', 'senior-associate', 'manager', 'senior-manager', 'director', 'vp', 'svp', 'evp']

export const TITLE_ORDER: Readonly<Record<TitleKey, number>> = {
  associate: 0,
  'senior-associate': 1,
  manager: 2,
  'senior-manager': 3,
  director: 4,
  vp: 5,
  svp: 6,
  evp: 7,
}

export function effortLevelOf(effort: unknown): EffortLevel | undefined {
  if (typeof effort !== 'string') return undefined
  const key = effort.trim().toLowerCase()
  return EFFORT_LEVELS.find(one => one === key)
}

export function pickEffort(...candidates: readonly unknown[]): EffortLevel | undefined {
  for (const one of candidates) {
    const level = effortLevelOf(one)
    if (level !== undefined) return level
  }
  return undefined
}

export function titleOf(model: string | undefined, effort: unknown, fallbackModel?: string): TitleKey | undefined {
  const band = tierOf(model) ?? tierOf(fallbackModel)
  if (band === undefined) return undefined
  const effortIndex = EFFORT_LEVELS.indexOf(effortLevelOf(effort) ?? 'low')
  return TITLE_KEYS[MODEL_TIERS.indexOf(band) * 2 + (effortIndex >= 2 ? 1 : 0)]
}

export function titleText(key: TitleKey | undefined, locale: Locale): string {
  const s = stringsOf(locale)
  return key === undefined ? s.unsetRank : s.titles[key]
}

export function rankOf(model: string | undefined, effort: unknown, locale: Locale, fallbackModel?: string): string {
  return titleText(titleOf(model, effort, fallbackModel), locale)
}

export type Rankable = { model?: string | undefined; effort?: unknown }

export function outranks(mine: Rankable, boss: Rankable): boolean {
  const a = tierOf(mine.model)
  const b = tierOf(boss.model)
  if (a === undefined || b === undefined) return false
  const band = MODEL_TIERS.indexOf(a) - MODEL_TIERS.indexOf(b)
  if (band !== 0) return band > 0
  const bossEffort = effortLevelOf(boss.effort)
  const myEffort = effortLevelOf(mine.effort)
  if (bossEffort === undefined || myEffort === undefined) return false
  return EFFORT_LEVELS.indexOf(myEffort) > EFFORT_LEVELS.indexOf(bossEffort)
}

export function yearsOf(effort: unknown, locale: Locale): string {
  const s = stringsOf(locale)
  const level = effortLevelOf(effort)
  return level === undefined ? s.unsetYears : s.years[level]
}

const POSITION_ALIASES: Readonly<Record<Position, readonly string[]>> = {
  affiliateCeo: ['president'],
  divisionHead: ['head', 'division head', '부서장', '部門長', '部门负责人', '部長', '部长'],
  officeHead: ['office'],
  teamLead: ['lead', 'チームリーダー'],
  coordinator: ['coordinator'],
}

const POSITION_KEYS: readonly Position[] = ['affiliateCeo', 'divisionHead', 'officeHead', 'teamLead', 'coordinator']

const INTERN_WORDS: readonly string[] = ['intern', '인턴', '알바', 'インターン', 'バイト', '实习生']

function wordsOf(position: Position): string[] {
  return [...LOCALES.map(locale => STRINGS[locale].positions[position]), ...POSITION_ALIASES[position]].map(word => word.toLowerCase())
}

export function positionOfWord(word: string): Position | undefined {
  const key = word.trim().toLowerCase().replace(/\s+/g, ' ')
  return POSITION_KEYS.find(position => wordsOf(position).includes(key))
}

export type ParsedDepartment = Place & { department: string; task: string; position?: Position; intern?: true }

type Marker = { position?: Position; intern?: true }

function takeMarker(text: string): Marker & { task: string } {
  const match = /^\s*[(（]([^)）\n]{1,24})[)）]\s*([\s\S]*)$/.exec(text)
  const word = match?.[1]
  if (word === undefined) return { task: text.trim() }
  const rest = (match?.[2] ?? '').trim()
  if (INTERN_WORDS.includes(word.trim().toLowerCase())) return { intern: true, task: rest }
  const position = positionOfWord(word)
  return position === undefined ? { task: text.trim() } : { position, task: rest }
}

function canonicalPlace(place: Place, locale: Locale): Place {
  const s = stringsOf(locale)
  if (place.division === '') return { ...place, division: s.fallbackDepartment }
  const staffKey = staffKeyOfPlace(place)
  return staffKey === undefined ? place : { division: s.staffNames[staffKey], ...(place.team !== undefined ? { team: place.team } : {}) }
}

export function parseDepartment(description: string, locale: Locale): ParsedDepartment {
  const match = /^\s*[[［【]([^\]］】\n]{1,64})[\]］】]\s*([\s\S]*)$/.exec(description)
  const segments = (match?.[1] ?? '').split('/')
  const last = segments.length - 1
  const marksOffice = segments.length >= 3 && segments[last]?.trim() === OFFICE_MARK && staffKeyOf(segments[0] ?? '') === undefined
  const raw = segments
    .filter((part, i) => part.trim() !== OFFICE_MARK || (marksOffice && i === last && segments[i - 1]?.trim() !== OFFICE_MARK))
    .join('/')
    .trim()
  const parsed = splitPath(raw)
  if (match && raw !== '' && (parsed.division !== '' || parsed.affiliate !== undefined) && !/^\/+$/.test(raw)) {
    const place = canonicalPlace(parsed, locale)
    const department = joinPath(place)
    const { task, ...marker } = takeMarker(match[2] ?? '')
    return { department, ...place, task: task || department, ...marker }
  }
  const fallback = stringsOf(locale).fallbackDepartment
  const { task, ...marker } = takeMarker(description)
  return { department: fallback, division: fallback, task, ...marker }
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

function simpleWidth(text: string): number {
  let width = 0
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    if (c < 0x20 || (c >= 0x7f && c < 0xa0)) continue
    if (c < 0x300) width++
    else if (c >= 0xac00 && c <= 0xd7a3) width += 2
    else if (c >= 0x2500 && c <= 0x259f) width++
    else if ((c >= 0x2300 && c <= 0x2bff) || (c >= 0xd800 && c <= 0xdfff) || isExtender(c) || c === 0x200d) return -1
    else width += isWide(c) ? 2 : 1
  }
  return width
}

const WIDTHS = new Map<string, number>()

export function displayWidth(text: string): number {
  const simple = simpleWidth(text)
  if (simple >= 0) return simple
  const known = WIDTHS.get(text)
  if (known !== undefined) return known
  let width = 0
  for (const cluster of graphemes(text)) width += graphemeWidth(cluster)
  if (WIDTHS.size >= 4096) WIDTHS.clear()
  WIDTHS.set(text, width)
  return width
}

export function truncate(text: string, max: number): string {
  if (max <= 0) return ''
  if (displayWidth(text) <= max) return text
  let out = ''
  let width = 0
  for (const cluster of clustersOf(text)) {
    const w = simpleWidth(cluster) >= 0 ? simpleWidth(cluster) : graphemeWidth(cluster)
    if (width + w > max - 1) break
    out += cluster
    width += w
  }
  return out + '…'
}

function clustersOf(text: string): string[] {
  return simpleWidth(text) >= 0 ? text.split('') : graphemes(text)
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
    for (const cluster of clustersOf(segment.text)) {
      const w = simpleWidth(cluster) >= 0 ? simpleWidth(cluster) : graphemeWidth(cluster)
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

export type UnitKind = 'affiliate' | 'division' | 'office' | 'team' | 'staff'

export type Unit = {
  kind: UnitKind
  name: string
  path: string
  icon?: string
  staffKey?: StaffKey
  children: Unit[]
  members: ChairmanEmployee[]
  interns: ChairmanEmployee[]
  staff: ChairmanEmployee[]
  allInterns: ChairmanEmployee[]
  hired: number
  fired: number
  internsUsed: number
  isReporting: boolean
}

const AFFILIATE_ICON = '🏢'

type Context = {
  s: Strings
  locale: Locale
  reports: readonly ChairmanReport[]
  reportingIds: ReadonlySet<string>
  reportPaths: readonly string[]
  engagements: readonly ChairmanEngagement[]
  partnerNames: Readonly<Record<string, string>>
  positions: Map<string, Position>
  approvals: readonly ChairmanApproval[]
  mainModel?: string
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
    reportPaths: reports.filter(one => one.partner === undefined).map(one => joinPath(splitPath(one.department))),
    engagements: office.engagements ?? [],
    partnerNames: office.partnerNames ?? {},
    positions: new Map(),
    approvals: office.approvals ?? [],
    ...(office.mainModel !== undefined && office.mainModel !== '' ? { mainModel: office.mainModel } : {}),
    ...(office.company !== undefined ? { company: office.company } : {}),
  }
}

export function placeOf(one: ChairmanEmployee): Place {
  if (one.division !== undefined && one.division !== '') {
    return {
      ...(one.affiliate !== undefined && one.affiliate !== '' ? { affiliate: one.affiliate } : {}),
      division: one.division,
      ...(one.office !== undefined && one.office !== '' ? { office: one.office } : {}),
      ...(one.team !== undefined && one.team !== '' ? { team: one.team } : {}),
    }
  }
  return splitPath(one.department)
}

export function isIntern(one: ChairmanEmployee): boolean {
  return one.tier === 'intern'
}

export function isOverloaded(one: Pick<ChairmanEmployee, 'reengaged' | 'degraded'>): boolean {
  return (one.reengaged ?? 0) >= 4 || (one.degraded ?? 0) >= 2
}

export function positionLabel(position: Position, one: ChairmanEmployee, s: Strings): string {
  const place = placeOf(one)
  const staffKey = staffKeyOfPlace(place)
  if (staffKey === undefined || position === 'coordinator' || position === 'affiliateCeo') return s.positions[position]
  if (position === 'teamLead' && place.team !== undefined) return s.positions.teamLead
  return s.staffHeads[staffKey]
}

export function titleKeyOf(one: Pick<ChairmanEmployee, 'titleKey' | 'model' | 'effort'>, fallbackModel?: string): TitleKey | undefined {
  return one.titleKey ?? titleOf(one.model, one.effort, fallbackModel)
}

export function rankOrder(one: ChairmanEmployee, inheritModel?: string): number {
  const key = titleKeyOf(one, inheritModel)
  return key === undefined ? -1 : TITLE_ORDER[key]
}

export function designatedOf(one: ChairmanEmployee): Position | undefined {
  if (one.position !== undefined) return one.position
  if (one.isHead === true) return 'divisionHead'
  return one.isLead === true ? 'teamLead' : undefined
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
  const [leaf = joinPath(place), ...above] = scopesOf(place)
  const inScope = (scope: string): ChairmanEmployee[] => staff.filter(one => inPath(joinPath(placeOf(one)), scope))
  const wide = (one: ChairmanEmployee): boolean => designatedOf(one) !== undefined && designatedOf(one) !== 'teamLead'
  const first =
    isTeamPath(leaf)
      ? topOf(staff.filter(one => joinPath(placeOf(one)) === leaf), one => designatedOf(one) === 'teamLead', inheritModel)
      : topOf(inScope(leaf), one => designatedOf(one) !== undefined, inheritModel)
  if (first !== undefined) return first
  for (const scope of above) {
    const found = topOf(inScope(scope), wide, inheritModel)
    if (found !== undefined) return found
  }
  return undefined
}

function scopeOf(position: Position, one: ChairmanEmployee): string {
  const place = placeOf(one)
  if (position === 'coordinator' || (position === 'affiliateCeo' && place.affiliate === undefined)) return position
  const staffKey = staffKeyOfPlace(place)
  if (staffKey !== undefined && !(position === 'teamLead' && place.team !== undefined)) return `${position}:staff:${staffKey}`
  if (position === 'teamLead') return `${position}:${staffKey !== undefined ? unitKeyOf(place) : joinPath(place)}`
  if (position === 'officeHead' && place.office !== undefined) return `${position}:${officePath(place)}`
  return `${position}:${positionUnit(position, one)}`
}

function unitScope(unit: Unit): string {
  return unit.staffKey !== undefined ? `staff:${unit.staffKey}` : unit.path
}

function assignPositions(staff: readonly ChairmanEmployee[], roots: readonly Unit[], inheritModel?: string): Map<string, Position> {
  const out = new Map<string, Position>()
  const named = new Map<string, ChairmanEmployee>()
  for (const one of staff) {
    const position = designatedOf(one)
    if (position !== undefined && !isIntern(one) && one.status !== 'fired') named.set(scopeOf(position, one), one)
  }
  for (const one of named.values()) {
    const position = designatedOf(one)
    if (position !== undefined) out.set(one.id, position)
  }
  const auto = (position: Position, scope: string, members: readonly ChairmanEmployee[], interns: readonly ChairmanEmployee[]): void => {
    if (named.has(`${position}:${scope}`)) return
    const pick = topOf(members, () => false, inheritModel)
    if (pick === undefined || out.has(pick.id) || rankOrder(pick, inheritModel) < 0) return
    if (members.length > 1 || interns.some(intern => intern.parentId === pick.id)) out.set(pick.id, position)
  }
  const division = (unit: Unit): void => {
    const scope = unitScope(unit)
    if (unit.children.length === 0) {
      if (!named.has(`divisionHead:${scope}`) && !named.has(`officeHead:${scope}`)) auto('teamLead', scope, unit.members, unit.interns)
      return
    }
    if (unit.children.length + (unit.members.length > 0 ? 1 : 0) > 1) auto('divisionHead', scope, unit.staff, unit.allInterns)
    for (const child of unit.children) {
      if (child.kind !== 'office') {
        auto('teamLead', unit.staffKey !== undefined ? unitKeyOf({ division: unit.path, team: child.name }) : child.path, child.members, child.interns)
        continue
      }
      if (child.children.length === 0) {
        auto('teamLead', child.path, child.members, child.interns)
        continue
      }
      if (child.children.length + (child.members.length > 0 ? 1 : 0) > 1) auto('officeHead', child.path, child.staff, child.allInterns)
      for (const team of child.children) auto('teamLead', team.path, team.members, team.interns)
    }
  }
  for (const root of roots) {
    if (root.kind !== 'affiliate') {
      division(root)
      continue
    }
    if (root.children.length > 1) auto('affiliateCeo', root.path, root.staff, root.allInterns)
    root.children.forEach(division)
  }
  return out
}

export function positionsOf(office: Pick<ChairmanOffice, 'staff' | 'hired' | 'fired' | 'interns' | 'mainModel'>): Map<string, Position> {
  const full: ChairmanOffice = { isOn: true, ...office }
  return assignPositions(office.staff, unitsOf(full, contextOf(full, 'en')), office.mainModel || undefined)
}

function newUnit(kind: UnitKind, name: string, path: string, isReporting: boolean, icon?: string, staffKey?: StaffKey): Unit {
  return {
    kind,
    name,
    path,
    children: [],
    members: [],
    interns: [],
    staff: [],
    allInterns: [],
    hired: 0,
    fired: 0,
    internsUsed: 0,
    isReporting,
    ...(icon !== undefined ? { icon } : {}),
    ...(staffKey !== undefined ? { staffKey } : {}),
  }
}

function settle(unit: Unit, direct: ReadonlyMap<Unit, number>): void {
  for (const child of unit.children) settle(child, direct)
  unit.hired = Math.max(direct.get(unit) ?? 0, unit.members.length) + unit.children.reduce((sum, child) => sum + child.hired, 0)
  unit.fired += unit.children.reduce((sum, child) => sum + child.fired, 0)
  unit.internsUsed += unit.children.reduce((sum, child) => sum + child.internsUsed, 0)
}

export function unitsOf(office: ChairmanOffice, ctx: Pick<Context, 'reportPaths' | 's'>): Unit[] {
  const roots: Unit[] = []
  const byKey = new Map<string, Unit>()
  const ensure = (kind: UnitKind, name: string, path: string, parent: Unit | undefined, icon?: string, staffKey?: StaffKey, unitKey?: string): Unit => {
    const key = unitKey ?? (staffKey !== undefined ? `staff:${staffKey}` : `${kind}:${path}`)
    let unit = byKey.get(key)
    if (unit === undefined) {
      unit = newUnit(kind, name, path, ctx.reportPaths.some(one => inPath(one, path)), icon, staffKey)
      byKey.set(key, unit)
      ;(parent?.children ?? roots).push(unit)
    }
    return unit
  }
  const chainOf = (place: Place): Unit[] => {
    const staffKey = staffKeyOfPlace(place)
    if (staffKey !== undefined) {
      const root = ensure('staff', ctx.s.staffNames[staffKey], place.division, undefined, STAFF_ICONS[staffKey], staffKey)
      return place.team === undefined ? [root] : [root, ensure('team', place.team, joinPath(place), root, knownIcon(place.team), undefined, unitKeyOf(place))]
    }
    const chain: Unit[] = []
    const aff = place.affiliate !== undefined ? { affiliate: place.affiliate } : {}
    if (place.affiliate !== undefined) chain.push(ensure('affiliate', place.affiliate, `@${place.affiliate}`, undefined, AFFILIATE_ICON))
    chain.push(ensure('division', place.division, joinPath({ ...aff, division: place.division }), chain[chain.length - 1], departmentIcon(place.division)))
    if (place.office !== undefined) {
      chain.push(ensure('office', place.office, officePath(place), chain[chain.length - 1]))
    }
    if (place.team !== undefined) chain.push(ensure('team', place.team, joinPath(place), chain[chain.length - 1], knownIcon(place.team)))
    return chain
  }
  const leafOf = (place: Place): Unit | undefined => chainOf(place).at(-1)
  const direct = new Map<Unit, number>()
  for (const [key, count] of Object.entries(office.hired)) {
    const leaf = leafOf(splitPath(key))
    if (leaf !== undefined) direct.set(leaf, (direct.get(leaf) ?? 0) + count)
  }
  for (const [key, count] of Object.entries(office.fired ?? {})) {
    const leaf = leafOf(splitPath(key))
    if (leaf !== undefined) leaf.fired += count
  }
  for (const [key, count] of Object.entries(office.interns ?? {})) {
    const leaf = leafOf(splitPath(key))
    if (leaf !== undefined) leaf.internsUsed += count
  }
  for (const one of office.staff) {
    if (one.status === 'fired') continue
    const chain = chainOf(placeOf(one))
    const leaf = chain.at(-1)
    if (leaf === undefined) continue
    if (isIntern(one)) {
      leaf.interns.push(one)
      for (const unit of chain) unit.allInterns.push(one)
      continue
    }
    leaf.members.push(one)
    for (const unit of chain) unit.staff.push(one)
  }
  for (const root of roots) settle(root, direct)
  return roots
}

function countOf(staff: readonly ChairmanEmployee[], status: ChairmanEmployee['status']): number {
  return staff.filter(one => one.status === status).length
}

function deptName(dept: Unit): string {
  const label = `${dept.icon ?? ''} ${dept.name}`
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

function deptSummary(dept: Unit, s: Strings): string {
  return summaryOf(deptName(dept), dept.staff, dept.hired, dept.fired, dept.internsUsed, s)
}

function teamName(team: Unit): string {
  const label = team.icon !== undefined ? `${team.icon} ${team.name}` : team.name
  return team.isReporting ? `${REPORT_MARK} ${label}` : label
}

function teamSummary(team: Unit, s: Strings): string {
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

function reportLine(report: ChairmanReport, locale: Locale, names: Readonly<Record<string, string>> = {}, fallbackModel?: string): Line {
  const s = stringsOf(locale)
  if (report.partner !== undefined) {
    const [lead = '', tail = ''] = s.deliveredLine(SLOT, report.task).split(SLOT)
    const delivered = new Line().add(lead, REPORT_STYLE).add(partnerName(report.partner, names), PARTNER_NAME_STYLE).add(tail, REPORT_STYLE)
    if (report.status === 'failed') delivered.add(` ${MARKS.failed} ${s.reportFailed}`, MARK_STYLES.failed)
    return delivered
  }
  const [before = '', after = ''] = s.reportLine(shownPath(report.department), SLOT, report.task).split(SLOT)
  const line = new Line().add(before, REPORT_STYLE)
  const key = report.titleKey ?? titleOf(report.model, report.effort, fallbackModel)
  addPerson(line, report.name, titleText(key, locale), yearsOf(report.effort, locale), key)
  line.add(after, REPORT_STYLE)
  if (report.status === 'failed') line.add(` ${MARKS.failed} ${s.reportFailed}`, MARK_STYLES.failed)
  return line
}

export function reportText(report: ChairmanReport, locale: Locale, names: Readonly<Record<string, string>> = {}, fallbackModel?: string): string {
  return joined(reportLine(report, locale, names, fallbackModel).segments)
}

export function deskTexts(approvals: readonly ChairmanApproval[], s: Strings): string[] {
  const ids = (list: readonly ChairmanApproval[]): string => list.map(one => `#${one.id}`).join(' ')
  const pending = approvals.filter(one => one.status === 'pending')
  const committee = approvals.filter(one => one.status === 'review' && one.kind === 'committee')
  const hr = approvals.filter(one => one.status === 'review' && one.kind === 'hr')
  return [
    ...(pending.length > 0 ? [`${s.deskPending} ${ids(pending)}`] : []),
    ...(committee.length > 0
      ? [`${s.deskCommittee} ${committee.map(one => `#${one.id}${one.category !== undefined ? ` ${s.approvalCategories[one.category]}` : ''}`).join(' · ')}`]
      : []),
    ...(hr.length > 0 ? [`${s.deskHr} ${ids(hr)}`] : []),
  ]
}

function deskRows(ctx: Context, width: number): ChartRow[] {
  return deskTexts(ctx.approvals, ctx.s).map(text => plainRow(text, 'report', REPORT_STYLE, width))
}

function reportRows(ctx: Context, width: number): ChartRow[] {
  return latestReports(ctx.reports, MAX_REPORT_LINES).map(report => reportLine(report, ctx.locale, ctx.partnerNames, ctx.mainModel).row('report', width))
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

export type TitleStyle = { name: ChartStyle; rank: ChartStyle; open: string; close: string }

export const TITLE_STYLES: Readonly<Record<TitleKey | 'unset', TitleStyle>> = {
  associate: { name: { color: 'text' }, rank: {}, open: '[', close: ']' },
  'senior-associate': { name: { color: 'text' }, rank: { bold: true }, open: '[', close: ']' },
  manager: { name: { bold: true }, rank: { bold: true }, open: '[', close: ']' },
  'senior-manager': { name: { bold: true }, rank: { bold: true, color: 'suggestion' }, open: '[', close: ']' },
  director: { name: { bold: true }, rank: { bold: true, color: 'claude' }, open: '【', close: '】' },
  vp: { name: { bold: true, color: 'claude' }, rank: { bold: true, color: 'claude' }, open: '【', close: '】' },
  svp: { name: { color: 'permission' }, rank: { color: 'permission' }, open: '☆', close: '☆' },
  evp: { name: { bold: true, color: 'permission' }, rank: { bold: true, color: 'permission' }, open: '★', close: '★' },
  unset: { name: { bold: true, color: 'suggestion' }, rank: { bold: true, color: 'suggestion' }, open: '[', close: ']' },
}

export function titleStyleOf(key: TitleKey | undefined): TitleStyle {
  return TITLE_STYLES[key ?? 'unset']
}

export function rankBadge(rank: string, key: TitleKey | undefined): string {
  const style = titleStyleOf(key)
  return `${style.open}${rank}${style.close}`
}

function addPerson(line: Line, name: string | undefined, rank: string, years: string, key: TitleKey | undefined): Line {
  const style = titleStyleOf(key)
  if (name) line.add(name, style.name).add(' ')
  return line.add(rankBadge(rank, key), style.rank).add(` ${years}`)
}

function taskStyle(one: ChairmanEmployee, ctx: Context): ChartStyle {
  if (ctx.reportingIds.has(one.id)) return { bold: true }
  if (one.status === 'done') return { dim: true }
  return PLAIN
}

const INTERN_STYLE: ChartStyle = { dim: true }

const OVERLOAD_MARK = '🚨'

const OVERLOAD_STYLE: ChartStyle = { color: 'warning', bold: true }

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
  const key = titleKeyOf(one, ctx.mainModel)
  addPerson(line, one.name, one.rank, one.years, key)
  const position = ctx.positions.get(one.id)
  if (position !== undefined) line.add(' · ').add(positionLabel(position, one, ctx.s), { ...titleStyleOf(key).rank, bold: true })
  if ((one.reengaged ?? 0) > 0) line.add(' ').add(`↻${one.reengaged ?? 0}`, { color: 'suggestion' })
  if (isOverloaded(one)) line.add(' ').add(OVERLOAD_MARK, OVERLOAD_STYLE)
  return line
    .add(compact ? ' ' : '  ')
    .add(MARKS[one.status], MARK_STYLES[one.status])
    .add(` ${one.task}`, taskStyle(one, ctx))
}

function toneOf(one: ChairmanEmployee, ctx: Context): ChartTone {
  if (ctx.reportingIds.has(one.id)) return 'reporting'
  return one.status === 'fired' ? 'done' : one.status
}

function unitTone(unit: Unit): ChartTone {
  return unit.isReporting ? 'reporting' : 'dept'
}

type Item = { kind: 'employee'; one: ChairmanEmployee } | { kind: 'unit'; unit: Unit }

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

function itemsOf(unit: Unit): Item[] {
  return [
    ...arrange(unit.members, unit.interns).map(one => ({ kind: 'employee' as const, one })),
    ...unit.children.map(child => ({ kind: 'unit' as const, unit: child })),
  ]
}

function holderOf(unit: Unit, position: Position, ctx: Context): ChairmanEmployee | undefined {
  return unit.staff.find(one => ctx.positions.get(one.id) === position)
}

const OFFICE_STYLE: ChartStyle = { color: 'claude', bold: true }

function officeLabel(unit: Unit, ctx: Context): string {
  const head = holderOf(unit, 'officeHead', ctx)
  const label = `▸ ${unit.name}${head !== undefined ? ` · ${ctx.s.positions.officeHead} ${head.name ?? head.rank}` : ''}`
  return unit.isReporting ? `${REPORT_MARK} ${label}` : label
}

function bandLabel(unit: Unit, ctx: Context): string {
  const ceo = holderOf(unit, 'affiliateCeo', ctx)
  const label = `${AFFILIATE_ICON} ${unit.name}${ceo !== undefined ? ` · ${ctx.s.positions.affiliateCeo} ${ceo.name ?? ceo.rank}` : ''}`
  return unit.isReporting ? `${REPORT_MARK} ${label}` : label
}

function bandText(unit: Unit, ctx: Context, isLast = false): string {
  return isLast ? `╘═ ${bandLabel(unit, ctx)} ═╛` : `╞═ ${bandLabel(unit, ctx)} ═╡`
}

type Branches = { branch: (last: boolean) => string; stem: (last: boolean) => string; compact: boolean }

const WIDE_BRANCHES: Branches = { branch: last => (last ? '└ ' : '├ '), stem: last => (last ? '  ' : '│ '), compact: true }

const NARROW_BRANCHES: Branches = { branch: last => (last ? '└─ ' : '├─ '), stem: last => (last ? '    ' : '│   '), compact: false }

function itemRows(items: readonly Item[], base: () => Line, pre: string, branches: Branches, ctx: Context, width: number | undefined, rows: ChartRow[]): void {
  items.forEach((item, i) => {
    const isLast = i === items.length - 1
    const line = base().add(pre + branches.branch(isLast))
    if (item.kind === 'employee') {
      rows.push(addEmployee(line, item.one, branches.compact, ctx).row(toneOf(item.one, ctx), width))
      return
    }
    const unit = item.unit
    if (unit.kind === 'office') rows.push(line.add(officeLabel(unit, ctx), OFFICE_STYLE).row(unitTone(unit), width))
    else rows.push(line.add(teamSummary(unit, ctx.s), TEAM_STYLE).row(unitTone(unit), width))
    itemRows(itemsOf(unit), base, pre + branches.stem(isLast), branches, ctx, width, rows)
  })
}

type Chip = { unit: Unit; segments: ChartSegment[] }

const CHIP_DOTS = '┄┄┄'

function chipOf(unit: Unit, ctx: Context): Chip {
  const line = new Line().add(`${unit.icon ?? ''}${unit.staffKey !== undefined ? ctx.s.staffShort[unit.staffKey] : unit.name}`, TEAM_STYLE)
  for (const status of ['working', 'done', 'failed'] as const) {
    const n = countOf(unit.staff, status)
    if (n > 0) line.add(' ').add(`${MARKS[status]}${n}`, MARK_STYLES[status])
  }
  return { unit, segments: line.segments }
}

function chipsOf(staffUnits: readonly Unit[], ctx: Context): Chip[] {
  return staffUnits.filter(unit => unit.staff.length + unit.allInterns.length + unit.hired + unit.fired + unit.internsUsed > 0).map(unit => chipOf(unit, ctx))
}

function addChips(line: Line, chips: readonly Chip[]): Line {
  chips.forEach((chip, i) => {
    if (i > 0) line.add('  ')
    for (const segment of chip.segments) line.add(segment.text, segment)
  })
  return line
}

function chipsWidth(chips: readonly Chip[]): number {
  return displayWidth(joined(addChips(new Line(), chips).segments))
}

function splitChips(chips: readonly Chip[]): { left: Chip[]; right: Chip[] } {
  const half = Math.floor(chips.length / 2)
  return { left: chips.slice(0, half), right: chips.slice(half) }
}

function coordinatorOf(roots: readonly Unit[], ctx: Context): ChairmanEmployee | undefined {
  if (roots.filter(unit => unit.kind === 'affiliate').length < 2) return undefined
  for (const unit of roots) {
    const found = unit.staff.find(one => ctx.positions.get(one.id) === 'coordinator')
    if (found !== undefined) return found
  }
  return undefined
}

function coordinatorLine(one: ChairmanEmployee, ctx: Context): Line {
  const key = titleKeyOf(one, ctx.mainModel)
  const style = titleStyleOf(key)
  const line = new Line().add('┃ ').add(ctx.s.positions.coordinator, { ...style.rank, bold: true }).add(' ')
  if (one.name) line.add(one.name, style.name).add(' ')
  return line.add(rankBadge(one.rank, key), style.rank).add(' ┃')
}

type Top = { left: number; right: number; rows: (mark: number) => ChartRow[] }

type Extras = { coordinator?: ChairmanEmployee; chips: readonly Chip[] }

function ceoTop(ctx: Context, layout: Layout, extras: Extras, below: boolean): Top {
  const label = ceoLabelOf(ctx, layout.pad)
  const outer = displayWidth(label) + 2
  const mark = Math.floor(outer / 2)
  const coordinator = extras.coordinator === undefined ? undefined : coordinatorLine(extras.coordinator, ctx)
  const coordinatorWidth = coordinator === undefined ? 0 : displayWidth(joined(coordinator.segments))
  const coordinatorMark = Math.floor(coordinatorWidth / 2)
  const { left, right } = splitChips(extras.chips)
  const leftWidth = left.length > 0 ? chipsWidth(left) + CHIP_DOTS.length + 1 : 0
  const rightWidth = right.length > 0 ? chipsWidth(right) + CHIP_DOTS.length + 1 : 0
  return {
    left: Math.max(mark, coordinatorMark, leftWidth),
    right: Math.max(outer - mark, coordinatorWidth - coordinatorMark, extras.chips.length > 0 ? 1 + rightWidth : 0),
    rows: at => {
      const rows = ceoBox(label, ' '.repeat(at - mark), mark, layout, ctx.company)
      if (coordinator !== undefined) {
        const line = new Line().add(' '.repeat(at - coordinatorMark))
        for (const segment of coordinator.segments) line.add(segment.text, segment)
        rows.push(line.row('ceo'))
      }
      if (extras.chips.length > 0) {
        const line = new Line().add(' '.repeat(at - leftWidth))
        if (left.length > 0) addChips(line, left).add(` ${CHIP_DOTS}`)
        line.add(junction(true, below, left.length > 0, right.length > 0))
        if (right.length > 0) addChips(line.add(`${CHIP_DOTS} `), right)
        rows.push(line.row('line'))
      }
      return rows
    },
  }
}

type Group = { band?: Unit; divisions: readonly Unit[] }

function groupsOf(roots: readonly Unit[]): Group[] {
  const own = roots.filter(unit => unit.kind === 'division')
  const affiliates = roots.filter(unit => unit.kind === 'affiliate')
  return [...(own.length > 0 ? [{ divisions: own }] : []), ...affiliates.map(unit => ({ band: unit, divisions: unit.children }))]
}

type Box = { unit: Unit; label: string; inner: number; outer: number; left: number; center: number }

function stemLine(columns: readonly number[], length: number): Line {
  const line = new Line()
  for (let p = 0; p < length; p++) line.add(columns.includes(p) ? '│' : ' ')
  return line
}

function connectorText(up: number, downs: readonly number[], from = 0): string {
  const low = Math.min(up, ...downs)
  const high = Math.max(up, ...downs)
  const out: string[] = []
  for (let p = from; p <= high; p++) out.push(p < low ? ' ' : junction(p === up, downs.includes(p), p > low, p < high))
  return out.join('')
}

function wideRows(groups: readonly Group[], width: number, ctx: Context, layout: Layout, top: Top): ChartRow[] | undefined {
  const gap = layout.gap
  const laid = groups.map(group => {
    const boxes: Box[] = []
    let offset = 0
    for (const unit of group.divisions) {
      const label = padded(deptName(unit), layout.pad)
      const inner = displayWidth(label)
      boxes.push({ unit, label, inner, outer: inner + 2, left: offset, center: offset + Math.floor((inner + 2) / 2) })
      offset += inner + 2 + gap
    }
    const rowWidth = boxes.reduce((sum, box) => sum + box.outer, 0) + gap * Math.max(0, boxes.length - 1)
    const band = group.band === undefined ? undefined : bandText(group.band, ctx)
    const entry = boxes[0]?.center ?? 0
    return {
      boxes,
      band,
      entry,
      width: band === undefined ? rowWidth : Math.max(rowWidth, entry + displayWidth(band)),
      entries: band === undefined ? boxes.map(box => box.center) : [entry],
      offset: 0,
    }
  })
  let offset = 0
  for (const group of laid) {
    group.offset = offset
    offset += group.width + gap
  }
  const totalWidth = laid.reduce((sum, group) => sum + group.width, 0) + gap * Math.max(0, laid.length - 1)
  const entries = laid.flatMap(group => group.entries.map(one => one + group.offset))
  const first = entries[0] ?? 0
  const last = entries[entries.length - 1] ?? 0
  let ceoCenter = Math.round((first + last) / 2)
  const near = entries.find(c => Math.abs(c - ceoCenter) <= 1)
  if (near !== undefined) ceoCenter = near
  const shift = Math.max(0, top.left - ceoCenter)
  ceoCenter += shift
  for (const group of laid) group.offset += shift
  const canvas = Math.max(shift + totalWidth, ceoCenter + top.right)
  if (canvas > width) return undefined

  const rows: ChartRow[] = top.rows(ceoCenter)
  const downs = entries.map(one => one + shift)
  rows.push(plainRow(connectorText(ceoCenter, downs), 'line', PLAIN))

  const boxes = laid.flatMap(group => group.boxes.map(box => ({ ...box, left: box.left + group.offset, center: box.center + group.offset })))
  const centers = boxes.map(box => box.center)

  if (laid.some(group => group.band !== undefined)) {
    const bandLine = new Line()
    const linkLine = new Line()
    let bandAt = 0
    let linkAt = 0
    for (const group of laid) {
      const groupCenters = group.boxes.map(box => box.center + group.offset)
      if (group.band === undefined) {
        for (const c of groupCenters) {
          bandLine.add(' '.repeat(c - bandAt)).add('│')
          linkLine.add(' '.repeat(c - linkAt)).add('│')
          bandAt = c + 1
          linkAt = c + 1
        }
        continue
      }
      const entry = group.entry + group.offset
      bandLine.add(' '.repeat(entry - bandAt)).add(group.band, DEPT_STYLE)
      bandAt = entry + displayWidth(group.band)
      const link = connectorText(entry, groupCenters, entry)
      linkLine.add(' '.repeat(entry - linkAt)).add(link)
      linkAt = entry + link.length
    }
    rows.push(bandLine.row('dept'), linkLine.row('line'))
  }

  const boxRow = (draw: (box: Box) => string): ChartRow => {
    const line = new Line()
    let at = 0
    for (const box of boxes) {
      line.add(' '.repeat(box.left - at))
      line.add(draw(box), deptStyle())
      at = box.left + box.outer
    }
    return line.row('dept')
  }
  const blank = (box: Box): string => `│${' '.repeat(box.inner)}│`
  rows.push(boxRow(box => boxWithMark(box.inner, true, Math.floor(box.outer / 2), '┴')))
  if (layout.tall) rows.push(boxRow(blank))
  rows.push(boxRow(box => `│${box.label}│`))
  if (layout.tall) rows.push(boxRow(blank))
  rows.push(boxRow(box => boxWithMark(box.inner, false, Math.floor(box.outer / 2), '┬')))

  for (let d = boxes.length - 1; d >= 0; d--) {
    const unit = boxes[d]?.unit
    const center = centers[d]
    if (unit === undefined || center === undefined) continue
    const items = itemsOf(unit)
    const earlier = centers.slice(0, d)
    rows.push(
      stemLine(earlier, center)
        .add(`${items.length > 0 ? '│' : '└'} `)
        .add(deptSummary(unit, ctx.s), deptStyle())
        .row(unitTone(unit), width),
    )
    itemRows(items, () => stemLine(earlier, center), '', WIDE_BRANCHES, ctx, width, rows)
    if (layout.spaced && d > 0) rows.push(stemLine(earlier, (centers[d - 1] ?? 0) + 1).row('line'))
  }
  return rows
}

function staffOnlyRows(width: number, top: Top): ChartRow[] | undefined {
  if (top.left + top.right > width) return undefined
  return top.rows(top.left)
}

function ceoLine(ctx: Context): string {
  const title = companyTitle(ctx.company)
  return title === undefined ? ctx.s.ceoLabel : `${ctx.s.ceoLabel} · ${title}`
}

function narrowTopRows(width: number, ctx: Context, extras: Extras, below: boolean): ChartRow[] {
  const rows: ChartRow[] = [plainRow(ceoLine(ctx), 'ceo', CEO_STYLE, width)]
  if (extras.coordinator !== undefined) rows.push(coordinatorLine(extras.coordinator, ctx).row('ceo', width))
  if (extras.chips.length > 0) rows.push(addChips(new Line().add(below ? '├┄ ' : '└┄ '), extras.chips).row('line', width))
  return rows
}

function narrowRows(roots: readonly Unit[], width: number, ctx: Context, layout: Layout, extras: Extras): ChartRow[] {
  const rows = narrowTopRows(width, ctx, extras, true)
  const division = (unit: Unit, pre: string, isLast: boolean): void => {
    rows.push(
      new Line()
        .add(pre + (isLast ? '└─ ' : '├─ '))
        .add(deptSummary(unit, ctx.s), deptStyle())
        .row(unitTone(unit), width),
    )
    itemRows(itemsOf(unit), () => new Line(), pre + (isLast ? '    ' : '│   '), NARROW_BRANCHES, ctx, width, rows)
  }
  const tops = [...roots.filter(unit => unit.kind === 'division'), ...roots.filter(unit => unit.kind === 'affiliate')]
  tops.forEach((unit, t) => {
    const isLastTop = t === tops.length - 1
    if (unit.kind === 'division') division(unit, '', isLastTop)
    else {
      rows.push(plainRow(bandText(unit, ctx, isLastTop), unitTone(unit), DEPT_STYLE, width))
      unit.children.forEach((child, i) => division(child, isLastTop ? '    ' : '│   ', i === unit.children.length - 1))
    }
    if (layout.spaced && !isLastTop) rows.push(plainRow('│', 'line', PLAIN))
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

function bodyRows(roots: readonly Unit[], width: number, ctx: Context, layout: Layout, extras: Extras): ChartRow[] | undefined {
  const groups = groupsOf(roots)
  if (groups.length === 0) return extras.chips.length > 0 ? staffOnlyRows(width, ceoTop(ctx, layout, extras, false)) : emptyRows(width, ctx, layout)
  return wideRows(groups, width, ctx, layout, ceoTop(ctx, layout, extras, true))
}

function staffColumnRows(staffUnits: readonly Unit[], ctx: Context): ChartRow[] {
  const shown = staffUnits.filter(unit => unit.staff.length + unit.allInterns.length > 0)
  if (shown.length === 0) return []
  const rows: ChartRow[] = [plainRow(ctx.s.staffHeading, 'header', DEPT_STYLE)]
  shown.forEach((unit, p) => {
    if (p > 0) rows.push(plainRow('', 'line', PLAIN))
    const label = ` ${deptName(unit)} `
    const inner = displayWidth(label)
    rows.push(plainRow(boxWithMark(inner, true, undefined, ''), unitTone(unit), DEPT_STYLE))
    rows.push(plainRow(`│${label}│`, unitTone(unit), DEPT_STYLE))
    rows.push(plainRow(boxWithMark(inner, false, 1, '┬'), unitTone(unit), DEPT_STYLE))
    itemRows(itemsOf(unit), () => new Line(), ' ', WIDE_BRANCHES, ctx, undefined, rows)
  })
  return rows
}

function partnerHeading(ctx: Context, visible: readonly ChairmanEngagement[]): string {
  const contact = [...visible].sort((a, b) => b.seq - a.seq).find(one => one.contact !== undefined && one.contact !== '')?.contact
  return contact === undefined ? ctx.s.partnersHeading : `${ctx.s.partnersHeading} · ${ctx.s.partnerContact(contact)}`
}

const REVIEW_STYLE: ChartStyle = { color: 'warning', bold: true }

function partnerRows(ctx: Context): ChartRow[] {
  const visible = ctx.engagements.filter(one => one.status !== 'terminated')
  if (visible.length === 0) return []
  const order: string[] = []
  for (const one of visible) if (!order.includes(one.partner)) order.push(one.partner)
  const rows: ChartRow[] = [plainRow(partnerHeading(ctx, visible), 'header', PARTNER_STYLE)]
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
      if (one.department !== undefined) line.add(` ${ctx.s.orderedBy(shownPath(one.department))}`, { dim: true })
      if (one.review === 'pending' && one.status === 'delivered') line.add(' ').add(ctx.s.reviewPending, REVIEW_STYLE)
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

function divisionCount(roots: readonly Unit[]): number {
  return roots.reduce((sum, unit) => sum + (unit.kind === 'affiliate' ? unit.children.length : 1), 0)
}

function ourChartParts(
  office: ChairmanOffice,
  width: number,
  locale: Locale,
  options: ChartOptions = {},
): { head: ChartRow[]; body: ChartRow[]; staff: ChartRow[] } {
  const room = Math.max(8, Math.floor(width))
  const ctx = contextOf(office, locale)
  const roots = unitsOf(office, ctx)
  ctx.positions = assignPositions(office.staff, roots, ctx.mainModel)
  const lines = roots.filter(unit => unit.kind !== 'staff')
  const staffUnits = STAFF_KEYS.flatMap(key => roots.filter(unit => unit.kind === 'staff' && unit.staffKey === key))
  const coordinator = coordinatorOf(roots, ctx)
  const extras: Extras = { chips: chipsOf(staffUnits, ctx), ...(coordinator !== undefined ? { coordinator } : {}) }
  const staff = staffColumnRows(staffUnits, ctx)
  const head: ChartRow[] = [
    plainRow(headerRow(office, divisionCount(roots), ctx.s), 'header', HEADER_STYLE, room),
    ...deskRows(ctx, room),
    ...reportRows(ctx, room),
  ]
  const fits = (body: ChartRow[] | undefined): body is ChartRow[] =>
    body !== undefined && (options.rows === undefined || head.length + body.length <= options.rows)
  if (options.rows !== undefined) {
    const roomy = bodyRows(lines, room, ctx, ROOMY, extras)
    if (fits(roomy)) return { head, body: roomy, staff }
  }
  const compact = bodyRows(lines, room, ctx, COMPACT, extras)
  if (compact !== undefined) return { head, body: compact, staff }
  if (lines.length === 0) {
    if (extras.chips.length > 0) return { head, body: narrowTopRows(room, ctx, extras, false), staff }
    return {
      head,
      body: [plainRow(ceoLine(ctx), 'ceo', CEO_STYLE, room), plainRow(ctx.s.empty, 'empty', EMPTY_STYLE, room)],
      staff,
    }
  }
  if (options.rows !== undefined) {
    const spaced = narrowRows(lines, room, ctx, ROOMY, extras)
    if (fits(spaced)) return { head, body: spaced, staff }
  }
  return { head, body: narrowRows(lines, room, ctx, COMPACT, extras), staff }
}

export function renderChartParts(
  office: ChairmanOffice,
  width: number,
  locale: Locale,
  options: ChartOptions = {},
): { head: ChartRow[]; body: ChartRow[] } {
  const room = Math.max(8, Math.floor(width))
  const { head, body, staff } = ourChartParts(office, room, locale, options)
  return { head, body: besideOrBelow(besideOrBelow(body, staff, room), partnerRows(contextOf(office, locale)), room) }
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
