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
  ChairmanReport,
  ChairmanStatus,
} from '../types'
import {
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
  renderPaneRows,
  scopesOf,
  splitPath,
  staffKeyOfPlace,
  titleOf,
  titleText,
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
import { OPTION_DEFAULT_LOCALE, chairmanSection, isFallbackDepartment, isLocale, localeFromName, reminderOf, resolveLocale, spawnAddendum, stringsOf } from './i18n'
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
const blink = atom({ plugin: 'chairman', key: 'blink' } as const, true)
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

async function addReport($: StateDollar, id: string, status: 'done' | 'failed'): Promise<void> {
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
}

async function anyWorking($: StateDollar): Promise<boolean> {
  if (!(await read($, isOn))) return false
  if ((await read($, staff)).some(one => one.status === 'working')) return true
  return (await read($, engagements)).some(one => one.status === 'working')
}

async function stopBlink($: StateDollar): Promise<void> {
  blinker?.cancel()
  blinker = undefined
  if (!(await read($, blink))) await update($, blink, () => true)
}

async function tick($: ClockDollar): Promise<void> {
  try {
    if (!(await anyWorking($))) return await stopBlink($)
    await update($, blink, phase => !phase)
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

async function fireCommand($: AgentDollar, locale: Locale, verb: string, words: readonly string[]): Promise<Reply> {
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

async function disbandCommand($: AgentDollar, locale: Locale, verb: string, words: readonly string[]): Promise<Reply> {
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

async function clearDemo($: StateDollar): Promise<void> {
  await update($, staff, list => list.filter(one => one.demo !== true), { lasts: 'transcript' })
  await update($, reports, list => list.filter(one => one.demo !== true), { lasts: 'transcript' })
  await update($, engagements, list => list.filter(one => one.demo !== true), { lasts: 'transcript' })
}

async function seedDemo($: ClockDollar, locale: Locale): Promise<void> {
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
            proposedBy: { type: 'string', description: 'Who proposed it (an employee name), if not you.' },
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
    if (e.agentId !== undefined || next.origin.plugin !== 'engine') return next(e)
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
        await update($, staff, list => setStatus(list, one => one.agentId === e.agentId, status), { lasts: 'transcript' })
        if (e.status === 'failed' || isLongReport(e.text)) await degrade($, one => one.agentId === e.agentId)
        if (isIntern(member)) lingerIntern($, member.id)
        else if (e.parentAgentId === undefined) await addReport($, member.id, status)
      }
    } catch {}
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const locale = await localeOf($)
    const s = stringsOf(locale)
    const office = await officeOf($, locale)
    const phase = await read($, blink)
    const width = Math.max(20, e.props.bodyColumns)
    const room = Math.max(1, e.props.scroll.bodyRows - (office.isOn ? 0 : 1))
    const rows = renderPaneRows(office, width, locale, { rows: room })
    return (
      <Box flexDirection="column">
        {!office.isOn && <Text dimColor>{s.paneOffHint}</Text>}
        <Box flexDirection="column" overflowX="scroll">
          {rows.map(row => (
            <Text wrap="truncate-end">
              {row.text === '' ? ' ' : row.segments.map(segment => <Text {...textProps(segment, phase)}>{segment.text}</Text>)}
            </Text>
          ))}
        </Box>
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
