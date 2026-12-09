import { atom, read, update } from 'claude-code'
import type { CoreEngineInterface, Register, StateDollar, Timer } from 'claude-code'

import type {
  ChairmanApproval,
  ChairmanApprovalCategory,
  ChairmanCompany,
  ChairmanEmployee,
  ChairmanEngagement,
  ChairmanEngagementStatus,
  ChairmanOffice,
  ChairmanPaneView,
  ChairmanReport,
  ChairmanStatus,
} from '../types'
import { kitOf } from './avatar'
import type { AvatarKit, Mood } from './avatar'
import { elapsedText, memberView, teamView } from './drill'
import type { Drill, WorkAction, WorkEntry } from './drill'
import { EMPTY_LIFT, TICK_MS, advance, enqueue, isBusy, stepsOf, withdraw } from './lift'
import type { Lift, RideKind, Rider } from './lift'
import { LINGER_MS, leavers } from './shift'
import type { ShiftTrigger } from './shift'
import { floorOfMember, hiddenOf, planOf, renderTower } from './tower'
import type { Seg, TowerRow } from './tower'
import { towerText } from './tower-text'
import {
  deskTexts,
  designatedOf,
  effortLevelOf,
  isIntern,
  joinPath,
  latestReports,
  leaderOf,
  outranks,
  placeOf,
  parseDepartment,
  pickEffort,
  pickName,
  positionsOf,
  positionUnit,
  positionPath,
  companyTitle,
  renderChart,
  displayWidth,
  scopesOf,
  splitPath,
  staffKeyOfPlace,
  titleOf,
  titleText,
  TITLE_KEYS,
  topOf,
  inPath,
  coordinatedOf,
  resolveOffice,
  shownPath,
  yearsOf,
  isOverloaded,
  positionLabel,
  prefixOf,
  unitKeyOf,
} from './chart'
import type { ChartSegment, Place, StaffKey } from './chart'
import { LOCALES, OPTION_DEFAULT_LOCALE, chairmanSection, isFallbackDepartment, isLocale, localeFromName, reminderOf, resolveLocale, spawnAddendum, stringsOf } from './i18n'
import type { Locale, Position, SectionPartner } from './i18n'
import { CONFIRM_WORDS, DISBAND_VERBS, FIRE_VERBS, describeMember, isActive, matchFire, matchUnit, pathOf, withoutUnit } from './office'
import { detectPartnerCommand, findPartner, isEngageable, isGated, mentionsEngagement, partnerArgv, partnerInputError, partnerRegistry, reviewNote } from './partners'
import type { PartnerSpec } from './partners'
import { ALLOWED_TOOLS, APPROVAL_TOOL, BRIEF_TOOL, COMPANY_TOOL, PARTNER_TOOL } from './prompt'
import {
  APPROVAL_CATEGORIES,
  APPROVAL_KINDS,
  APPROVALS_WORDS,
  APPROVE_WORDS,
  BRIEF_AT,
  INTERN_CAP,
  PARALLEL_CAP,
  REJECT_WORDS,
  TEAM_CAP,
  VERDICTS,
  approvalIdOf,
  escalationOf,
  findReviewers,
  hasApproval,
  internsAreFull,
  isLongReport,
  issueTagOf,
  loopIsCapped,
  nextApprovalId,
  overloadNoteOf,
  parallelIsFull,
  riskyCategory,
  slugOfEscalation,
  teamIsFull,
  useApprovals,
  GATE_CATEGORIES,
  armApprovals,
  verdictProblem,
} from './governance'
import type { VerdictProblem } from './governance'

const PANE = 'chairman-office'
const PANE_ROWS = 400
const PANE_COLUMNS = 400
const MAX_STAFF = 60
const MAX_REPORTS = 5
const MAX_ENGAGEMENTS = 30
const MAX_OUTPUT = 60000
const BLINK_MS = 600
const INTERN_LINGER_MS = 5000
const ARGUMENT_HINT = '[on|off|status|auto|fire <target>|disband <target>|approve <id>|reject <id>|approvals|partners|demo|name <company>]'

const isOn = atom({ plugin: 'chairman', key: 'isOn' } as const, false)
const autoOn = atom({ plugin: 'chairman', key: 'autoOn' } as const, true)
const autoCycles = atom({ plugin: 'chairman', key: 'autoCycles' } as const, 0)
const docksPane = atom({ plugin: 'chairman', key: 'docksPane' } as const, false)
const beat = atom({ plugin: 'chairman', key: 'beat' } as const, 0)
const installedPartners = atom({ plugin: 'chairman', key: 'installedPartners' } as const, [] as string[])
const staff = atom({ plugin: 'chairman', key: 'staff' } as const, [] as ChairmanEmployee[], {
  shape: 'staff-2',
})
const legacyStaff = atom({ plugin: 'chairman', key: 'staff' } as const, [] as ChairmanEmployee[], {
  shape: 'staff-1',
})
const sessionModel = atom({ plugin: 'chairman', key: 'sessionModel' } as const, '')
const sessionEffort = atom({ plugin: 'chairman', key: 'sessionEffort' } as const, '')
const hired = atom({ plugin: 'chairman', key: 'hired' } as const, {} as Record<string, number>, {
  shape: 'hired-1',
})
const fired = atom({ plugin: 'chairman', key: 'fired' } as const, {} as Record<string, number>, {
  shape: 'fired-1',
})
const interns = atom({ plugin: 'chairman', key: 'interns' } as const, {} as Record<string, number>, {
  shape: 'interns-1',
})
const reports = atom({ plugin: 'chairman', key: 'reports' } as const, [] as ChairmanReport[], {
  shape: 'reports-1',
})
const company = atom({ plugin: 'chairman', key: 'company' } as const, {} as ChairmanCompany, {
  shape: 'company-1',
})
const folder = atom({ plugin: 'chairman', key: 'folder' } as const, '')
const engagements = atom({ plugin: 'chairman', key: 'engagements' } as const, [] as ChairmanEngagement[], {
  shape: 'engagements-2',
})
const legacyEngagements = atom({ plugin: 'chairman', key: 'engagements' } as const, [] as ChairmanEngagement[], {
  shape: 'engagements-1',
})
const approvals = atom({ plugin: 'chairman', key: 'approvals' } as const, [] as ChairmanApproval[], {
  shape: 'approvals-1',
})
const loops = atom({ plugin: 'chairman', key: 'loops' } as const, {} as Record<string, number>, {
  shape: 'loops-1',
})
const turnHires = atom({ plugin: 'chairman', key: 'turnHires' } as const, 0)
const briefed = atom({ plugin: 'chairman', key: 'briefed' } as const, false)
const overloadNoted = atom({ plugin: 'chairman', key: 'overloadNoted' } as const, [] as string[])

const offDuty = atom({ plugin: 'chairman', key: 'offDuty' } as const, [] as string[])
const lift = atom({ plugin: 'chairman', key: 'lift' } as const, EMPTY_LIFT as Lift)
const paneView = atom({ plugin: 'chairman', key: 'paneView' } as const, {} as ChairmanPaneView)
const workLog = atom({ plugin: 'chairman', key: 'workLog' } as const, {} as Record<string, WorkEntry>)
const workActions = atom({ plugin: 'chairman', key: 'workActions' } as const, {} as Record<string, WorkAction[]>)

type LocaleDollar = Pick<CoreEngineInterface, 'settings' | 'env'>
type ClockDollar = StateDollar & Pick<CoreEngineInterface, 'clock'>
type AgentDollar = StateDollar & Pick<CoreEngineInterface, 'agent'>
type Reply = { text: string; context?: string[]; isTextDisplayOnly?: true }

const PARTNER_WORDS: ReadonlySet<string> = new Set(['partners', '협력사', '協力会社', '合作伙伴'])
const DEMO_WORDS: ReadonlySet<string> = new Set(['demo', '데모', 'デモ', '演示'])
const USER_ORIGINS: ReadonlySet<string> = new Set(['composer', 'bridge', 'sdk', 'slack-ping'])
const CONTINUATION_ORIGINS: ReadonlySet<string> = new Set(['task-notification', 'scheduled-trigger', 'auto-continuation'])
const NAME_WORDS: ReadonlySet<string> = new Set(['name', '이름', '社名', '名称'])
const MODE_TOOLS: ReadonlySet<string> = new Set([PARTNER_TOOL, COMPANY_TOOL, APPROVAL_TOOL, BRIEF_TOOL])
const CHAIRMAN_ONLY = 'Only the Chairman (the main session) uses this tool. Put what you need in your report instead.'
const MODE_ONLY = 'Chairman mode is off, so this tool is unavailable. The user turns Chairman mode on with /chairman.'

let chosenLanguage: unknown = OPTION_DEFAULT_LOCALE
let maxCycles = 5
let gate: 'enforce' | 'prompt' = 'enforce'
let cycleArmed = false
let cachedLocale: Locale | undefined
let blinker: Timer | undefined
let registry: PartnerSpec[] = partnerRegistry({ templates: '', enabled: '' })
let avatarKit: AvatarKit = 'clawd'
let liftTimer: Timer | undefined
let liftReady = true
let motionOff = false
const lingers = new Map<string, Timer>()
const demoTimers: Timer[] = []
const inFlight = new Map<string, WorkAction>()
let scrollMax = 0
const running = new Map<string, () => unknown>()

export function cyclesOf(value: unknown): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 5
}

function partnerNames(themed: Readonly<Record<string, string>> = {}): Record<string, string> {
  return Object.fromEntries(
    registry.map(one => {
      const title = companyTitle(themed[one.id])
      return [one.id, title === undefined || title === one.displayName ? one.displayName : `${title} (${one.displayName})`]
    }),
  )
}

export function folderCompany(cwd: string, locale: Locale): string {
  const base = cwd.replace(/[\\/]+$/, '').split(/[\\/]/).pop() ?? ''
  const words = base.replace(/\.git$/i, '').split(/[-_\s.]+/).filter(Boolean)
  if (words.length === 0) return ''
  const title = words.map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
  return stringsOf(locale).companyDefault(title)
}

async function companyName($: StateDollar, locale: Locale): Promise<string | undefined> {
  const named = (await read($, company)).name
  if (named !== undefined && named.trim() !== '') return named
  const cwd = await read($, folder)
  const fallback = cwd === '' ? '' : folderCompany(cwd, locale)
  return fallback === '' ? undefined : fallback
}

async function detectLocale($: LocaleDollar): Promise<Locale> {
  if (isLocale(chosenLanguage)) return chosenLanguage
  let setting: unknown
  try {
    setting = await $.settings.read({ key: 'language' })
  } catch {}
  if (localeFromName(setting) !== undefined) return resolveLocale(chosenLanguage, { setting })
  const env: (string | undefined)[] = []
  try {
    env.push(await $.env.get('LC_ALL'), await $.env.get('LC_MESSAGES'), await $.env.get('LANG'))
  } catch {}
  return resolveLocale(chosenLanguage, { setting, env })
}

async function refresh($: LocaleDollar): Promise<Locale> {
  cachedLocale = await detectLocale($)
  return cachedLocale
}

async function localeOf($: LocaleDollar): Promise<Locale> {
  return cachedLocale ?? refresh($)
}

async function fallbackModel($: StateDollar): Promise<string | undefined> {
  const model = await read($, sessionModel)
  return model === '' ? undefined : model
}

async function refreshEffort($: StateDollar & LocaleDollar): Promise<string> {
  let found: unknown
  try {
    found = await $.env.get('CLAUDE_EFFORT')
  } catch {}
  if (effortLevelOf(found) === undefined) {
    try {
      found = await $.settings.read({ key: 'effortLevel' })
    } catch {}
  }
  const level = effortLevelOf(found)
  const cached = await read($, sessionEffort)
  if (level === undefined) return cached
  if (level !== cached) await update($, sessionEffort, () => level)
  return level
}

export function migrateEmployee(one: ChairmanEmployee, locale: Locale, fallback?: string): ChairmanEmployee {
  const { isLead, isHead, affiliate, division, office, team, ...rest } = one
  const position: Position | undefined = one.position ?? (isHead === true ? 'divisionHead' : isLead === true ? 'teamLead' : undefined)
  const titleKey = one.titleKey ?? titleOf(one.model, one.effort, fallback)
  const place = splitPath(one.department)
  const staffKey = staffKeyOfPlace(place)
  const staffPlace: Place | undefined = staffKey !== undefined ? { division: stringsOf(locale).staffNames[staffKey], ...(place.team !== undefined ? { team: place.team } : {}) } : undefined
  const department = staffPlace !== undefined ? joinPath(staffPlace) : one.department
  return {
    ...rest,
    department,
    ...placeFields(staffPlace ?? place),
    rank: titleText(titleKey, locale),
    ...(titleKey !== undefined ? { titleKey } : {}),
    ...(position !== undefined ? { position } : {}),
  }
}

async function carryOver($: StateDollar, locale: Locale): Promise<void> {
  if ((await read($, staff)).length > 0) return
  const old = await read($, legacyStaff)
  if (old.length === 0) return
  const fallback = await fallbackModel($)
  await update($, staff, () => old.map(one => migrateEmployee(one, locale, fallback)), { lasts: 'transcript' })
}

async function carryOverEngagements($: StateDollar): Promise<void> {
  if ((await read($, engagements)).length > 0) return
  const old = await read($, legacyEngagements)
  if (old.length === 0) return
  await update($, engagements, () => old.map(one => ({ ...one })), { lasts: 'transcript' })
}

function placeFields(place: Place): Pick<ChairmanEmployee, 'affiliate' | 'division' | 'office' | 'team'> {
  return {
    ...(place.affiliate !== undefined ? { affiliate: place.affiliate } : {}),
    division: place.division,
    ...(place.office !== undefined ? { office: place.office } : {}),
    ...(place.team !== undefined ? { team: place.team } : {}),
  }
}

function staffKeyOfMember(one: ChairmanEmployee): StaffKey | undefined {
  return staffKeyOfPlace(placeOf(one))
}

async function staffPath($: StateDollar, key: StaffKey, locale: Locale): Promise<string> {
  const member = (await read($, staff)).find(one => isActive(one) && staffKeyOfMember(one) === key)
  if (member !== undefined) return member.department
  const counted = Object.keys(await read($, hired)).find(path => staffKeyOfPlace(splitPath(path)) === key)
  return counted ?? stringsOf(locale).staffNames[key]
}

async function clearReviews($: StateDollar, text: string): Promise<void> {
  const list = await read($, engagements)
  const hits = new Set(list.filter(one => one.review === 'pending' && mentionsEngagement(text, one.seq, one.partner)).map(one => one.id))
  if (hits.size === 0) return
  await update($, engagements, items => items.map(one => (hits.has(one.id) ? { ...one, review: 'done' as const } : one)), { lasts: 'transcript' })
}

async function officeOf($: StateDollar, locale: Locale): Promise<ChairmanOffice> {
  const list = await read($, staff)
  const fallback = await fallbackModel($)
  return {
    isOn: await read($, isOn),
    isAuto: await read($, autoOn),
    staff: list.map(one => ({ ...one, rank: titleText(one.titleKey ?? titleOf(one.model, one.effort, fallback), locale), years: yearsOf(one.effort, locale) })),
    hired: await read($, hired),
    fired: await read($, fired),
    interns: await read($, interns),
    reports: await read($, reports),
    engagements: await read($, engagements),
    partnerNames: partnerNames((await read($, company)).partners),
    approvals: await read($, approvals),
    ...(fallback !== undefined ? { mainModel: fallback } : {}),
    ...(await companyName($, locale).then(name => (name === undefined ? {} : { company: name }))),
  }
}

async function availablePartners($: StateDollar): Promise<SectionPartner[]> {
  const installed = new Set(await read($, installedPartners))
  return registry
    .filter(one => isEngageable(one, installed))
    .map(one => ({ id: one.id, displayName: one.displayName, vendor: one.vendor }))
}

async function sectionOf($: StateDollar, locale: Locale): Promise<string> {
  return chairmanSection(locale, await read($, autoOn), await availablePartners($), maxCycles)
}

async function detectPartners($: StateDollar & Pick<CoreEngineInterface, 'process'>): Promise<void> {
  const found: string[] = []
  await Promise.all(
    registry.map(async one => {
      try {
        const ran = await $.process.run(['which', one.bin], { timeoutMs: 3000 })
        if (ran.exitCode === 0 && ran.stdout.trim() !== '') found.push(one.id)
      } catch {}
    }),
  )
  await update($, installedPartners, () => registry.map(one => one.id).filter(id => found.includes(id)))
}

function offerTools($: Pick<CoreEngineInterface, 'ui'>): void {
  try {
    $.ui.invalidate('tool.offer')
  } catch {}
}

function setStatus(list: ChairmanEmployee[], match: (one: ChairmanEmployee) => boolean, status: ChairmanStatus, agentId?: string): ChairmanEmployee[] {
  return list.map(one =>
    match(one) && one.status !== 'fired' ? { ...one, status, ...(agentId !== undefined ? { agentId } : {}) } : one,
  )
}

function statusOfResult(result: unknown): 'working' | 'done' {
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

function textProps(segment: ChartSegment, phase: boolean): { color?: string; dimColor?: boolean; bold?: boolean } {
  const dim = segment.dim === true || (segment.blink === true && !phase)
  return {
    ...(segment.color !== undefined ? { color: segment.color } : {}),
    ...(dim ? { dimColor: true } : {}),
    ...(segment.bold === true ? { bold: true } : {}),
  }
}

async function isInternLoop($: StateDollar, agentId: string): Promise<boolean> {
  return (await read($, staff)).some(one => one.agentId === agentId && isIntern(one))
}

function leadsUnit(list: readonly ChairmanEmployee[], one: ChairmanEmployee, inheritModel?: string): boolean {
  if (designatedOf(one) !== undefined) return true
  return scopesOf(placeOf(one)).some(scope => leaderOf(list, scope, inheritModel)?.id === one.id)
}

async function isNonLead($: StateDollar, agentId: string): Promise<boolean> {
  const list = await read($, staff)
  const caller = list.find(one => one.agentId === agentId && isActive(one) && !isIntern(one))
  return caller !== undefined && caller.canHire !== true && !leadsUnit(list, caller, await fallbackModel($))
}

type Addendum = { text: string; canHire: boolean }

async function addendumOf($: StateDollar, id: string, locale: Locale): Promise<Addendum | undefined> {
  const list = await read($, staff)
  const one = list.find(member => member.id === id)
  if (one === undefined || one.status === 'fired') return undefined
  if (isIntern(one)) return { text: spawnAddendum(locale), canHire: false }
  const s = stringsOf(locale)
  const inheritModel = await fallbackModel($)
  const places = list.filter(member => isActive(member) && member.id !== one.id).map(placeOf)
  const office = {
    staff: list,
    hired: await read($, hired),
    fired: await read($, fired),
    interns: await read($, interns),
    ...(inheritModel !== undefined ? { mainModel: inheritModel } : {}),
  }
  const position = positionsOf(office).get(one.id)
  if (position === 'coordinator') {
    const known = [...list.filter(isActive).map(placeOf), ...Object.keys(office.hired).map(splitPath)]
    const affiliates = [...new Set(known.flatMap(place => (place.affiliate !== undefined ? [`@${place.affiliate}`] : [])))]
    const of = coordinatedOf(await companyName($, locale), affiliates)
    return { text: spawnAddendum(locale, { unit: positionUnit(position, one), position, ...(of !== undefined ? { of } : {}) }), canHire: true }
  }
  if (position !== undefined) {
    const raw = positionPath(position, one)
    const unit = prefixOf(raw, places)
    const label = positionLabel(position, one, s)
    return {
      text: spawnAddendum(locale, {
        unit,
        position,
        ...(unit !== shownPath(raw) ? { of: shownPath(raw) } : {}),
        ...(label !== s.positions[position] ? { label } : {}),
      }),
      canHire: true,
    }
  }
  if (isFallbackDepartment(one.department) || !leadsUnit(list, one, inheritModel)) return { text: spawnAddendum(locale), canHire: false }
  return { text: spawnAddendum(locale, { unit: prefixOf(pathOf(one), places), solo: true }), canHire: true }
}

async function definedEffort($: AgentDollar, agentId: string): Promise<string | undefined> {
  try {
    const found = (await $.agent.list()).find(one => one.id === agentId)
    return effortLevelOf(found?.effort)
  } catch {
    return undefined
  }
}

async function nameCompany($: StateDollar, input: { name?: unknown; tagline?: unknown; partners?: unknown }): Promise<string> {
  const now = await read($, company)
  const wanted = companyTitle(typeof input.name === 'string' ? input.name : undefined)
  const themed: Record<string, string> = { ...(now.partners ?? {}) }
  if (input.partners !== null && typeof input.partners === 'object') {
    for (const [key, value] of Object.entries(input.partners as Record<string, unknown>)) {
      const spec = findPartner(registry, key)
      const title = companyTitle(typeof value === 'string' ? value.replace(/\s*\([^)]*\)\s*$/, '') : undefined)
      if (spec !== undefined && title !== undefined) themed[spec.id] = title
    }
  }
  const keepsUser = now.byUser === true && now.name !== undefined
  const tagline = typeof input.tagline === 'string' && input.tagline.trim() !== '' ? input.tagline.trim() : now.tagline
  const next: ChairmanCompany = {
    ...now,
    partners: themed,
    ...(keepsUser || wanted === undefined ? {} : { name: wanted }),
    ...(tagline !== undefined ? { tagline } : {}),
  }
  await update($, company, () => next, { lasts: 'transcript' })
  const names = partnerNames(themed)
  const partnerList = Object.keys(themed).map(id => names[id] ?? id)
  return [
    keepsUser
      ? `Kept the user's company name "${now.name ?? ''}"; the user set it with /chairman name.`
      : `Company name: ${next.name ?? '(unchanged)'}${next.tagline !== undefined ? ` (${next.tagline})` : ''}.`,
    ...(partnerList.length > 0 ? [`Partners: ${partnerList.join(', ')}.`] : []),
  ].join(' ')
}

export function partnerAnswer(spec: PartnerSpec, ok: boolean, code: number | null, out: string, err: string): string {
  const body = (out.trim() || err.trim() || '(no output)').slice(-MAX_OUTPUT)
  const head = ok ? `${spec.displayName} (${spec.id}) delivered, exit 0:` : `${spec.displayName} (${spec.id}) failed, exit ${String(code)}:`
  return `${head}\n${body}`
}

function nextSeq(list: readonly { seq: number }[]): number {
  return list.reduce((max, one) => Math.max(max, one.seq), 0) + 1
}

function usedNames(list: readonly ChairmanEmployee[]): Set<string> {
  return new Set(list.filter(isActive).flatMap(one => (one.name !== undefined ? [one.name] : [])))
}

async function pushReport($: StateDollar, report: Omit<ChairmanReport, 'seq'>): Promise<void> {
  await update(
    $,
    reports,
    list => [{ ...report, seq: nextSeq(list) }, ...list.filter(other => other.id !== report.id)].slice(0, MAX_REPORTS),
    { lasts: 'transcript' },
  )
}

async function addReport($: TowerDollar, id: string, status: 'done' | 'failed'): Promise<void> {
  const one = (await read($, staff)).find(member => member.id === id)
  if (one === undefined || one.status === 'fired' || isIntern(one)) return
  await pushReport($, {
    id,
    department: one.department,
    task: one.task,
    status,
    ...(one.titleKey !== undefined ? { titleKey: one.titleKey } : {}),
    ...(one.name !== undefined ? { name: one.name } : {}),
    ...(one.model !== undefined ? { model: one.model } : {}),
    ...(one.effort !== undefined ? { effort: one.effort } : {}),
  })
  await finished($, id, status)
}

async function anyWorking($: StateDollar): Promise<boolean> {
  if (!(await read($, isOn))) return false
  if ((await read($, staff)).some(one => one.status === 'working')) return true
  return (await read($, engagements)).some(one => one.status === 'working')
}

async function stopBlink($: StateDollar): Promise<void> {
  blinker?.cancel()
  blinker = undefined
  if ((await read($, beat)) !== 0) await update($, beat, () => 0)
}

async function tick($: ClockDollar): Promise<void> {
  try {
    if (!(await anyWorking($))) return await stopBlink($)
    await update($, beat, n => n + 1)
  } catch {}
}

async function ensureBlink($: ClockDollar): Promise<void> {
  if (blinker !== undefined || !(await anyWorking($)) || blinker !== undefined) return
  try {
    blinker = $.clock.every(BLINK_MS, () => void tick($))
  } catch {
    blinker = undefined
  }
}

async function removeIntern($: StateDollar, id: string): Promise<void> {
  try {
    await update($, staff, list => list.filter(one => !(one.id === id && isIntern(one) && one.status !== 'working')), { lasts: 'transcript' })
  } catch {}
}

function lingerIntern($: ClockDollar, id: string): void {
  try {
    $.clock.after(INTERN_LINGER_MS, () => void removeIntern($, id))
  } catch {
    void removeIntern($, id)
  }
}

async function pruneInterns($: StateDollar): Promise<void> {
  const list = await read($, staff)
  if (list.some(one => isIntern(one) && (one.status === 'done' || one.status === 'failed'))) {
    await update($, staff, items => items.filter(one => !(isIntern(one) && (one.status === 'done' || one.status === 'failed'))), { lasts: 'transcript' })
  }
}

async function openPane($: Pick<CoreEngineInterface, 'ui'>, locale: Locale, full: boolean): Promise<void> {
  await $.ui.open({
    id: PANE,
    title: stringsOf(locale).paneTitle,
    rows: PANE_ROWS,
    columns: PANE_COLUMNS,
    ...(full ? { placement: 'full' as const } : {}),
  })
}

async function setEngagement($: StateDollar, id: string, status: ChairmanEngagementStatus): Promise<void> {
  await update(
    $,
    engagements,
    list => list.map(one => (one.id === id && one.status !== 'terminated' ? { ...one, status, ...(status === 'delivered' ? { review: 'pending' as const } : {}) } : one)),
    { lasts: 'transcript' },
  )
}

async function addEngagement($: StateDollar, engagement: Omit<ChairmanEngagement, 'seq'>): Promise<void> {
  await update(
    $,
    engagements,
    list => [...list.filter(one => one.id !== engagement.id), { ...engagement, seq: nextSeq(list) }].slice(-MAX_ENGAGEMENTS),
    { lasts: 'transcript' },
  )
}

async function finishEngagement($: StateDollar, id: string, ok: boolean): Promise<void> {
  const one = (await read($, engagements)).find(item => item.id === id)
  if (one === undefined || one.status === 'terminated') return
  await setEngagement($, id, ok ? 'delivered' : 'failed')
  await pushReport($, {
    id,
    partner: one.partner,
    department: one.department ?? '',
    task: one.task,
    status: ok ? 'done' : 'failed',
  })
}

async function stopMember($: AgentDollar, one: ChairmanEmployee): Promise<'idle' | 'stopped' | 'pending'> {
  if (one.status !== 'working') return 'idle'
  if (one.demo === true) return 'stopped'
  if (one.agentId === undefined) return 'pending'
  try {
    const ran = await $.agent.call({ tool: 'TaskStop', input: { task_id: one.agentId } })
    return ran.deny === undefined && ran.isError !== true ? 'stopped' : 'pending'
  } catch {
    return 'pending'
  }
}

function stopNote(who: readonly ChairmanEmployee[], pending: readonly ChairmanEmployee[]): string {
  const names = who.map(describeMember).join('; ')
  const stops = pending.map(one =>
    one.agentId !== undefined ? `TaskStop with task_id "${one.agentId}" (${describeMember(one)})` : `the agent working on "${one.task}"`,
  )
  return [
    `The user fired these employees: ${names}. Do not wait for their reports or assign them more work.`,
    ...(stops.length > 0 ? [`They may still be running. Stop them now: ${stops.join('; ')}.`] : []),
  ].join(' ')
}

function withInterns(list: readonly ChairmanEmployee[], members: readonly ChairmanEmployee[]): ChairmanEmployee[] {
  const ids = new Set(members.map(one => one.id))
  const extra = list.filter(one => isActive(one) && isIntern(one) && one.parentId !== undefined && ids.has(one.parentId) && !ids.has(one.id))
  return [...members, ...extra]
}

async function dismiss($: AgentDollar, members: readonly ChairmanEmployee[]): Promise<{ stopped: number; pending: ChairmanEmployee[] }> {
  const pending: ChairmanEmployee[] = []
  let stopped = 0
  for (const one of members) {
    const outcome = await stopMember($, one)
    if (outcome === 'stopped') stopped++
    if (outcome === 'pending') pending.push(one)
  }
  const gone = new Set(members.map(one => one.id))
  const waiting = new Set(pending.map(one => one.id))
  await update(
    $,
    staff,
    list => list.flatMap(one => (!gone.has(one.id) ? [one] : waiting.has(one.id) ? [{ ...one, status: 'fired' as const }] : [])),
    { lasts: 'transcript' },
  )
  await update($, reports, list => list.filter(one => !gone.has(one.id)), { lasts: 'transcript' })
  return { stopped, pending }
}

async function terminatePartner($: StateDollar, spec: PartnerSpec, remove: boolean): Promise<number> {
  const list = await read($, engagements)
  const active = list.filter(one => one.partner === spec.id && (one.status === 'working' || one.status === 'contracted'))
  for (const one of active) {
    try {
      running.get(one.id)?.()
    } catch {}
    running.delete(one.id)
  }
  const ids = new Set(active.map(one => one.id))
  await update(
    $,
    engagements,
    items =>
      remove
        ? items.filter(one => one.partner !== spec.id)
        : items.map(one => (ids.has(one.id) ? { ...one, status: 'terminated' as const } : one)),
    { lasts: 'transcript' },
  )
  if (remove) await update($, reports, items => items.filter(one => one.partner !== spec.id), { lasts: 'transcript' })
  return remove ? list.filter(one => one.partner === spec.id).length : active.length
}

async function fireCommand($: AgentDollar & TowerDollar, locale: Locale, verb: string, words: readonly string[]): Promise<Reply> {
  const s = stringsOf(locale)
  const confirmed = words.some(word => CONFIRM_WORDS.has(word.toLowerCase()))
  const target = words.filter(word => !CONFIRM_WORDS.has(word.toLowerCase())).join(' ')
  if (target === '') return { text: s.usage, isTextDisplayOnly: true }
  const list = await read($, staff)
  const match = matchFire(list, target)
  const spec = findPartner(registry, target)
  if (match.kind === 'none' && spec !== undefined) {
    const active = (await read($, engagements)).filter(one => one.partner === spec.id && (one.status === 'working' || one.status === 'contracted'))
    if (active.length > 0 && !confirmed) {
      return { text: s.partnerFireConfirm(spec.displayName, active.length, `/chairman ${verb} ${target} ${s.confirmWord}`), isTextDisplayOnly: true }
    }
    const n = await terminatePartner($, spec, false)
    return { text: s.partnerFired(spec.displayName, n), isTextDisplayOnly: true }
  }
  if (match.kind === 'ambiguous') {
    return { text: s.fireAmbiguous(target, match.members.map(one => `- ${describeMember(one)}`).join('\n')), isTextDisplayOnly: true }
  }
  if (match.kind === 'none' || match.members.length === 0) return { text: s.fireNone(target), isTextDisplayOnly: true }
  const members = withInterns(list, match.members)
  const working = members.filter(one => one.status === 'working').length
  if ((match.isUnit === true || match.members.length > 1) && !confirmed) {
    const regular = members.filter(one => !isIntern(one)).length
    return { text: s.fireConfirm(target, regular, working, `/chairman ${verb} ${target} ${s.confirmWord}`), isTextDisplayOnly: true }
  }
  await farewell($, members)
  const { stopped, pending } = await dismiss($, members)
  await update(
    $,
    fired,
    counts => {
      const next = { ...counts }
      for (const one of members) if (one.demo !== true && !isIntern(one)) next[pathOf(one)] = (next[pathOf(one)] ?? 0) + 1
      return next
    },
    { lasts: 'transcript' },
  )
  const who = members.map(one => one.name ?? one.task).join(', ')
  return {
    text: s.firedReply(who, members.length, stopped, pending.length),
    context: [stopNote(members, pending)],
  }
}

async function disbandCommand($: AgentDollar & TowerDollar, locale: Locale, verb: string, words: readonly string[]): Promise<Reply> {
  const s = stringsOf(locale)
  const confirmed = words.some(word => CONFIRM_WORDS.has(word.toLowerCase()))
  const target = words.filter(word => !CONFIRM_WORDS.has(word.toLowerCase())).join(' ')
  const list = await read($, staff)
  const counts = [await read($, hired), await read($, fired), await read($, interns)]
  const unit = matchUnit(list, counts, target)
  const spec = findPartner(registry, target)
  if (unit.kind === 'none' && spec !== undefined) {
    const active = (await read($, engagements)).filter(one => one.partner === spec.id && (one.status === 'working' || one.status === 'contracted'))
    if (active.length > 0 && !confirmed) {
      return { text: s.partnerDisbandConfirm(spec.displayName, active.length, `/chairman ${verb} ${target} ${s.confirmWord}`), isTextDisplayOnly: true }
    }
    const n = await terminatePartner($, spec, true)
    return { text: s.partnerDisbanded(spec.displayName, n), isTextDisplayOnly: true }
  }
  if (unit.kind === 'none') return { text: s.disbandNone(target), isTextDisplayOnly: true }
  const members = withInterns(list, unit.members)
  const regular = members.filter(one => !isIntern(one))
  const working = members.filter(one => one.status === 'working').length
  const shown = shownPath(unit.path)
  if ((working > 0 || unit.isDivision) && !confirmed) {
    const again = matchUnit(list, counts, shown)
    const typed = again.kind === 'unit' && again.path === unit.path ? shown : unit.path
    return {
      text: s.disbandConfirm(shown, regular.length, working, `/chairman ${verb} ${typed} ${s.confirmWord}`),
      isTextDisplayOnly: true,
    }
  }
  await farewell($, members)
  const { stopped, pending } = await dismiss($, members)
  await update($, hired, counts => withoutUnit(counts, unit.path), { lasts: 'transcript' })
  await update($, fired, counts => withoutUnit(counts, unit.path), { lasts: 'transcript' })
  await update($, interns, counts => withoutUnit(counts, unit.path), { lasts: 'transcript' })
  await update(
    $,
    reports,
    items => items.filter(one => one.partner !== undefined || !inPath(joinPath(splitPath(one.department)), unit.path)),
    { lasts: 'transcript' },
  )
  const reply: Reply = { text: s.disbandReply(shown, regular.length, stopped) }
  return members.length > 0 ? { ...reply, context: [stopNote(members, pending)] } : { ...reply, isTextDisplayOnly: true }
}

function partnersReply(locale: Locale, installed: ReadonlySet<string>): Reply {
  const s = stringsOf(locale)
  const state = (one: PartnerSpec): string =>
    isEngageable(one, installed)
      ? s.partnerAvailable
      : isGated(one)
        ? `${installed.has(one.id) ? '' : `${s.partnerMissing}; `}${s.partnerGated(one.unsafeReason ?? 'auto-approves')}`
        : installed.has(one.id)
          ? s.partnerNeedsConfig
          : `${s.partnerMissing}${one.install !== undefined ? ` (${one.install})` : ''}`
  const score = (one: PartnerSpec): number => (isEngageable(one, installed) ? 2 : installed.has(one.id) ? 1 : 0)
  const sorted = [...registry].sort((a, b) => score(b) - score(a))
  const lines = sorted.map(one => `${isEngageable(one, installed) ? '🤝' : '·'} ${one.displayName} (${one.id}, ${one.bin}): ${state(one)}`)
  return { text: [s.partnersTitle, ...lines].join('\n'), isTextDisplayOnly: true }
}

function stopDemoTimers(): void {
  for (const timer of demoTimers) timer.cancel()
  demoTimers.length = 0
}

async function clearDemo($: StateDollar): Promise<void> {
  stopDemoTimers()
  const ids = new Set((await read($, staff)).filter(one => one.demo === true).map(one => one.id))
  if (ids.size > 0) {
    for (const id of ids) {
      lingers.get(id)?.cancel()
      lingers.delete(id)
      inFlight.delete(id)
    }
    await update($, offDuty, list => list.filter(id => !ids.has(id)), { lasts: 'transcript' })
    await update($, lift, state => {
      let next = state
      for (const id of ids) next = withdraw(next, id, ['report', 'in', 'out', 'fired']).lift
      return next.trip !== undefined && ids.has(next.trip.ride.rider.id) ? { tick: next.tick, car: next.car, seq: next.seq, queue: next.queue } : next
    })
    const drop = <T,>(record: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(record).filter(([id]) => !ids.has(id)))
    await update($, workLog, drop)
    await update($, workActions, drop)
  }
  await update($, staff, list => list.filter(one => one.demo !== true), { lasts: 'transcript' })
  await update($, reports, list => list.filter(one => one.demo !== true), { lasts: 'transcript' })
  await update($, engagements, list => list.filter(one => one.demo !== true), { lasts: 'transcript' })
}

async function seedDemo($: TowerDollar, locale: Locale): Promise<void> {
  const s = stringsOf(locale)
  const div = s.divisionExample
  const d = s.departments
  const back = `${div.division}/${div.teams[0]}`
  const front = `${div.division}/${div.teams[1]}`
  const plan: readonly [string, string | undefined, string, ChairmanStatus, boolean][] = [
    [back, 'opus', 'high', 'working', false],
    [back, 'sonnet', 'medium', 'done', false],
    [front, 'fable', 'max', 'working', true],
    [front, 'haiku', 'low', 'failed', false],
    [d.qa, 'sonnet', 'low', 'working', false],
    [d.qa, undefined, 'medium', 'done', false],
    [d.research, 'opus', 'xhigh', 'done', false],
    [d.research, 'haiku', 'low', 'working', false],
  ]
  await clearDemo($)
  await update(
    $,
    staff,
    list => {
      const used = usedNames(list)
      const demo = plan.map(([path, model, effort, status, isScout], i): ChairmanEmployee => {
        const id = `demo-${i + 1}`
        const name = pickName(id, used, s.names)
        used.add(name)
        const titleKey = titleOf(model, effort)
        return {
          id,
          name,
          department: path,
          ...placeFields(splitPath(path)),
          task: s.demo.tasks[i] ?? '',
          rank: titleText(titleKey, locale),
          years: yearsOf(effort, locale),
          ...(titleKey !== undefined ? { titleKey } : {}),
          effort,
          status,
          demo: true,
          ...(model !== undefined ? { model } : {}),
          ...(isScout ? { isScout: true } : {}),
        }
      })
      return [...list, ...demo].slice(-MAX_STAFF)
    },
    { lasts: 'transcript' },
  )
  const reporter = (await read($, staff)).find(one => one.id === 'demo-6')
  if (reporter !== undefined) {
    await pushReport($, {
      id: reporter.id,
      department: reporter.department,
      task: reporter.task,
      status: 'done',
      effort: reporter.effort ?? 'medium',
      demo: true,
      ...(reporter.name !== undefined ? { name: reporter.name } : {}),
      ...(reporter.titleKey !== undefined ? { titleKey: reporter.titleKey } : {}),
    })
  }
  await addEngagement($, { id: 'demo-partner-1', partner: 'codex', department: d.qa, task: s.demo.partnerTask, status: 'working', demo: true })
  await update($, isOn, () => true, { lasts: 'transcript' })
  await ensureBlink($)
  scheduleDemo($)
}

const DEMO_REPORT_MS = 1500
const DEMO_LEAVE_MS = 8000
const DEMO_REPORTER = 'demo-1'
const DEMO_LEAVER = 'demo-2'

function scheduleDemo($: TowerDollar): void {
  stopDemoTimers()
  try {
    demoTimers.push($.clock.after(DEMO_REPORT_MS, () => void demoReport($)))
    demoTimers.push($.clock.after(DEMO_LEAVE_MS, () => void demoLeave($)))
  } catch {
    stopDemoTimers()
  }
}

async function demoMember($: StateDollar, id: string): Promise<ChairmanEmployee | undefined> {
  if (!(await read($, isOn))) return undefined
  return (await read($, staff)).find(one => one.id === id && one.demo === true)
}

async function demoReport($: TowerDollar): Promise<void> {
  try {
    const one = await demoMember($, DEMO_REPORTER)
    if (one === undefined || one.status !== 'working') return
    await update($, staff, list => list.map(member => (member.id === one.id ? { ...member, status: 'done' as const } : member)), { lasts: 'transcript' })
    await pushReport($, {
      id: one.id,
      department: one.department,
      task: one.task,
      status: 'done',
      effort: one.effort ?? 'medium',
      demo: true,
      ...(one.name !== undefined ? { name: one.name } : {}),
      ...(one.titleKey !== undefined ? { titleKey: one.titleKey } : {}),
      ...(one.model !== undefined ? { model: one.model } : {}),
    })
    await finished($, one.id, 'done')
  } catch {}
}

async function demoLeave($: TowerDollar): Promise<void> {
  try {
    const one = await demoMember($, DEMO_LEAVER)
    if (one === undefined || one.status !== 'done' || (await read($, offDuty)).includes(one.id)) return
    lingers.get(one.id)?.cancel()
    lingers.delete(one.id)
    await update($, offDuty, now => [...new Set([...now, one.id])], { lasts: 'transcript' })
    await ride($, 'out', riderOf(one, 'done'))
  } catch {}
}

type TowerDollar = ClockDollar & LocaleDollar & Pick<CoreEngineInterface, 'session'>

async function nowOf($: Pick<CoreEngineInterface, 'clock'>): Promise<number | undefined> {
  try {
    return await $.clock.now()
  } catch {
    return undefined
  }
}

async function logWork($: StateDollar, id: string, change: (entry: WorkEntry) => WorkEntry): Promise<void> {
  await update($, workLog, log => ({ ...log, [id]: change(log[id] ?? {}) }))
}

async function clockIn($: ClockDollar, id: string): Promise<void> {
  const now = await nowOf($)
  await logWork($, id, () => (now !== undefined ? { start: now, actions: [] } : { actions: [] }))
}

function riderOf(one: ChairmanEmployee, mood: Mood): Rider {
  return { id: one.id, name: one.name ?? '', rank: one.rank, mood, path: one.department, ...(one.titleKey !== undefined ? { titleKey: one.titleKey } : {}) }
}

async function refreshMotion($: Pick<CoreEngineInterface, 'settings'>): Promise<void> {
  try {
    motionOff = (await $.settings.read({ key: 'prefersReducedMotion' })) === true
  } catch {}
}

async function animates($: Pick<CoreEngineInterface, 'session'>): Promise<boolean> {
  if (!liftReady || motionOff) return false
  try {
    if ((await $.session.info()).isScreenReader === true) return false
  } catch {}
  return true
}

async function liftPlan($: StateDollar & LocaleDollar, state: Lift) {
  const locale = await localeOf($)
  return planOf(await officeOf($, locale), hiddenOf(new Set(await read($, offDuty)), state), locale)
}

function stopLift(): void {
  liftTimer?.cancel()
  liftTimer = undefined
}

async function stepLift($: TowerDollar): Promise<void> {
  try {
    const state = await read($, lift)
    if (!isBusy(state)) return stopLift()
    const trip = state.trip
    const starts = trip === undefined || state.tick + 1 - trip.start >= stepsOf(trip).length
    const plan = starts && state.queue.length > 0 ? await liftPlan($, state) : undefined
    const next = advance(state, plan?.top ?? trip?.top ?? 1, rider => (plan === undefined ? 0 : floorOfMember(plan, rider.id, rider.path)))
    await update($, lift, () => next)
    if (!isBusy(next)) stopLift()
  } catch {
    stopLift()
  }
}

function startLift($: TowerDollar): void {
  if (liftTimer !== undefined) return
  try {
    liftTimer = $.clock.every(TICK_MS, () => void stepLift($))
  } catch {
    liftTimer = undefined
    liftReady = false
  }
}

async function ride($: TowerDollar, kind: RideKind, rider: Rider): Promise<void> {
  await refreshMotion($)
  if (!(await animates($))) return
  const state = await read($, lift)
  const next = enqueue(state, { kind, rider })
  if (next === undefined || next === state) return
  await update($, lift, () => next)
  startLift($)
}

function linger($: TowerDollar, id: string): void {
  lingers.get(id)?.cancel()
  try {
    lingers.set(
      id,
      $.clock.after(LINGER_MS, () => {
        lingers.delete(id)
        void clockOut($, 'timer')
      }),
    )
  } catch {}
}

async function finished($: TowerDollar, id: string, status: 'done' | 'failed', report = true): Promise<void> {
  try {
    const now = await nowOf($)
    await logWork($, id, entry => ({ ...entry, ...(now !== undefined ? { end: now } : {}) }))
    const one = (await read($, staff)).find(member => member.id === id)
    if (one === undefined) return
    if (report) await ride($, 'report', riderOf(one, status === 'failed' ? 'fail' : 'rep'))
    if (status === 'done') linger($, id)
  } catch {}
}

const NAME_SUFFIXES = new Set([
  '님',
  '씨',
  ...LOCALES.flatMap(locale => [
    ...TITLE_KEYS.map(key => titleText(key, locale)),
    ...Object.values(stringsOf(locale).positions),
    ...Object.values(stringsOf(locale).staffHeads),
  ]),
])

export function proposedByMatches(text: string, one: Pick<ChairmanEmployee, 'id' | 'agentId' | 'name'>): boolean {
  const value = text.trim()
  if (value === '') return false
  if (value === one.id || value === one.agentId) return true
  const name = one.name?.trim() ?? ''
  if (name === '') return false
  if (value === name) return true
  const tokens = value.split(/[\s,.·()[\]【】{}<>:;/|"'`]+/).filter(token => token !== '')
  if (tokens.includes(name) || tokens.includes(one.id) || (one.agentId !== undefined && tokens.includes(one.agentId))) return true
  if (name.includes(' ') && value.includes(name)) return true
  return tokens.some(token => token.startsWith(name) && NAME_SUFFIXES.has(token.slice(name.length)))
}

async function approvalBlockers($: StateDollar): Promise<Set<string>> {
  const open = (await read($, approvals)).filter(one => (one.status === 'pending' || one.status === 'review') && one.proposedBy !== undefined)
  if (open.length === 0) return new Set()
  const list = (await read($, staff)).filter(one => one.status !== 'fired')
  return new Set(list.filter(one => open.some(item => proposedByMatches(item.proposedBy ?? '', one))).map(one => one.id))
}

async function approvalDesk($: StateDollar, locale: Locale): Promise<{ rows: Seg[][]; summary?: string }> {
  const list = await read($, approvals)
  const rows = deskTexts(list, stringsOf(locale)).map(text => [{ text, color: 'warning', bold: true }])
  const pending = list.filter(one => one.status === 'pending').length
  return { rows, ...(pending > 0 ? { summary: towerText(locale).desk(pending) } : {}) }
}

async function clockOut($: TowerDollar, trigger: ShiftTrigger): Promise<void> {
  try {
    if (!(await read($, isOn))) return
    const list = await read($, staff)
    const state = await read($, lift)
    const busy = new Set([...state.queue, ...(state.trip !== undefined ? [state.trip.ride] : [])].filter(one => one.kind === 'report').map(one => one.rider.id))
    const log = await read($, workLog)
    const doneAt: Record<string, number> = {}
    for (const [id, entry] of Object.entries(log)) if (entry.end !== undefined) doneAt[id] = entry.end
    const fallback = await fallbackModel($)
    const positions = positionsOf({ staff: list, hired: await read($, hired), fired: await read($, fired), interns: await read($, interns), ...(fallback !== undefined ? { mainModel: fallback } : {}) })
    const ids = leavers({
      staff: list,
      off: new Set(await read($, offDuty)),
      positions,
      doneAt,
      now: (await nowOf($)) ?? 0,
      trigger,
      busy,
      blocked: await approvalBlockers($),
    })
    if (ids.length === 0) return
    await update($, offDuty, now => [...new Set([...now, ...ids])], { lasts: 'transcript' })
    for (const id of ids) {
      lingers.get(id)?.cancel()
      lingers.delete(id)
      const one = list.find(member => member.id === id)
      if (one !== undefined) await ride($, 'out', riderOf(one, one.status === 'failed' ? 'fail' : 'done'))
    }
  } catch {}
}

async function backToWork($: TowerDollar, id: string): Promise<void> {
  try {
    lingers.get(id)?.cancel()
    lingers.delete(id)
    const now = await nowOf($)
    await logWork($, id, ({ end: _end, ...entry }) => ({ ...entry, ...(now !== undefined ? { start: now } : {}) }))
    const state = await read($, lift)
    const pulled = withdraw(state, id, ['out', 'report'])
    if (pulled.removed.length > 0) await update($, lift, () => pulled.lift)
    if (!(await read($, offDuty)).includes(id)) return
    await update($, offDuty, list => list.filter(one => one !== id), { lasts: 'transcript' })
    if (pulled.removed.includes('out')) return
    const one = (await read($, staff)).find(member => member.id === id)
    if (one !== undefined) await ride($, 'in', riderOf(one, 'work'))
  } catch {}
}

async function farewell($: TowerDollar, members: readonly ChairmanEmployee[]): Promise<void> {
  try {
    const off = new Set(await read($, offDuty))
    const ids = new Set(members.map(one => one.id))
    let state = await read($, lift)
    for (const id of ids) state = withdraw(state, id, ['report', 'in', 'out']).lift
    const settled = state
    await update($, lift, () => settled)
    if ([...ids].some(id => off.has(id))) await update($, offDuty, list => list.filter(id => !ids.has(id)), { lasts: 'transcript' })
    for (const one of members) {
      lingers.get(one.id)?.cancel()
      lingers.delete(one.id)
      if (isIntern(one) || off.has(one.id) || one.demo === true) continue
      await ride($, 'fired', riderOf(one, one.status === 'failed' ? 'fail' : one.status === 'working' ? 'work' : 'done'))
    }
  } catch {}
}

const ACTION_KEYS = ['file_path', 'command', 'pattern', 'url', 'query', 'description', 'path', 'notebook_path', 'skill', 'prompt'] as const
const MAX_ACTIONS = 8

function actionWhat(e: unknown): string {
  const input = e as Record<string, unknown>
  for (const key of ACTION_KEYS) {
    const value = input[key]
    if (typeof value === 'string' && value.trim() !== '') return (value.trim().split('\n')[0] ?? '').slice(0, 80)
  }
  return ''
}

function outcomeOf(ran: { deny?: unknown; isError?: boolean }): WorkAction['outcome'] {
  if (ran.deny !== undefined) return 'denied'
  return ran.isError === true ? 'error' : 'ok'
}

async function noteAction($: StateDollar, id: string, action: WorkAction): Promise<void> {
  await update($, workActions, log => ({ ...log, [id]: [...(log[id] ?? []), action].slice(-MAX_ACTIONS) }))
}

function summaryLines(text: string): string[] {
  return text
    .split('\n')
    .map(line => line.replace(/^[#>*\-\s]+/, '').trim())
    .filter(line => line !== '')
    .slice(0, 3)
}

function resultText(result: unknown): string {
  if (typeof result === 'string') return result
  if (result !== null && typeof result === 'object') {
    const content = (result as { content?: unknown }).content
    if (Array.isArray(content)) {
      return content
        .map(part => (part !== null && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string' ? (part as { text: string }).text : ''))
        .join('\n')
    }
  }
  return ''
}

async function noteSummary($: StateDollar, match: (one: ChairmanEmployee) => boolean, text: string): Promise<void> {
  const lines = summaryLines(text)
  if (lines.length === 0) return
  const one = (await read($, staff)).find(match)
  if (one === undefined || isIntern(one)) return
  await logWork($, one.id, entry => ({ ...entry, summary: lines }))
}

async function trackAction<R extends { deny?: unknown; isError?: boolean }>($: StateDollar & Pick<CoreEngineInterface, 'clock'>, agentId: string, tool: string, what: string, run: () => Promise<R>): Promise<R> {
  let id: string | undefined
  let at = 0
  try {
    if (await read($, isOn)) {
      const member = (await read($, staff)).find(one => one.agentId === agentId && !isIntern(one))
      if (member !== undefined) {
        id = member.id
        at = (await nowOf($)) ?? 0
        inFlight.set(id, { at, tool, what, outcome: 'running' })
      }
    }
  } catch {}
  let ran: R
  try {
    ran = await run()
  } finally {
    if (id !== undefined && inFlight.get(id)?.at === at) inFlight.delete(id)
  }
  if (id !== undefined) {
    try {
      await noteAction($, id, { at, tool, what, outcome: outcomeOf(ran) })
    } catch {}
  }
  return ran
}

async function setView($: StateDollar, change: (view: ChairmanPaneView) => ChairmanPaneView): Promise<void> {
  await update($, paneView, change)
}

async function pressed($: StateDollar & Pick<CoreEngineInterface, 'ui' | 'agent'>, key: string): Promise<void> {
  try {
    if (key.startsWith('room:')) return await setView($, view => ({ ...(view.open !== undefined ? { open: view.open } : {}), team: key.slice(5) }))
    if (key.startsWith('member:')) return await setView($, view => ({ ...view, member: key.slice(7) }))
    if (key.startsWith('floor:')) {
      const keys = key.slice(6).split(',')
      return await setView($, view => {
        const open = new Set(view.open ?? [])
        const isOpen = keys.every(one => open.has(one))
        for (const one of keys) {
          if (isOpen) open.delete(one)
          else open.add(one)
        }
        return { ...view, open: [...open] }
      })
    }
    if (key === 'scroll:up' || key === 'scroll:down') {
      const step = key === 'scroll:up' ? -SCROLL_STEP : SCROLL_STEP
      return await setView($, view => ({ ...view, scroll: Math.max(0, Math.min(scrollMax, (view.scroll ?? 0) + step)) }))
    }
    if (key === 'back') {
      return await setView($, view => {
        const open = view.open !== undefined ? { open: view.open } : {}
        if (view.member !== undefined) return { ...open, ...(view.team !== undefined ? { team: view.team } : {}) }
        return open
      })
    }
    const view = await read($, paneView)
    const one = (await read($, staff)).find(member => member.id === view.member)
    if (one?.agentId === undefined) return
    if (key === 'log') await $.ui.view({ agentId: one.agentId })
    if (key === 'stop' && one.status === 'working') await $.agent.call({ tool: 'TaskStop', input: { task_id: one.agentId } })
  } catch {}
}

const SCROLL_STEP = 4

function drillLog(log: Readonly<Record<string, WorkEntry>>, actions: Readonly<Record<string, WorkAction[]>>): Record<string, WorkEntry> {
  const out: Record<string, WorkEntry> = {}
  for (const id of new Set([...Object.keys(log), ...Object.keys(actions), ...inFlight.keys()])) {
    const now = inFlight.get(id)
    out[id] = { ...(log[id] ?? {}), actions: [...(actions[id] ?? []), ...(now !== undefined ? [now] : [])] }
  }
  return out
}

function towerElapsed(log: Readonly<Record<string, WorkEntry>>, locale: Locale): (one: ChairmanEmployee) => string {
  const t = towerText(locale)
  return one => {
    const entry = log[one.id]
    if (entry?.start === undefined || entry.end === undefined) return ''
    return t.minutes(Math.max(0, Math.floor((entry.end - entry.start) / 60000)))
  }
}

function centered(rows: readonly TowerRow[], width: number): TowerRow[] {
  const widest = rows.reduce((max, row) => Math.max(max, displayWidth(row.text)), 0)
  const offset = Math.max(0, Math.floor((width - widest) / 2))
  if (offset === 0) return [...rows]
  const pad = ' '.repeat(offset)
  return rows.map(row => ({ ...row, text: pad + row.text, segments: [{ text: pad }, ...row.segments] }))
}

function stripPress(rows: readonly TowerRow[]): TowerRow[] {
  return rows.map(row => ({ ...row, segments: row.segments.map(({ press: _press, ...segment }) => segment) }))
}

function approvalLabel(item: ChairmanApproval): string {
  return `${item.kind}${item.category !== undefined ? `/${item.category}` : ''}: ${item.subject}`
}

function approvalHead(item: ChairmanApproval, locale: Locale): string {
  const s = stringsOf(locale)
  return `${s.approvalKinds[item.kind]}${item.category !== undefined ? `/${s.approvalCategories[item.category]}` : ''}`
}

async function addApproval($: StateDollar, item: Omit<ChairmanApproval, 'id' | 'seq'>): Promise<number> {
  const id = nextApprovalId(await read($, approvals))
  await update($, approvals, list => [...list, { ...item, id, seq: id }], { lasts: 'transcript' })
  return id
}

async function loopDenial($: StateDollar, slug: string, locale: Locale): Promise<string> {
  const s = stringsOf(locale)
  const open = escalationOf(await read($, approvals), slug)
  if (open?.status === 'rejected') return s.loopRejected(slug)
  if (open !== undefined) return s.loopCap(slug, open.id)
  const id = await addApproval($, { kind: 'escalation', subject: `#${slug}`, status: 'pending', summary: `3 QA → fix rounds on #${slug}` })
  return s.loopCap(slug, id)
}

async function countLoop($: StateDollar, slug: string | undefined): Promise<void> {
  if (slug === undefined) return
  await update($, loops, counts => ({ ...counts, [slug]: (counts[slug] ?? 0) + 1 }), { lasts: 'transcript' })
}

async function overloadNotes($: StateDollar): Promise<string[]> {
  const noted = new Set(await read($, overloadNoted))
  const fresh = (await read($, staff)).filter(one => isActive(one) && !isIntern(one) && one.demo !== true && isOverloaded(one) && !noted.has(one.id))
  if (fresh.length === 0) return []
  await update($, overloadNoted, list => [...list, ...fresh.map(one => one.id)], { lasts: 'transcript' })
  return fresh.map(one => overloadNoteOf(one.name ?? one.task, shownPath(pathOf(one))))
}

async function degrade($: StateDollar, match: (one: ChairmanEmployee) => boolean): Promise<void> {
  await update(
    $,
    staff,
    list =>
      list.map(one =>
        match(one) && !isIntern(one) && one.degradedAt !== (one.reengaged ?? 0)
          ? { ...one, degraded: (one.degraded ?? 0) + 1, degradedAt: one.reengaged ?? 0 }
          : one,
      ),
    { lasts: 'transcript' },
  )
}

function textOfResult(ran: unknown): string {
  if (ran === null || typeof ran !== 'object') return ''
  const { text, result } = ran as { text?: unknown; result?: unknown }
  if (typeof text === 'string') return text
  return typeof result === 'string' ? result : ''
}

function problemText(problem: VerdictProblem, locale: Locale): string {
  const s = stringsOf(locale)
  switch (problem.kind) {
    case 'unknown':
      return `No active employee called ${problem.names.join(', ')}. Name reviewers as the chart shows them.`
    case 'no-hr':
      return `An HR item needs a reviewer from ${s.staffNames.hr}. Hire one ([${s.staffNames.hr}] …), have it review, then give the verdict with its name.`
    case 'count':
      return `A committee needs 2–4 reviewers; ${problem.n} given.`
    case 'interns':
      return `Interns may not sit on the committee: ${problem.names.join(', ')}.`
    case 'low-titles':
      return `Committee reviewers must be ${s.titles['senior-manager']} or above (sonnet with high effort, opus or fable): ${problem.names.join(', ')} ${problem.names.length === 1 ? 'is' : 'are'} not.`
    case 'one-division':
      return 'Committee reviewers must come from 2 or more divisions or staff units.'
  }
}

type ApprovalInput = {
  action?: unknown
  id?: unknown
  kind?: unknown
  category?: unknown
  subject?: unknown
  proposedBy?: unknown
  reviewers?: unknown
  verdict?: unknown
  summary?: unknown
}

function textOf(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
}

function namesOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(one => (typeof one === 'string' && one.trim() !== '' ? [one.trim()] : []))
  return typeof value === 'string' ? value.split(/[,、，]/).map(one => one.trim()).filter(one => one !== '') : []
}

async function approvalAction($: StateDollar, input: ApprovalInput, locale: Locale): Promise<{ deny: string } | { text: string }> {
  const s = stringsOf(locale)
  const action = textOf(input.action)
  if (action === 'open') {
    const kind = APPROVAL_KINDS.find(one => one === textOf(input.kind))
    if (kind === undefined) return { deny: `kind must be one of ${APPROVAL_KINDS.join(', ')}.` }
    const subject = textOf(input.subject)
    if (subject === undefined) return { deny: 'subject is empty.' }
    const wanted = textOf(input.category)
    const category = APPROVAL_CATEGORIES.find(one => one === wanted)
    if (wanted !== undefined && category === undefined) return { deny: `category must be one of ${APPROVAL_CATEGORIES.join(', ')}.` }
    const proposedBy = textOf(input.proposedBy)
    const reviewers = namesOf(input.reviewers)
    const id = await addApproval($, {
      kind,
      subject,
      status: 'review',
      ...(category !== undefined ? { category } : {}),
      ...(proposedBy !== undefined ? { proposedBy } : {}),
      ...(reviewers.length > 0 ? { reviewers } : {}),
    })
    const next =
      kind === 'hr'
        ? `Have a ${s.staffNames.hr} member review it`
        : kind === 'committee'
          ? `Hire 2–4 reviewers of ${s.titles['senior-manager']} or above from 2 or more divisions or staff units`
          : 'Collect what was tried'
    return { text: `Opened approval #${id} (${kind}${category !== undefined ? `/${category}` : ''}: ${subject}). ${next}, then call this tool with action "verdict", id ${id}, reviewers, verdict and summary.` }
  }
  const id = typeof input.id === 'number' ? input.id : approvalIdOf(typeof input.id === 'string' ? input.id : undefined)
  const list = await read($, approvals)
  const item = list.find(one => one.id === id)
  if (item === undefined) return { deny: `No approval #${String(input.id ?? '')}. Open one with action "open" first.` }
  if (action === 'withdraw') {
    if (item.status !== 'review' && item.status !== 'pending') return { deny: `#${item.id} is already ${item.status}.` }
    await update($, approvals, items => items.map(one => (one.id === item.id ? { ...one, status: 'withdrawn' as const } : one)), { lasts: 'transcript' })
    return { text: `Withdrew approval #${item.id}.` }
  }
  if (action !== 'verdict') return { deny: 'action must be open, verdict or withdraw.' }
  if (item.status !== 'review') return { deny: `#${item.id} is ${item.status}, not in review.` }
  const verdict = VERDICTS.find(one => one === textOf(input.verdict))
  if (verdict === undefined) return { deny: `verdict must be one of ${VERDICTS.join(', ')}.` }
  const given = namesOf(input.reviewers)
  const named = given.length > 0 ? given : item.reviewers ?? []
  const list2 = await read($, staff)
  const problem = verdictProblem(item.kind, named, list2, await fallbackModel($))
  if (problem !== undefined) return { deny: problemText(problem, locale) }
  const reviewers = findReviewers(list2, named).found.map(one => one.name ?? one.id)
  const summary = textOf(input.summary) ?? ''
  await update(
    $,
    approvals,
    items =>
      items.map(one =>
        one.id === item.id ? { ...one, status: 'pending' as const, verdict, ...(summary !== '' ? { summary } : {}), ...(reviewers.length > 0 ? { reviewers } : {}) } : one,
      ),
    { lasts: 'transcript' },
  )
  const card = s.approvalCard(item.id, approvalHead(item, locale), item.subject, s.verdicts[verdict], summary, reviewers.join(', '))
  return { text: `Approval #${item.id} now waits for the user's decision. Show the user this, as is, and wait for /chairman approve or reject:\n\n${card}` }
}

async function decideCommand($: StateDollar, locale: Locale, approve: boolean, words: readonly string[]): Promise<Reply> {
  const s = stringsOf(locale)
  const id = approvalIdOf(words[0])
  if (id === undefined) return { text: s.usage, isTextDisplayOnly: true }
  const item = (await read($, approvals)).find(one => one.id === id)
  if (item === undefined) return { text: s.approvalNone(words[0] ?? ''), isTextDisplayOnly: true }
  if (item.status !== 'review' && item.status !== 'pending') return { text: s.approvalClosed(id, s.approvalStatuses[item.status]), isTextDisplayOnly: true }
  if (item.status === 'review' && item.kind !== 'escalation') return { text: s.approvalInReview(id), isTextDisplayOnly: true }
  const note = words.slice(1).join(' ').trim()
  await update(
    $,
    approvals,
    list => list.map(one => (one.id === id ? { ...one, status: approve ? ('approved' as const) : ('rejected' as const), ...(note !== '' ? { note } : {}) } : one)),
    { lasts: 'transcript' },
  )
  const slug = slugOfEscalation(item)
  if (approve && slug !== undefined) await update($, loops, counts => ({ ...counts, [slug]: 0 }), { lasts: 'transcript' })
  const said = note !== '' ? `: ${note}` : ''
  const context = approve
    ? `Approval #${id} (${approvalLabel(item)}) approved by the user${said}. Proceed.${item.kind === 'committee' && item.category !== undefined && GATE_CATEGORIES.has(item.category) ? ' It covers your next turn and lapses at the user\'s message after that.' : ''}`
    : `Approval #${id} (${approvalLabel(item)}) rejected by the user${said}. Do not proceed with it; tell whoever proposed it.`
  const text = approve ? s.approvedReply(id) : s.rejectedReply(id)
  return { text, context: [context] }
}

async function approvalsReply($: StateDollar, locale: Locale): Promise<Reply> {
  const s = stringsOf(locale)
  const open = (await read($, approvals)).filter(one => one.status === 'review' || one.status === 'pending')
  if (open.length === 0) return { text: s.approvalsEmpty, isTextDisplayOnly: true }
  const lines = open.map(one => `#${one.id} ${approvalHead(one, locale)} · ${s.approvalStatuses[one.status]} — ${one.subject}`)
  return { text: [s.approvalsTitle, ...lines].join('\n'), isTextDisplayOnly: true }
}

type HirePlan = {
  locale: Locale
  description: string
  parsed: ReturnType<typeof parseDepartment>
  place: Place
  department: string
  asIntern: boolean
  byChairman: boolean
  parent?: ChairmanEmployee
  titleKey: ReturnType<typeof titleOf>
  slug?: string
  isAudit: boolean
}

type AgentCall = { agentId?: string; description?: string; model?: string; effort?: unknown }

async function planHire($: StateDollar & LocaleDollar, e: AgentCall): Promise<HirePlan | undefined> {
  const locale = await localeOf($)
  const description = e.description ?? ''
  const parsed = parseDepartment(description, locale)
  const list = await read($, staff)
  const caller = e.agentId === undefined ? undefined : list.find(one => one.agentId === e.agentId && isActive(one) && !isIntern(one))
  if (e.agentId !== undefined && caller === undefined) return undefined
  const asIntern = caller !== undefined || (e.agentId === undefined && parsed.intern === true)
  const hasPrefix = /^\s*[[［【]/.test(description)
  const known = [...list.filter(isActive).map(placeOf), ...Object.keys(await read($, hired)).map(splitPath)]
  const place = caller !== undefined && !hasPrefix ? placeOf(caller) : resolveOffice(splitPath(parsed.department), known, list.filter(isActive).map(placeOf))
  const department = caller !== undefined && !hasPrefix ? caller.department : joinPath(place)
  const inheritModel = await fallbackModel($)
  const callEffort = effortLevelOf(e.effort)
  const titleKey = titleOf(e.model, callEffort ?? (await refreshEffort($)), inheritModel)
  const parent = caller ?? (asIntern ? leaderOf(list, department, inheritModel) : undefined)
  const slug = issueTagOf(parsed.task)
  return {
    locale,
    description,
    parsed,
    place,
    department,
    asIntern,
    byChairman: e.agentId === undefined,
    titleKey,
    isAudit: staffKeyOfPlace(place) === 'audit',
    ...(parent !== undefined ? { parent } : {}),
    ...(slug !== undefined ? { slug } : {}),
  }
}

async function hireDenial($: StateDollar, plan: HirePlan): Promise<string | undefined> {
  const s = stringsOf(plan.locale)
  const list = await read($, staff)
  if (!plan.asIntern && teamIsFull(list, plan.place)) return s.teamFull(shownPath(plan.department), TEAM_CAP)
  if (plan.asIntern && plan.parent !== undefined && internsAreFull(list, plan.parent)) return s.internsFull(INTERN_CAP)
  if (!plan.asIntern && parallelIsFull(list) && !hasApproval(await read($, approvals), 'parallel')) return s.parallelFull(PARALLEL_CAP)
  if (plan.byChairman && !plan.asIntern && (await read($, turnHires)) >= BRIEF_AT - 1 && !(await read($, briefed))) return s.briefFirst
  if (plan.slug !== undefined && !plan.isAudit && loopIsCapped(await read($, loops), plan.slug)) return loopDenial($, plan.slug, plan.locale)
  return undefined
}

async function homeOf($: LocaleDollar): Promise<string | undefined> {
  try {
    return (await $.env.get('HOME')) || undefined
  } catch {
    return undefined
  }
}

export function gateOf(value: unknown): 'enforce' | 'prompt' {
  return typeof value === 'string' && value.trim().toLowerCase() === 'prompt' ? 'prompt' : 'enforce'
}

export const register: Register = (on, options) => {
  blinker?.cancel()
  blinker = undefined
  stopLift()
  for (const timer of lingers.values()) timer.cancel()
  lingers.clear()
  stopDemoTimers()
  liftReady = true
  avatarKit = kitOf(options.avatar)
  chosenLanguage = options.language ?? OPTION_DEFAULT_LOCALE
  cycleArmed = false
  maxCycles = cyclesOf(options.autoMaxCycles)
  gate = gateOf(options.committeeGate)
  cachedLocale = undefined
  registry = partnerRegistry({
    templates: typeof options.partnerTemplates === 'string' ? options.partnerTemplates : '',
    enabled: typeof options.enabledPartners === 'string' ? options.enabledPartners : '',
    unattended: typeof options.partnerUnattended === 'string' ? options.partnerUnattended : '',
  })

  on('session.start', async ($, e, next) => {
    const locale = await refresh($)
    const s = stringsOf(locale)
    await $.command.register({
      name: 'chairman',
      description: s.commandDescription,
      argumentHint: ARGUMENT_HINT,
    })
    try {
      await $.tool.register({
        name: 'Partner',
        title: 'Partner',
        description:
          'Engage a partner company: another agent CLI (Codex, Antigravity, Gemini CLI and others) runs one task non-interactively and returns its answer. Use for a second opinion, a different model family, cross-checking a review, or parallel capacity. Have an employee review the answer before trusting it. (Chairman mode only)',
        inputSchema: {
          type: 'object',
          properties: {
            partner: { type: 'string', description: 'The partner id, for example codex, agy or gemini.' },
            task: { type: 'string', description: 'The full task for the partner, self-contained.' },
            department: { type: 'string', description: 'The department that ordered the work, for the org chart.' },
            model: { type: 'string', description: "Optional model name for the partner's CLI, when it takes one." },
            cwd: { type: 'string', description: 'Optional working directory.' },
          },
          required: ['partner', 'task'],
        },
        isDeferred: false,
        runsCode: true,
      })
    } catch {}
    try {
      await $.tool.register({
        name: 'Company',
        title: 'Company',
        description:
          'Name our company and the partner companies after the topic the user is working on. Call it at the start of work on a topic and when the topic clearly changes. name: our company, short (about 20 columns) and in the user\'s language. partners: themed names keyed by partner id (codex, agy, ...); the real product name is added in parentheses for you. (Chairman mode only)',
        inputSchema: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Our company name, short and fitting the topic.' },
            tagline: { type: 'string', description: 'Optional one-line tagline.' },
            partners: { type: 'object', additionalProperties: { type: 'string' }, description: 'Optional themed names per partner id.' },
          },
          required: ['name'],
        },
        isDeferred: false,
        isConcurrencySafe: true,
      })
    } catch {}
    try {
      await $.tool.register({
        name: 'Approval',
        title: 'Approval',
        description:
          'File and track an approval: an HR proposal (kind hr) reviewed by an HR member, or a review-committee item (kind committee) for delete, deploy, publish, force operations, rank raises or more than 8 employees at work. open → hire the reviewers → verdict (status becomes awaiting the user) → the user decides with /chairman approve|reject <id>. withdraw drops one. (Chairman mode only, main session only)',
        inputSchema: {
          type: 'object',
          properties: {
            action: { type: 'string', enum: ['open', 'verdict', 'withdraw'], description: 'open a new item, give the reviewers\' verdict, or withdraw an item.' },
            id: { type: 'number', description: 'The item id, for verdict and withdraw.' },
            kind: { type: 'string', enum: ['hr', 'committee', 'escalation'], description: 'For open: hr or committee.' },
            category: { type: 'string', enum: ['hire', 'rank', 'transfer', 'fire', 'org', 'delete', 'deploy', 'publish', 'parallel', 'force'], description: 'What the item is about.' },
            subject: { type: 'string', description: 'One line: what is proposed.' },
            proposedBy: {
              type: 'string',
              description: 'The proposing employee\'s name exactly as the org chart shows it (for example "현우"), without rank or team, if not you. It keeps that employee at work until the item is settled.',
            },
            reviewers: { type: 'array', items: { type: 'string' }, description: 'Reviewer employee names, as the chart shows them.' },
            verdict: { type: 'string', enum: ['approve', 'reject', 'split'], description: 'The reviewers\' verdict.' },
            summary: { type: 'string', description: "The reviewers' reasons in a line or two." },
          },
          required: ['action'],
        },
        isDeferred: false,
      })
    } catch {}
    try {
      await $.tool.register({
        name: 'Brief',
        title: 'Brief',
        description:
          "File the plan for a larger run before the 3rd hire since the user's last message: teams, titles and efforts, which files each owns. Tell the user the same plan in your reply. (Chairman mode only, main session only)",
        inputSchema: {
          type: 'object',
          properties: {
            plan: { type: 'string', description: 'One paragraph: teams, titles and efforts, which files each owns.' },
          },
          required: ['plan'],
        },
        isDeferred: false,
        isConcurrencySafe: true,
      })
    } catch {}
    await update($, folder, () => e.cwd)
    try {
      motionOff = (await $.settings.read({ key: 'prefersReducedMotion' })) === true
    } catch {}
    try {
      await carryOver($, locale)
      await carryOverEngagements($)
      await refreshEffort($)
    } catch {}
    offerTools($)
    void detectPartners($)
    try {
      await pruneInterns($)
    } catch {}
    if (await read($, isOn)) {
      $.ui.status(s.statusText)
      if (await read($, docksPane)) void openPane($, locale, false)
      await ensureBlink($)
    }
    return next(e)
  })

  on('command.run', { command: 'chairman' }, async ($, e) => {
    const locale = await refresh($)
    const s = stringsOf(locale)
    const words = e.args.trim().split(/\s+/).filter(word => word !== '')
    const verb = (words[0] ?? '').toLowerCase()
    const rest = words.slice(1)
    const width = Math.max(20, e.presentation.columns - 4)
    await update($, docksPane, () => e.presentation.isFullscreen, { lasts: 'transcript' })

    if (verb === 'off') {
      const wasOn = await read($, isOn)
      await clearDemo($)
      await update($, isOn, () => false, { lasts: 'transcript' })
      await stopBlink($)
      $.ui.status(undefined)
      await $.ui.close({ id: PANE })
      offerTools($)
      return { text: wasOn ? s.turnedOff : s.alreadyOff, context: [s.offNote] }
    }

    if (verb === 'status') {
      return { text: renderChart(await officeOf($, locale), width, locale).join('\n'), isTextDisplayOnly: true }
    }

    if (verb === 'auto') {
      const wanted = (rest[0] ?? '').toLowerCase()
      const current = await read($, autoOn)
      const next = wanted === 'on' ? true : wanted === 'off' ? false : !current
      await update($, autoOn, () => next, { lasts: 'transcript' })
      const text = next ? s.autoTurnedOn : s.autoTurnedOff
      return (await read($, isOn)) ? { text, context: [await sectionOf($, locale)] } : { text, isTextDisplayOnly: true }
    }

    if (FIRE_VERBS.has(verb)) {
      if (rest.length === 0) return { text: s.usage, isTextDisplayOnly: true }
      return fireCommand($, locale, words[0] ?? verb, rest)
    }

    if (DISBAND_VERBS.has(verb)) {
      if (rest.length === 0) return { text: s.usage, isTextDisplayOnly: true }
      return disbandCommand($, locale, words[0] ?? verb, rest)
    }

    if (APPROVE_WORDS.has(verb) || REJECT_WORDS.has(verb)) {
      if (!USER_ORIGINS.has(e.origin.kind)) return { text: s.approvalUserOnly, isTextDisplayOnly: true }
      if (rest.length === 0) return { text: s.usage, isTextDisplayOnly: true }
      return decideCommand($, locale, APPROVE_WORDS.has(verb), rest)
    }

    if (APPROVALS_WORDS.has(verb)) return approvalsReply($, locale)

    if (NAME_WORDS.has(verb)) {
      const wanted = rest.join(' ').trim()
      if (wanted === '' ) return { text: s.usage, isTextDisplayOnly: true }
      if (wanted === '--auto' || wanted === 'auto') {
        await update($, company, now => ({ ...now, byUser: false }), { lasts: 'transcript' })
        return { text: s.companyAuto((await companyName($, locale)) ?? ''), isTextDisplayOnly: true }
      }
      const name = companyTitle(wanted) ?? wanted
      await update($, company, now => ({ ...now, name, byUser: true }), { lasts: 'transcript' })
      return { text: s.companySet(name), isTextDisplayOnly: true }
    }

    if (PARTNER_WORDS.has(verb)) {
      return partnersReply(locale, new Set(await read($, installedPartners)))
    }

    if (DEMO_WORDS.has(verb)) {
      if ((rest[0] ?? '').toLowerCase() === 'off') {
        await clearDemo($)
        return { text: s.demoOff, isTextDisplayOnly: true }
      }
      await seedDemo($, locale)
      offerTools($)
      $.ui.status(s.statusText)
      void openPane($, locale, true)
      return {
        text: [s.demoOn, '', ...renderChart(await officeOf($, locale), width, locale)].join('\n'),
        isTextDisplayOnly: true,
      }
    }

    if (verb !== '' && verb !== 'on') {
      return { text: s.usage, isTextDisplayOnly: true }
    }

    const wasOn = await read($, isOn)
    await update($, isOn, () => true, { lasts: 'transcript' })
    offerTools($)
    $.ui.status(s.statusText)
    void openPane($, locale, true)
    await ensureBlink($)
    const office = await officeOf($, locale)
    return {
      text: [wasOn ? s.alreadyOn : s.turnedOn, '', ...renderChart(office, width, locale)].join('\n'),
      context: [await sectionOf($, locale)],
    }
  })

  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    if (e.traits.includes('teammate') || !(await read($, isOn))) return composed
    return {
      sections: [
        ...composed.sections.filter(section => section.id !== 'chairman:ceo'),
        { id: 'chairman:ceo', text: await sectionOf($, await localeOf($)), scope: 'session' as const },
      ],
    }
  })

  on('prompt.submit', async ($, e, next) => {
    const kind = e.origin.kind
    if (USER_ORIGINS.has(kind)) {
      cycleArmed = false
      try {
        if ((await read($, autoCycles)) !== 0) await update($, autoCycles, () => 0)
        if (e.command === undefined && e.isMeta !== true) {
          if ((await read($, reports)).length > 0) await update($, reports, () => [], { lasts: 'transcript' })
          if ((await read($, turnHires)) !== 0) await update($, turnHires, () => 0)
          if (await read($, briefed)) await update($, briefed, () => false)
          const before = await read($, approvals)
          if (useApprovals(before).some((one, i) => one !== before[i])) await update($, approvals, list => useApprovals(list), { lasts: 'transcript' })
        }
        if (e.command === undefined && e.isMeta !== true) await clockOut($, 'prompt')
      } catch {}
      if (e.command !== undefined || e.isMeta === true || !(await read($, isOn))) return next(e)
      const locale = await refresh($)
      let notes: string[] = []
      try {
        notes = await overloadNotes($)
      } catch {}
      return next({ ...e, context: [...(e.context ?? []), reminderOf(locale, await read($, autoOn)), ...notes] })
    }
    if (!CONTINUATION_ORIGINS.has(kind) || !(await read($, isOn))) return next(e)
    let notes: string[] = []
    try {
      notes = await overloadNotes($)
    } catch {}
    if (!(await read($, autoOn)) || e.turnId !== undefined || cycleArmed) {
      return notes.length > 0 ? next({ ...e, context: [...(e.context ?? []), ...notes] }) : next(e)
    }
    cycleArmed = true
    try {
      const n = await update($, autoCycles, count => count + 1)
      const ran = await next({ ...e, context: [...(e.context ?? []), stringsOf(await localeOf($)).cycleNote(n, maxCycles), ...notes] })
      if ('drop' in ran) cycleArmed = false
      return ran
    } catch (error) {
      cycleArmed = false
      throw error
    }
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      cycleArmed = false
      try {
        const before = await read($, approvals)
        if (armApprovals(before).some((one, i) => one !== before[i])) await update($, approvals, list => armApprovals(list), { lasts: 'transcript' })
      } catch {}
    }
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    if (e.agentId !== undefined) return trackAction($, e.agentId, String(e.tool), actionWhat(e), () => next(e))
    if (next.origin.plugin !== 'engine') return next(e)
    if (ALLOWED_TOOLS.has(String(e.tool))) return next(e)
    if (!(await read($, isOn))) return next(e)
    return { deny: stringsOf(await localeOf($)).denyReason }
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'Agent' }, async ($, e, next) => {
    if (!(await read($, isOn))) return next(e)
    if (e.agentId !== undefined && (await isInternLoop($, e.agentId))) return { deny: stringsOf(await localeOf($)).internNoHire }
    if (e.agentId !== undefined && (await isNonLead($, e.agentId))) return { deny: stringsOf(await localeOf($)).nonLeadNoHire }
    const id = e.tool_use_id
    let plan: HirePlan | undefined
    try {
      plan = await planHire($, e)
    } catch {}
    if (plan !== undefined) {
      const denied = await hireDenial($, plan)
      if (denied !== undefined) return { deny: denied }
    }
    let isHire = false
    if (plan !== undefined) {
      try {
        const { parsed, place, department, asIntern, parent, titleKey, locale } = plan
        const pool = stringsOf(locale).names
        await update(
          $,
          staff,
          items => {
            const others = items.filter(one => one.id !== id)
            const employee: ChairmanEmployee = {
              id,
              name: pickName(id, usedNames(others), pool),
              department,
              ...placeFields(place),
              task: parsed.task,
              rank: titleText(titleKey, locale),
              years: yearsOf(e.effort, locale),
              status: 'working',
              ...(titleKey !== undefined ? { titleKey } : {}),
              ...(asIntern ? { tier: 'intern' as const } : {}),
              ...(asIntern && parent !== undefined ? { parentId: parent.id } : {}),
              ...(asIntern && e.agentId !== undefined ? { parentAgentId: e.agentId } : {}),
              ...(!asIntern && parsed.position !== undefined ? { position: parsed.position } : {}),
              ...(e.model !== undefined ? { model: e.model } : {}),
              ...(e.effort !== undefined ? { effort: e.effort } : {}),
              ...(e.subagent_type !== undefined ? { subagentType: e.subagent_type } : {}),
            }
            return [...others, employee].slice(-MAX_STAFF)
          },
          { lasts: 'transcript' },
        )
        if (asIntern) await update($, interns, counts => ({ ...counts, [department]: (counts[department] ?? 0) + 1 }), { lasts: 'transcript' })
        else await update($, hired, counts => ({ ...counts, [department]: (counts[department] ?? 0) + 1 }), { lasts: 'transcript' })
        if (plan.byChairman && !asIntern) await update($, turnHires, n => n + 1)
        if (!plan.isAudit) await countLoop($, plan.slug)
        isHire = true
        await clockIn($, id)
        if (plan.isAudit) await clearReviews($, plan.description)
        await ensureBlink($)
      } catch {}
    }
    const ran = await next(e)
    if (!isHire) return ran
    try {
      const member = (await read($, staff)).find(one => one.id === id)
      if (member?.status === 'fired') {
        await update($, staff, list => list.filter(one => one.id !== id), { lasts: 'transcript' })
        return ran
      }
      const failed = ran.deny !== undefined || ran.isError === true
      const status = failed ? 'failed' : statusOfResult(ran.result)
      const agentId = failed ? undefined : agentIdOfResult(ran.result)
      await update($, staff, list =>
        setStatus(list, one => one.id === id && (one.status === 'working' || status !== 'working'), status, agentId),
        { lasts: 'transcript' },
      )
      if (status !== 'working') {
        if (status === 'done') await noteSummary($, one => one.id === id, resultText(ran.result))
        if (member !== undefined && isIntern(member)) lingerIntern($, id)
        else await addReport($, id, status)
        if (status === 'failed' || isLongReport(textOfResult(ran))) await degrade($, one => one.id === id)
      }
    } catch {}
    return ran
  })

  on('tool.call', { tool: 'SendMessage' }, async ($, e, next) => {
    if (e.agentId !== undefined || !(await read($, isOn))) return next(e)
    let member: ChairmanEmployee | undefined
    let slug: string | undefined
    try {
      const to = typeof e.to === 'string' ? e.to.trim() : ''
      const key = to.toLowerCase()
      member = to === '' ? undefined : (await read($, staff)).find(one => isActive(one) && (one.agentId === to || one.id === to || (one.name ?? '').toLowerCase() === key))
      slug = member !== undefined && staffKeyOfMember(member) !== 'audit' && typeof e.message === 'string' ? issueTagOf(e.message) : undefined
    } catch {}
    if (slug !== undefined && loopIsCapped(await read($, loops), slug)) return { deny: await loopDenial($, slug, await localeOf($)) }
    try {
      if (member !== undefined) {
        await countLoop($, slug)
        await update(
          $,
          staff,
          list => list.map(one => (one.id === member.id ? { ...one, status: 'working' as const, reengaged: (one.reengaged ?? 0) + 1 } : one)),
          { lasts: 'transcript' },
        )
        await update($, reports, list => list.filter(one => one.id !== member.id), { lasts: 'transcript' })
        await backToWork($, member.id)
        await ensureBlink($)
      }
    } catch {}
    return next(e)
  })

  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    if (e.agentId === undefined || !(await read($, isOn))) return next(e)
    const s = stringsOf(await localeOf($))
    if (gate === 'enforce') {
      let category: ChairmanApprovalCategory | undefined
      try {
        category = riskyCategory(e.command, await read($, folder), await homeOf($))
      } catch {}
      if (category !== undefined && !hasApproval(await read($, approvals), category)) return { deny: s.riskyBash(category) }
    }
    const spec = detectPartnerCommand(registry, e.command)
    if (spec === undefined) return next(e)
    const caller = (await read($, staff)).find(one => one.agentId === e.agentId && isActive(one))
    if (gate === 'enforce' && (caller === undefined || isIntern(caller) || staffKeyOfMember(caller) !== 'procurement')) return { deny: s.partnerViaProcurement }
    const id = e.tool_use_id
    try {
      await addEngagement($, {
        id,
        partner: spec.id,
        task: caller?.task ?? e.description ?? e.command.slice(0, 60),
        status: 'working',
        ...(caller !== undefined ? { department: caller.department } : {}),
      })
      await ensureBlink($)
    } catch {}
    const ran = await next(e)
    try {
      await finishEngagement($, id, ran.deny === undefined && ran.isError !== true)
    } catch {}
    return ran
  })

  for (const tool of MODE_TOOLS) {
    on('tool.offer', { tool }, async $ => ({ isOffered: await read($, isOn), breakPromptCache: true })).catch(($, e, next) => next(e))
  }

  on('tool.run', { tool: PARTNER_TOOL }, async ($, e) => {
    if (!(await read($, isOn))) return { deny: MODE_ONLY }
    const input = e as unknown as { partner?: unknown; task?: unknown; department?: unknown; model?: unknown; cwd?: unknown; tool_use_id: string }
    const s = stringsOf(await localeOf($))
    const spec = findPartner(registry, String(input.partner ?? ''))
    const task = String(input.task ?? '').trim()
    if (spec === undefined) return { deny: s.partnerUnknown(String(input.partner ?? '')) }
    const caller = (e as unknown as { agentId?: string }).agentId
    if (caller !== undefined && (await isInternLoop($, caller))) return { deny: s.internNoHire }
    const locale = await localeOf($)
    const list = await read($, staff)
    const buyer = caller === undefined ? undefined : list.find(one => one.agentId === caller && isActive(one) && !isIntern(one))
    if (caller !== undefined && (buyer === undefined || staffKeyOfMember(buyer) !== 'procurement')) return { deny: s.partnerViaProcurement }
    const model = typeof input.model === 'string' && input.model.trim() !== '' ? input.model.trim() : undefined
    const invalid = partnerInputError(task, model)
    if (invalid !== undefined) return { deny: invalid }
    if (!isEngageable(spec, new Set(await read($, installedPartners)))) {
      const why = isGated(spec)
        ? s.partnerGated(spec.unsafeReason ?? 'auto-approves')
        : spec.argv.length === 0 || !spec.verified
          ? s.partnerNeedsConfig
          : s.partnerMissing
      return { deny: `${spec.displayName} (${spec.id}) is not available: ${why}.` }
    }
    const id = input.tool_use_id
    const department =
      typeof input.department === 'string' && input.department.trim() !== ''
        ? input.department.trim()
        : buyer?.department ?? (await staffPath($, 'procurement', locale))
    const contact = buyer ?? topOf(list.filter(one => isActive(one) && staffKeyOfMember(one) === 'procurement'), () => false, await fallbackModel($))
    await addEngagement($, {
      id,
      partner: spec.id,
      task,
      status: 'contracted',
      department,
      ...(contact?.name !== undefined ? { contact: contact.name } : {}),
      ...(model !== undefined ? { model } : {}),
    })
    let out = ''
    let err = ''
    let code: number | null = null
    let ok = false
    try {
      const stream = $.process.spawn({
        argv: partnerArgv(spec, task, model),
        ...(spec.env !== undefined ? { env: { ...spec.env } } : {}),
        ...(typeof input.cwd === 'string' && input.cwd !== '' ? { cwd: input.cwd } : {}),
      })
      running.set(id, () => stream.return(undefined as never))
      await setEngagement($, id, 'working')
      await ensureBlink($)
      for await (const chunk of stream) {
        if (chunk.stream === 'stdout') out = (out + chunk.text).slice(-MAX_OUTPUT)
        else err = (err + chunk.text).slice(-MAX_OUTPUT)
      }
      code = (await stream.result).code
      ok = code === 0
    } catch (error) {
      err = `${err}${error instanceof Error ? error.message : String(error)}`
    } finally {
      running.delete(id)
    }
    const now = (await read($, engagements)).find(one => one.id === id)
    if (now?.status === 'terminated') {
      const note = `${spec.displayName} (${spec.id}): terminated. The user terminated this contract.`
      return { result: note, content: [{ type: 'text' as const, text: note }] }
    }
    await finishEngagement($, id, ok)
    const seq = (await read($, engagements)).find(one => one.id === id)?.seq
    const delivered = partnerAnswer(spec, ok, code, out, err)
    const answer = ok && seq !== undefined ? `${delivered}\n\n${reviewNote(await staffPath($, 'audit', locale), seq)}` : delivered
    return { result: answer, content: [{ type: 'text' as const, text: answer }] }
  })

  on('tool.run', { tool: APPROVAL_TOOL }, async ($, e) => {
    if (!(await read($, isOn))) return { deny: MODE_ONLY }
    if ((e as unknown as { agentId?: string }).agentId !== undefined) return { deny: CHAIRMAN_ONLY }
    const done = await approvalAction($, e as unknown as ApprovalInput, await localeOf($))
    if ('deny' in done) return { deny: done.deny }
    return { result: done.text, content: [{ type: 'text' as const, text: done.text }] }
  })

  on('tool.run', { tool: BRIEF_TOOL }, async ($, e) => {
    if (!(await read($, isOn))) return { deny: MODE_ONLY }
    if ((e as unknown as { agentId?: string }).agentId !== undefined) return { deny: CHAIRMAN_ONLY }
    const plan = textOf((e as unknown as { plan?: unknown }).plan)
    if (plan === undefined) return { deny: 'The plan is empty.' }
    await update($, briefed, () => true)
    const text = 'Plan filed. Tell the user this plan in a short paragraph in your reply, then hire as planned.'
    return { result: text, content: [{ type: 'text' as const, text }] }
  })

  on('tool.run', { tool: COMPANY_TOOL }, async ($, e) => {
    if (!(await read($, isOn))) return { deny: MODE_ONLY }
    const input = e as unknown as { name?: unknown; tagline?: unknown; partners?: unknown }
    const answer = await nameCompany($, input)
    return { result: answer, content: [{ type: 'text' as const, text: answer }] }
  })

  on('agent.spawn', async ($, e, next) => {
    let prompt = e.prompt
    let canHire = false
    try {
      if (e.parentAgentId === undefined && e.parentModel !== '' && (await read($, sessionModel)) !== e.parentModel) {
        await update($, sessionModel, () => e.parentModel)
      }
      if (e.resume === undefined && e.tool_use_id !== '' && (await read($, isOn))) {
        const addendum = await addendumOf($, e.tool_use_id, await localeOf($))
        if (addendum !== undefined) {
          prompt = `${e.prompt}\n\n${addendum.text}`
          canHire = addendum.canHire
        }
      }
    } catch {}
    const spawned = await next(prompt === e.prompt ? e : { ...e, prompt })
    try {
      const member = (await read($, staff)).find(one => one.id === e.tool_use_id)
      if (spawned.agentId !== undefined && e.tool_use_id !== '' && member !== undefined) {
        const agentId = spawned.agentId
        const model = spawned.model
        const boss = e.parentAgentId === undefined ? await refreshEffort($) : await read($, sessionEffort)
        const defined = effortLevelOf(member.effort) === undefined ? await definedEffort($, agentId) : undefined
        const effort = pickEffort(member.effort, defined, boss)
        const titleKey = titleOf(member.model ?? (model || undefined), effort, e.parentModel || undefined)
        const isScout = e.parentAgentId === undefined && outranks({ model: model || e.model, effort }, { model: e.parentModel, effort: boss })
        const locale = await localeOf($)
        await update(
          $,
          staff,
          list =>
            list.map(one =>
              one.id !== e.tool_use_id
                ? one
                : {
                    ...one,
                    agentId,
                    ...(one.model === undefined && model ? { model } : {}),
                    ...(titleKey !== undefined ? { titleKey, rank: titleText(titleKey, locale) } : {}),
                    ...(isScout ? { isScout: true } : {}),
                    ...(canHire ? { canHire: true } : {}),
                  },
            ),
          { lasts: 'transcript' },
        )
      }
    } catch {}
    return spawned
  })

  on('agent.report', async ($, e, next) => {
    try {
      const member = (await read($, staff)).find(one => one.agentId === e.agentId)
      if (member?.status === 'fired') {
        await update($, staff, list => list.filter(one => one.id !== member.id), { lasts: 'transcript' })
      } else if (member !== undefined) {
        const status = e.status === 'completed' ? 'done' : 'failed'
        await noteSummary($, one => one.agentId === e.agentId, e.text)
        await update($, staff, list => setStatus(list, one => one.agentId === e.agentId, status), { lasts: 'transcript' })
        if (e.status === 'failed' || isLongReport(e.text)) await degrade($, one => one.agentId === e.agentId)
        if (isIntern(member)) lingerIntern($, member.id)
        else if (e.parentAgentId === undefined) await addReport($, member.id, status)
        else await finished($, member.id, status, false)
      }
    } catch {}
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const locale = await localeOf($)
    const s = stringsOf(locale)
    const t = towerText(locale)
    const office = await officeOf($, locale)
    const beats = await read($, beat)
    const phase = beats % 2 === 0
    const width = Math.max(20, e.props.bodyColumns)
    const room = Math.max(1, e.props.scroll.bodyRows - (office.isOn ? 0 : 1))
    const off = new Set(await read($, offDuty))
    const view = await read($, paneView)
    const log = await read($, workLog)
    const terminal = e.surface === 'terminal'
    const motion = await animates($)
    const frame = motion ? beats : undefined
    let drill: Drill | undefined
    if (view.member !== undefined || view.team !== undefined) {
      const now = await nowOf($)
      const drillInput = {
        office,
        locale,
        kit: avatarKit,
        width,
        plan: planOf(office, off, locale),
        off,
        log: drillLog(log, await read($, workActions)),
        ...(now !== undefined ? { now } : {}),
        ...(frame !== undefined ? { beat: frame } : {}),
      }
      drill = view.member !== undefined ? memberView(drillInput, view.member) : view.team !== undefined ? teamView(drillInput, view.team) : undefined
    }
    const desk = drill === undefined ? await approvalDesk($, locale) : { rows: [] }
    const tower =
      drill === undefined
        ? renderTower({
            office,
            locale,
            kit: avatarKit,
            width,
            rows: room,
            off,
            lift: await read($, lift),
            animate: motion,
            ...(frame !== undefined ? { beat: frame } : {}),
            expanded: new Set(view.open ?? []),
            elapsed: towerElapsed(log, locale),
            desk: desk.rows,
            ...(desk.summary !== undefined ? { deskSummary: desk.summary } : {}),
            scroll: view.scroll ?? 0,
          })
        : undefined
    scrollMax = tower?.scroll?.max ?? 0
    const segText = (segment: Seg, k: number) => (
      <Text key={`s${k}`} {...textProps(segment, phase)}>
        {segment.text}
      </Text>
    )
    const line = (row: TowerRow, i: number) => {
      if (!row.segments.some(segment => segment.press !== undefined)) {
        return (
          <Text key={`r${i}`} wrap="truncate-end">
            {row.text === '' ? ' ' : row.segments.map(segText)}
          </Text>
        )
      }
      const parts: { press?: string; segments: Seg[] }[] = []
      for (const segment of row.segments) {
        const last = parts[parts.length - 1]
        if (last !== undefined && last.press === segment.press) last.segments.push(segment)
        else parts.push({ ...(segment.press !== undefined ? { press: segment.press } : {}), segments: [segment] })
      }
      return (
        <Box key={`r${i}`} flexDirection="row">
          {parts.map((part, k) => {
            const press = part.press
            if (press === undefined) return <Text key={`p${k}`}>{part.segments.map(segText)}</Text>
            return (
              <Button key={press} plain onPress={() => pressed($, press)}>
                {part.segments.map(segText)}
              </Button>
            )
          })}
        </Box>
      )
    }
    const body = drill !== undefined ? drill.rows : tower !== undefined ? centered(terminal ? tower.rows : stripPress(tower.rows), width) : []
    return (
      <Box flexDirection="column">
        {!office.isOn && <Text dimColor>{s.paneOffHint}</Text>}
        {drill !== undefined && (
          <Box flexDirection="row">
            <Text wrap="truncate-end">{drill.crumbs.map(segText)}</Text>
            <Text>{'  '}</Text>
            <Button key="back" hotkey="b" onPress={() => pressed($, 'back')}>
              {t.back}
            </Button>
          </Box>
        )}
        <Box key="tower" flexDirection="column" overflowX="scroll">
          {body.map(line)}
        </Box>
        {drill === undefined && !terminal && tower !== undefined && tower.targets.length > 0 && (
          <Box flexDirection="row" flexWrap="wrap" gap={1}>
            {tower.targets.map(target => (
              <Button key={target.key} onPress={() => pressed($, target.key)}>
                {target.label}
              </Button>
            ))}
          </Box>
        )}
        {drill !== undefined && drill.members.length > 0 && (
          <Box flexDirection="row" flexWrap="wrap" gap={2}>
            {drill.members.map(member => (
              <Button key={member.key} plain {...(member.hotkey !== undefined ? { hotkey: member.hotkey } : {})} onPress={() => pressed($, member.key)}>
                {member.label}
              </Button>
            ))}
          </Box>
        )}
        {drill !== undefined && view.member !== undefined && (
          <Box flexDirection="row" gap={3}>
            {drill.agentId !== undefined ? (
              <Button key="log" onPress={() => pressed($, 'log')}>
                {t.fullLog}
              </Button>
            ) : (
              <Text dimColor>{`[ ${t.fullLog} ]`}</Text>
            )}
            {drill.working === true && drill.agentId !== undefined ? (
              <Button key="stop" onPress={() => pressed($, 'stop')}>
                {t.stop}
              </Button>
            ) : (
              <Text dimColor>{`[ ${t.stop} ]`}</Text>
            )}
          </Box>
        )}
        {drill !== undefined && <Text dimColor>{`   ${view.member !== undefined ? t.helpMember : t.helpTeam}`}</Text>}
      </Box>
    )
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || !(await read($, isOn))) return next(e)
    const s = stringsOf(await localeOf($))
    const list = (await read($, staff)).filter(one => isActive(one) && !isIntern(one))
    const working = list.filter(one => one.status === 'working').length
    const departments = new Set(
      [...Object.keys(await read($, hired)), ...list.map(one => one.department)].map(path => {
        const place = splitPath(path)
        return unitKeyOf({ ...(place.affiliate !== undefined ? { affiliate: place.affiliate } : {}), division: place.division })
      }),
    ).size
    const latest = latestReports(await read($, reports), 1)[0]
    const names = partnerNames((await read($, company)).partners)
    const reporter =
      latest === undefined
        ? ''
        : latest.partner !== undefined
          ? names[latest.partner] ?? latest.partner
          : [latest.department, latest.name ?? ''].filter(Boolean).join(' ')
    const parts = [s.band(working, departments)]
    if (await read($, autoOn)) parts.push(s.autoBadge)
    if (reporter !== '') parts.push(s.bandReport(reporter))
    const desk = await read($, approvals)
    const pending = desk.filter(one => one.status === 'pending').length
    const committee = desk.filter(one => one.status === 'review' && one.kind === 'committee').length
    if (pending > 0) parts.push(`📝${pending}`)
    if (committee > 0) parts.push(`👥${committee}`)
    const { Text } = $.ui.resolve(e)
    return (
      <Text color="claude" wrap="truncate-end">
        {parts.join(' · ')}
      </Text>
    )
  })
}
