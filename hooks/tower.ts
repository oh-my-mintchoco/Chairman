import type { ChairmanEmployee, ChairmanEngagement, ChairmanOffice, ChairmanReport } from '../types'
import { CROWN, FIGURE_WIDTH, PARTNER_BODY, ceoFigure, figure, frameOf, mini, partnerFace } from './avatar'
import type { AvatarKit, Figure, Mood } from './avatar'
import {
  arrange,
  companyTitle,
  displayWidth,
  isIntern,
  isOverloaded,
  joinPath,
  latestReports,
  partnerName,
  positionLabel,
  positionsOf,
  splitPath,
  titleKeyOf,
  titleOf,
  titleStyleOf,
  titleText,
  truncate,
  truncateSegments,
  unitsOf,
} from './chart'
import type { ChartSegment, ChartStyle, ChartTone, Position, Unit } from './chart'
import { STAFF_KEYS, stringsOf } from './i18n'
import type { Locale, TitleKey } from './i18n'
import { viewOf } from './lift'
import type { Lift, LiftView, RideKind, Rider, Step } from './lift'
import { towerText } from './tower-text'
import type { TowerText } from './tower-text'

export type Seg = ChartSegment & { press?: string }

export type TowerRow = { text: string; tone: ChartTone; segments: Seg[] }

export type Room = { key: string; unit: Unit; title: string; people: ChairmanEmployee[]; part: number; parts: number }

export type Floor = { key: string; kind: 'lobby' | 'work' | 'ceo'; label: string; rooms: Room[]; band?: string; zone: string }

export type Plan = { floors: Floor[]; top: number; positions: Map<string, Position>; coordinator?: ChairmanEmployee }

export type Target = { key: string; label: string }

export type TowerInput = {
  office: ChairmanOffice
  locale: Locale
  kit: AvatarKit
  width: number
  rows: number
  off: ReadonlySet<string>
  lift?: Lift
  animate: boolean
  expanded?: ReadonlySet<string>
  desk?: readonly (readonly Seg[])[]
  deskSummary?: string
  elapsed?: (one: ChairmanEmployee) => string
  scroll?: number
  beat?: number
}

export type Tower = { rows: TowerRow[]; targets: Target[]; animated: boolean; plan: Plan; folded: number; scroll?: { offset: number; max: number } }

const ROOM_ROWS = 8
const ROOM_MAX = 40
const ROOM_MIN = 24
const SHAFT = FIGURE_WIDTH + 2
const LABEL = 4
const ANNEX_MIN = 14
const ANNEX_MAX = 24

const PLAIN: ChartStyle = {}
const DIM: ChartStyle = { dim: true }
const BOLD: ChartStyle = { bold: true }
const HEAD: ChartStyle = { color: 'claude', bold: true }
const REPORT: ChartStyle = { color: 'warning', bold: true }
const PARTNER: ChartStyle = { color: 'suggestion', bold: true }

const MOOD_STYLES: Readonly<Record<Mood, ChartStyle>> = {
  work: { color: 'claude' },
  done: { dim: true },
  rep: { color: 'claude', bold: true },
  fail: { color: 'error' },
}

function sameStyle(a: Seg, b: ChartStyle, press: string | undefined): boolean {
  return a.color === b.color && a.dim === b.dim && a.bold === b.bold && a.blink === b.blink && a.press === press
}

function textOf(segs: readonly Seg[]): string {
  return segs.map(one => one.text).join('')
}

class Out {
  readonly segs: Seg[] = []

  add(text: string, style: ChartStyle = PLAIN, press?: string): this {
    if (text === '') return this
    const last = this.segs[this.segs.length - 1]
    if (last !== undefined && sameStyle(last, style, press)) last.text += text
    else {
      const seg: Seg = { text }
      if (style.color !== undefined) seg.color = style.color
      if (style.dim === true) seg.dim = true
      if (style.bold === true) seg.bold = true
      if (style.blink === true) seg.blink = true
      if (press !== undefined) seg.press = press
      this.segs.push(seg)
    }
    return this
  }

  append(segs: readonly Seg[]): this {
    for (const one of segs) this.add(one.text, one, one.press)
    return this
  }

  get width(): number {
    return displayWidth(textOf(this.segs))
  }

  fit(width: number): Seg[] {
    return fit(this.segs, width)
  }
}

function fit(segs: readonly Seg[], width: number): Seg[] {
  const cut = truncateSegments(segs, width) as Seg[]
  const gap = width - displayWidth(textOf(cut))
  return gap > 0 ? new Out().append(cut).add(' '.repeat(gap)).segs : cut
}

function blank(width: number): Seg[] {
  return [{ text: ' '.repeat(Math.max(0, width)) }]
}

function leftRight(left: readonly Seg[], right: readonly Seg[], width: number, margin = 2): Seg[] {
  const rightWidth = displayWidth(textOf(right))
  if (rightWidth === 0 || rightWidth + margin + 4 > width) return fit(left, width)
  const room = width - rightWidth - margin
  return new Out().append(fit(left, room - 1)).add(' ').append(right).add(' '.repeat(margin)).fit(width)
}

export type Ctx = {
  t: TowerText
  locale: Locale
  kit: AvatarKit
  reporting: ReadonlySet<string>
  positions: ReadonlyMap<string, Position>
  hidden: ReadonlySet<string>
  vacant: ReadonlySet<string>
  waiting: ReadonlyMap<string, number>
  elapsed: (one: ChairmanEmployee) => string
  frame: number
}

export function moodOf(one: ChairmanEmployee, reporting: ReadonlySet<string>): Mood {
  if (one.status === 'failed') return 'fail'
  if (one.status === 'working') return 'work'
  return reporting.has(one.id) ? 'rep' : 'done'
}

function roomsOf(unit: Unit, icon: string | undefined, prefix: string): { unit: Unit; title: string }[] {
  const own = unit.members.length + unit.interns.length > 0 || unit.children.length === 0
  const mark = unit.icon ?? icon
  const name = `${prefix}${unit.name}`
  const self = own ? [{ unit, title: mark !== undefined ? `${mark} ${name}` : name }] : []
  const inner = unit.kind === 'office' ? `${unit.name}/` : ''
  return [...self, ...unit.children.flatMap(child => roomsOf(child, mark, inner))]
}

function partsOf(unit: Unit, title: string, hidden: ReadonlySet<string>): Room[] {
  const people = arrange(
    unit.members.filter(one => !hidden.has(one.id)),
    unit.interns,
  )
  const chunks: ChairmanEmployee[][] = [[]]
  let used = 0
  for (const one of people) {
    const cost = isIntern(one) ? 1 : 2
    if (used + cost > ROOM_ROWS && (chunks[chunks.length - 1]?.length ?? 0) > 0) {
      chunks.push([])
      used = 0
    }
    chunks[chunks.length - 1]?.push(one)
    used += cost
  }
  const key = unit.staffKey !== undefined ? `staff:${unit.staffKey}` : `${unit.kind}:${unit.path}`
  return chunks.map((chunk, i) => ({
    key: `${key}#${i + 1}`,
    unit,
    title: chunks.length > 1 ? `${title} ${i + 1}/${chunks.length}` : title,
    people: chunk,
    part: i + 1,
    parts: chunks.length,
  }))
}

function floorsOf(rooms: readonly Room[], key: string, label: string, zone: string): Floor[] {
  const count = Math.ceil(rooms.length / 2)
  return Array.from({ length: count }, (_, i) => ({
    key: `${key}#${i + 1}`,
    kind: 'work' as const,
    label: count > 1 ? `${label} ${i + 1}/${count}` : label,
    rooms: rooms.slice(i * 2, i * 2 + 2),
    zone,
  }))
}

const PLANS = new Map<string, Plan>()

function planKey(office: ChairmanOffice, hidden: ReadonlySet<string>, locale: Locale): string {
  return JSON.stringify([
    locale,
    [...hidden].sort(),
    office.staff,
    office.hired,
    office.fired ?? null,
    office.interns ?? null,
    office.mainModel ?? null,
    (office.reports ?? []).map(one => [one.id, one.department, one.partner ?? null]),
  ])
}

export function planOf(office: ChairmanOffice, hidden: ReadonlySet<string>, locale: Locale): Plan {
  const key = planKey(office, hidden, locale)
  const known = PLANS.get(key)
  if (known !== undefined) return known
  const plan = buildPlan(office, hidden, locale)
  if (PLANS.size >= 16) PLANS.clear()
  PLANS.set(key, plan)
  return plan
}

function buildPlan(office: ChairmanOffice, hidden: ReadonlySet<string>, locale: Locale): Plan {
  const s = stringsOf(locale)
  const t = towerText(locale)
  const reportPaths = (office.reports ?? []).filter(one => one.partner === undefined).map(one => joinPath(splitPath(one.department)))
  const roots = unitsOf(office, { reportPaths, s })
  const positions = positionsOf(office)
  const floors: Floor[] = [{ key: 'lobby', kind: 'lobby', label: t.lobby, rooms: [], zone: 'lobby' }]
  const division = (unit: Unit, zone: string): Floor[] =>
    floorsOf(
      roomsOf(unit, undefined, '').flatMap(one => partsOf(one.unit, one.title, hidden)),
      `${unit.kind}:${unit.path}`,
      unit.name,
      zone,
    )
  for (const unit of roots.filter(one => one.kind === 'division')) floors.push(...division(unit, 'main'))
  const affiliates = roots.filter(one => one.kind === 'affiliate')
  for (const unit of affiliates) {
    const group = unit.children.flatMap(child => division(child, `affiliate:${unit.path}`))
    const ceo = unit.staff.find(one => positions.get(one.id) === 'affiliateCeo')
    const band = `🏢 ${unit.name}${ceo !== undefined ? ` · ${s.positions.affiliateCeo} ${ceo.name ?? ceo.rank}` : ''}`
    const first = group[0]
    if (first !== undefined) group[0] = { ...first, band }
    floors.push(...group)
  }
  const staffRooms = STAFF_KEYS.flatMap(key => roots.filter(one => one.kind === 'staff' && one.staffKey === key)).flatMap(unit =>
    roomsOf(unit, unit.icon, '').flatMap(one => partsOf(one.unit, one.title, hidden)),
  )
  floors.push(...floorsOf(staffRooms, 'staff', t.staffFloor, 'staff'))
  floors.push({ key: 'ceo', kind: 'ceo', label: '', rooms: [], zone: 'ceo' })
  const coordinator =
    affiliates.length >= 2 ? office.staff.find(one => positions.get(one.id) === 'coordinator' && one.status !== 'fired') : undefined
  return { floors, top: floors.length - 1, positions, ...(coordinator !== undefined ? { coordinator } : {}) }
}

export function floorOfMember(plan: Plan, id: string, path?: string): number {
  const at = plan.floors.findIndex(floor => floor.rooms.some(room => room.people.some(one => one.id === id) || room.unit.members.some(one => one.id === id)))
  if (at >= 0) return at
  if (path === undefined) return 0
  const key = joinPath(splitPath(path))
  const near = plan.floors.findIndex(floor => floor.rooms.some(room => room.unit.path === key))
  return near >= 0 ? near : 0
}

function roomOff(room: Room, ctx: Ctx): number {
  if (room.part !== 1) return 0
  return room.unit.members.filter(one => ctx.hidden.has(one.id)).length
}

function roomReporting(room: Room, ctx: Ctx): number {
  return room.people.filter(one => ctx.reporting.has(one.id)).length
}

function floorFlags(floor: Floor, ctx: Ctx): { reporting: boolean; working: boolean; failed: boolean; done: boolean } {
  const people = floor.rooms.flatMap(room => room.people)
  return {
    reporting: people.some(one => ctx.reporting.has(one.id) || ctx.vacant.has(one.id) || ctx.waiting.has(one.id)),
    working: people.some(one => one.status === 'working'),
    failed: people.some(one => one.status === 'failed'),
    done: people.length > 0,
  }
}

function floorActivity(floor: Floor, ctx: Ctx): number {
  return floor.rooms.flatMap(room => room.people).filter(one => one.status === 'working' || ctx.reporting.has(one.id) || ctx.waiting.has(one.id)).length
}

export function floorPriority(floor: Floor, ctx: Ctx): number {
  const flags = floorFlags(floor, ctx)
  if (flags.reporting) return 4
  if (flags.working) return 3
  if (flags.failed) return 2
  return flags.done ? 1 : 0
}

const OVERLOAD_MARK = '🚨'

const OVERLOAD: ChartStyle = { color: 'warning', bold: true }

function nameSegs(out: Out, one: ChairmanEmployee, ctx: Ctx): Out {
  const key = titleKeyOf(one)
  const style = titleStyleOf(key)
  if (one.name !== undefined && one.name !== '') out.add(one.name, style.name).add(' ')
  out.add(one.rank, style.rank)
  const position = ctx.positions.get(one.id)
  if (position !== undefined) out.add(' · ').add(positionLabel(position, one, stringsOf(ctx.locale)), { ...style.rank, bold: true })
  if ((one.reengaged ?? 0) > 0) out.add(' ').add(`↻${one.reengaged ?? 0}`, { color: 'suggestion' })
  if (isOverloaded(one)) out.add(' ').add(OVERLOAD_MARK, OVERLOAD)
  return out
}

function figureSegs(out: Out, fig: Figure, mood: Mood, row: 0 | 1): Out {
  const style = MOOD_STYLES[mood]
  if (row === 0) return out.add(fig.face, style)
  return out.add(fig.legs[0], style).add(fig.legs[1], fig.bare ? style : PLAIN).add(fig.legs[2], style)
}

function personRows(one: ChairmanEmployee, width: number, ctx: Ctx, compact: boolean): Seg[][] {
  const t = ctx.t
  if (isIntern(one)) {
    const mood = one.status === 'working' ? 'work' : one.status === 'failed' ? 'fail' : 'done'
    const out = new Out().add('  ').add(` ${mini(mood, ctx.kit, ctx.frame)} `, MOOD_STYLES[mood]).add('  ')
    if (one.name !== undefined) out.add(one.name, DIM).add(' ')
    out.add(t.intern, DIM).add(' · ').add(one.task, one.status === 'working' ? PLAIN : DIM)
    return [out.fit(width)]
  }
  if (ctx.vacant.has(one.id)) {
    const out = new Out().add('  ').add(' ····· ', DIM).add('  ')
    nameSegs(out, one, ctx).add(` · ${t.boarding}`, DIM)
    return compact ? [out.fit(width)] : [out.fit(width), blank(width)]
  }
  const mood = moodOf(one, ctx.reporting)
  const place = ctx.waiting.get(one.id)
  if (compact && one.status === 'working' && !ctx.reporting.has(one.id)) {
    const out = new Out().add('  ').add(` ${mini('work', ctx.kit, ctx.frame)} `, MOOD_STYLES.work).add('  ')
    nameSegs(out, one, ctx).add(' · ').add(one.task)
    return [out.fit(width)]
  }
  const fig = figure(place !== undefined ? 'rep' : mood, titleKeyOf(one), ctx.kit, ctx.frame)
  const top = figureSegs(new Out().add('  '), fig, place !== undefined ? 'rep' : mood, 0).add('  ')
  nameSegs(top, one, ctx)
  if (place !== undefined) top.add('  ').add('📨⏳', REPORT)
  else if (ctx.reporting.has(one.id)) top.add('  ').add('📨', REPORT)
  else if (one.status === 'done') top.add('  ☕')
  const bottom = figureSegs(new Out().add('  '), fig, place !== undefined ? 'rep' : mood, 1).add('  ')
  if (one.status === 'working') bottom.add(one.task)
  else if (one.status === 'failed') bottom.add(`${t.failedMark} · ${one.task}`, { color: 'error' })
  else if (place !== undefined) bottom.add(`${t.doneMark} · ${t.queued(place)}`, DIM)
  else if (ctx.reporting.has(one.id)) bottom.add(`${t.doneMark} · ${t.reported}`, BOLD)
  else {
    const elapsed = ctx.elapsed(one)
    bottom.add(`${t.doneMark} · ${elapsed !== '' ? elapsed : one.task}`, DIM)
  }
  return [top.fit(width), bottom.fit(width)]
}

type Density = { spaced: boolean; roof: boolean; fold: ReadonlySet<number>; collapse: boolean; merge: boolean; mini: boolean }

function headerSegs(room: Room, width: number, ctx: Ctx, press: boolean): Seg[] {
  const right = new Out()
  const reporting = roomReporting(room, ctx)
  if (reporting > 0) right.add(`📨 ${reporting}`, REPORT)
  const off = roomOff(room, ctx)
  if (off > 0) {
    if (reporting > 0) right.add('  ')
    right.add(ctx.t.offDuty(off), DIM)
  }
  const style = reporting > 0 ? HEAD : BOLD
  const left = new Out().add('  ').add(room.title, style, press ? `room:${room.key}` : undefined)
  return leftRight(left.segs, right.segs, width)
}

function roomRows(room: Room, width: number, ctx: Ctx, density: Density, press: boolean): Seg[][] {
  const rows: Seg[][] = [headerSegs(room, width, ctx, press)]
  let done = 0
  let interns = 0
  const keep = room.people.filter(one => {
    if (!density.collapse) return true
    const quiet = one.status === 'done' && !ctx.reporting.has(one.id) && !ctx.vacant.has(one.id) && !ctx.waiting.has(one.id)
    if (quiet && isIntern(one)) interns++
    else if (quiet) done++
    return !quiet
  })
  keep.forEach((one, i) => {
    if (density.spaced && i > 0) rows.push(blank(width))
    rows.push(...personRows(one, width, ctx, density.mini))
  })
  if (done + interns > 0) {
    const parts = [...(done > 0 ? [ctx.t.done(done)] : []), ...(interns > 0 ? [ctx.t.interns(interns)] : [])]
    rows.push(new Out().add(`  ▸ ${parts.join(' · ')}`, DIM).fit(width))
  }
  return rows
}

function roomSummary(rooms: readonly Room[], ctx: Ctx): string {
  const people = rooms.flatMap(room => room.people)
  const marks: string[] = []
  const working = people.filter(one => one.status === 'working').length
  const done = people.filter(one => one.status === 'done').length
  const failed = people.filter(one => one.status === 'failed').length
  const reporting = people.filter(one => ctx.reporting.has(one.id)).length
  if (working > 0) marks.push(`●${working}`)
  if (done > 0) marks.push(`✓${done}`)
  if (failed > 0) marks.push(`✗${failed}`)
  if (reporting > 0) marks.push(`📨${reporting}`)
  const off = rooms.reduce((sum, room) => sum + roomOff(room, ctx), 0)
  if (off > 0) marks.push(ctx.t.offDuty(off))
  return marks.length > 0 ? marks.join(' ') : '─'
}

function labelOf(index: number, last?: number): string {
  if (last === undefined || last === index) {
    const text = `${index + 1}F`
    return text.length >= LABEL ? text.slice(0, LABEL) : text.length === 3 ? `${text} ` : ` ${text} `
  }
  const range = `${index + 1}-${last + 1}F`
  if (range.length <= LABEL) return range.padEnd(LABEL, ' ')
  return `${index + 1}F+`.padEnd(LABEL, ' ').slice(0, LABEL)
}

type Line =
  | { kind: 'top' }
  | { kind: 'sep'; label: string; up: boolean; down: boolean }
  | { kind: 'band'; label: string; up: boolean; down?: boolean; next?: string }
  | { kind: 'body'; floor: number; floors: number[]; first: boolean; segs: Seg[]; folded: boolean; lobby?: boolean; more?: boolean }

type Entry =
  | { kind: 'top' }
  | { kind: 'sep'; label: string; up: boolean; down: boolean }
  | { kind: 'band'; label: string; up: boolean; down?: boolean; next?: string }
  | { kind: 'ceo'; floor: number }
  | { kind: 'fold'; floor: number; last: number }
  | { kind: 'floor'; floor: number; lobby: boolean }

type Geo = { pad: number; shaft: number; inner: number; room: number; twoCol: boolean; annex: 'right' | 'below' | 'none'; annexWidth: number }

function geoOf(width: number, annex: number, animate: boolean): Geo {
  const pad = width >= 80 ? 2 : 1
  const shaft = animate ? SHAFT : 0
  const fixed = pad + 1 + LABEL + 1 + 1 + (shaft > 0 ? shaft + 1 : 0)
  const right = annex > 0 && width - fixed - annex - 2 >= ROOM_MIN * 2 + 1
  const avail = Math.max(16, width - fixed - (right ? annex + 2 : 0))
  if (avail >= ROOM_MIN * 2 + 1) {
    const room = Math.min(ROOM_MAX, Math.floor((avail - 1) / 2))
    return { pad, shaft, inner: room * 2 + 1, room, twoCol: true, annex: right ? 'right' : annex > 0 ? 'below' : 'none', annexWidth: annex }
  }
  const inner = Math.min(avail, ROOM_MAX * 2 + 1)
  return { pad, shaft, inner, room: inner, twoCol: false, annex: annex > 0 ? 'below' : 'none', annexWidth: annex }
}

function ceoRows(input: TowerInput, plan: Plan, ctx: Ctx, geo: Geo, density: Density, view: Overlay): Seg[][] {
  const t = ctx.t
  const office = input.office
  const regulars = office.staff.filter(one => !isIntern(one) && one.status !== 'fired')
  const count = (status: ChairmanEmployee['status']): number => regulars.filter(one => one.status === status).length
  const interns = office.staff.filter(one => isIntern(one) && one.status === 'working').length
  const items = [t.working(count('working')), t.done(count('done')), ...(count('failed') > 0 ? [t.failed(count('failed'))] : []), ...(interns > 0 ? [t.interns(interns)] : [])]
  const counts = items.join(' · ')
  const tight = items.map(one => one.replace(/\s+(?=\d)/g, ''))
  const tally = (avail: number): string => {
    const whole = [items.join(' · '), tight.join(' · '), tight.join(' ')].find(text => displayWidth(text) <= avail)
    if (whole !== undefined) return whole
    for (let k = tight.length - 1; k > 0; k--) {
      const text = `${tight.slice(0, k).join(' ')} …`
      if (displayWidth(text) <= avail) return text
    }
    return items[0] ?? ''
  }
  const mood: Mood = view.delivering ? 'rep' : 'work'
  const fig = ceoFigure(mood, ctx.kit)
  const wide = geo.inner >= 56
  const mode = office.isOn ? (office.isAuto === true ? ` · ${wide ? t.autoLong : t.autoShort}` : '') : ` · ${t.modeOff}`
  const reports = Math.max(0, (office.reports ?? []).length - view.undelivered.size)
  const reportStyle: ChartStyle = view.delivering ? REPORT : reports > 0 ? { bold: true } : DIM
  const crown = new Out().add(`    ${CROWN}     `).add(t.ceo, BOLD).add(mode, office.isOn ? PLAIN : DIM)
  const face = figureSegs(new Out().add('  '), fig, mood, 0).add('  ')
  const legs = figureSegs(new Out().add('  '), fig, mood, 1).add('  ')
  const coordinator = plan.coordinator
  const edge = (out: Out): Seg[] => new Out().append(out.fit(geo.inner - 1)).add(' ').segs
  const below = (): Seg[] => edge(legs.add(tally(geo.inner - 1 - legs.width)))
  if (wide) {
    const note: Seg[] = [{ text: t.reportsIn(reports), ...reportStyle }]
    const beside = geo.inner - displayWidth(textOf(note)) - 3 - face.width
    const head = leftRight(crown.segs, input.deskSummary !== undefined ? [{ text: input.deskSummary, bold: true }] : [], geo.inner)
    if (displayWidth(counts) <= beside) {
      return [head, leftRight(face.add(counts).segs, note, geo.inner), edge(coordinator !== undefined ? nameSegs(legs.add(`${t.coordinator} `, BOLD), coordinator, ctx) : legs)]
    }
    if (coordinator === undefined) return [head, leftRight(face.segs, note, geo.inner), below()]
    return [head, leftRight(face.add(tally(beside)).segs, note, geo.inner), edge(nameSegs(legs.add(`${t.coordinator} `, BOLD), coordinator, ctx))]
  }
  const desk = input.deskSummary !== undefined ? `${input.deskSummary} · ` : ''
  return [edge(crown), edge(face.add(desk).add(t.reportsShort(reports), reportStyle)), below()]
}

function lobbyRows(input: TowerInput, ctx: Ctx, geo: Geo, density: Density, view: Overlay): Seg[][] {
  return lobbyLines(input, ctx, geo.inner - 1, density, view).map(segs => new Out().append(segs).add(' ').segs)
}

function lobbyLines(input: TowerInput, ctx: Ctx, width: number, density: Density, view: Overlay): Seg[][] {
  const t = ctx.t
  const title = new Out().add(`  ${t.lobby}`, BOLD)
  const walker = view.step?.rider === 'lobby' ? view.rider : undefined
  if (walker !== undefined) {
    const at = Math.max(title.width + 2, Math.floor(width / 2) - 8)
    title.add(' '.repeat(at - title.width)).add(mini(walker.mood, ctx.kit, ctx.frame), MOOD_STYLES[walker.mood]).add(' ')
    title.add(view.kind === 'in' ? `<< ${t.arriving}` : t.toDoor, DIM)
  }
  const rows: Seg[][] = [title.fit(width)]
  const names = input.office.partnerNames ?? {}
  const delivered = (input.office.reports ?? []).filter(one => !view.undelivered.has(one.id))
  const shown = latestReports(delivered, density.spaced ? 3 : 1)
  const head = `📨 ${t.mailbox}`
  if (shown.length === 0) rows.push(new Out().add(`  ${head}   `).add(t.mailEmpty, DIM).fit(width))
  shown.forEach((report, i) => {
    const out = new Out().add('  ').add(i === 0 ? head : ' '.repeat(displayWidth(head))).add('   ')
    out.add(whoOf(report, input.locale, names), BOLD).add(` — ${report.task}`)
    if (report.status === 'failed') out.add(` ✗`, { color: 'error', bold: true })
    if (!density.spaced && delivered.length > 1) out.add(` ${t.more(delivered.length - 1)}`, DIM)
    rows.push(out.fit(width))
  })
  for (const desk of input.desk ?? []) rows.push(new Out().add('  ').append(desk).fit(width))
  return rows
}

function whoOf(report: ChairmanReport, locale: Locale, names: Readonly<Record<string, string>>): string {
  if (report.partner !== undefined) return partnerName(report.partner, names)
  const rank = titleText(report.titleKey ?? titleOf(report.model, report.effort), locale)
  return [report.name, rank].filter(part => part !== undefined && part !== '').join(' ')
}

type Overlay = {
  step?: Step
  kind?: RideKind
  rider?: Rider
  riderFloor: number
  car: number
  waitingCount: number
  vacant: Set<string>
  undelivered: Set<string>
  delivering: boolean
}

function overlayOf(lift: LiftView | undefined, top: number): Overlay {
  const vacant = new Set<string>()
  const undelivered = new Set<string>()
  if (lift === undefined) return { riderFloor: -1, car: top, waitingCount: 0, vacant, undelivered, delivering: false }
  const step = lift.step
  const trip = lift.trip
  for (const ride of lift.waiting) if (ride.kind === 'report') undelivered.add(ride.rider.id)
  if (trip !== undefined && step !== undefined) {
    if (step.vacant && trip.ride.kind !== 'fired') vacant.add(trip.ride.rider.id)
    if (trip.ride.kind === 'report' && !step.delivered) undelivered.add(trip.ride.rider.id)
  }
  return {
    ...(step !== undefined ? { step } : {}),
    ...(trip !== undefined ? { kind: trip.ride.kind, rider: trip.ride.rider } : {}),
    riderFloor: trip?.floor ?? -1,
    car: lift.car,
    waitingCount: lift.waiting.length,
    vacant,
    undelivered,
    delivering: step?.delivered === true,
  }
}

function personHeight(one: ChairmanEmployee, ctx: Ctx, density: Density): number {
  if (isIntern(one)) return 1
  if (ctx.vacant.has(one.id)) return density.mini ? 1 : 2
  if (density.mini && one.status === 'working' && !ctx.reporting.has(one.id)) return 1
  return 2
}

function isQuiet(one: ChairmanEmployee, ctx: Ctx): boolean {
  return one.status === 'done' && !ctx.reporting.has(one.id) && !ctx.vacant.has(one.id) && !ctx.waiting.has(one.id)
}

function roomHeight(room: Room, ctx: Ctx, density: Density): number {
  let rows = 1
  let quiet = 0
  let shown = 0
  for (const one of room.people) {
    if (density.collapse && isQuiet(one, ctx)) {
      quiet++
      continue
    }
    rows += personHeight(one, ctx, density) + (density.spaced && shown > 0 ? 1 : 0)
    shown++
  }
  return rows + (quiet > 0 ? 1 : 0)
}

function bodyHeight(floor: Floor, geo: Geo, ctx: Ctx, density: Density): number {
  if (floor.rooms.length === 0) return 1
  if (!geo.twoCol) return floor.rooms.reduce((sum, room) => sum + roomHeight(room, ctx, density), 0) + floor.rooms.length - 1
  const [left, right] = floor.rooms
  if (left === undefined) return 1
  if (right === undefined) return roomHeight(left, ctx, density)
  return Math.max(roomHeight(left, ctx, density), roomHeight(right, ctx, density))
}

function ceoHeight(): number {
  return 3
}

function lobbyHeight(input: TowerInput, density: Density, view: Overlay): number {
  const delivered = (input.office.reports ?? []).filter(one => !view.undelivered.has(one.id))
  return 1 + Math.max(1, latestReports(delivered, density.spaced ? 3 : 1).length) + (input.desk?.length ?? 0)
}

const BODIES = new Map<string, Seg[][]>()

function bodyKey(floor: Floor, geo: Geo, ctx: Ctx, density: Density, press: boolean): string {
  return JSON.stringify([
    geo.inner,
    geo.room,
    geo.twoCol,
    density.spaced,
    density.collapse,
    density.mini,
    press,
    ctx.kit,
    ctx.locale,
    ctx.frame,
    floor.rooms.map(room => [
      room.key,
      room.title,
      roomOff(room, ctx),
      room.people.map(one => [one, ctx.positions.get(one.id) ?? '', ctx.reporting.has(one.id), ctx.vacant.has(one.id), ctx.waiting.get(one.id) ?? 0, ctx.elapsed(one)]),
    ]),
  ])
}

function floorBody(floor: Floor, geo: Geo, ctx: Ctx, density: Density, press: boolean): Seg[][] {
  const key = bodyKey(floor, geo, ctx, density, press)
  const known = BODIES.get(key)
  if (known !== undefined) return known
  const body = drawBody(floor, geo, ctx, density, press)
  if (BODIES.size >= 256) BODIES.clear()
  BODIES.set(key, body)
  return body
}

function padded(room: Room, width: number, ctx: Ctx, density: Density, press: boolean): Seg[][] {
  return roomRows(room, width - 1, ctx, density, press).map(segs => new Out().append(segs).add(' ').segs)
}

function drawBody(floor: Floor, geo: Geo, ctx: Ctx, density: Density, press: boolean): Seg[][] {
  if (floor.rooms.length === 0) return [blank(geo.inner)]
  if (!geo.twoCol) {
    const rows: Seg[][] = []
    floor.rooms.forEach((room, i) => {
      if (i > 0) rows.push(new Out().add(`  ${'┄'.repeat(Math.max(0, geo.inner - 4))}  `, DIM).fit(geo.inner))
      rows.push(...padded(room, geo.inner, ctx, density, press))
    })
    return rows
  }
  const [left, right] = floor.rooms
  if (left === undefined) return [blank(geo.inner)]
  if (right === undefined) return padded(left, geo.inner, ctx, density, press)
  const a = padded(left, geo.room, ctx, density, press)
  const b = padded(right, geo.room, ctx, density, press)
  const height = Math.max(a.length, b.length)
  return Array.from({ length: height }, (_, i) => new Out().append(a[i] ?? blank(geo.room)).add('│').append(b[i] ?? blank(geo.room)).segs)
}

function divided(floor: Floor | undefined, geo: Geo): boolean {
  return floor !== undefined && geo.twoCol && floor.kind === 'work' && floor.rooms.length >= 2
}

function sepLabel(floor: Floor): string {
  if (floor.kind !== 'work') return ''
  const only = floor.rooms.length === 1 ? floor.rooms[0] : undefined
  const home = floor.key.slice(0, floor.key.lastIndexOf('#'))
  if (only !== undefined && only.unit.staffKey === undefined && `${only.unit.kind}:${only.unit.path}` === home && only.parts === 1 && floor.label === only.unit.name) return ''
  return floor.label
}

function entriesOf(plan: Plan, geo: Geo, density: Density): Entry[] {
  const entries: Entry[] = [{ kind: 'top' }]
  const floors = plan.floors
  let above: { floor?: Floor; folded: boolean } = { folded: false }
  const afterBand = (): boolean => entries[entries.length - 1]?.kind === 'band'
  for (let i = plan.top; i >= 0; i--) {
    const floor = floors[i]
    if (floor === undefined) continue
    if (floor.kind === 'ceo') {
      entries.push({ kind: 'ceo', floor: i })
      above = { floor, folded: false }
      continue
    }
    if (density.fold.has(i)) {
      let last = i
      if (density.merge) {
        while (last - 1 >= 1 && density.fold.has(last - 1) && floors[last]?.band === undefined && floors[last - 1]?.zone === floor.zone) last--
      }
      if (!above.folded && !afterBand()) entries.push({ kind: 'sep', label: '', up: divided(above.floor, geo), down: false })
      entries.push({ kind: 'fold', floor: i, last })
      const band = floors.slice(last, i + 1).find(one => one.band !== undefined)?.band
      if (band !== undefined) {
        entries.push({ kind: 'band', label: band, up: false })
        above = { folded: false }
      } else above = { folded: true }
      i = last
      continue
    }
    const band = entries[entries.length - 1]
    if (band?.kind === 'band') {
      if (floor.kind !== 'lobby' && floor.label !== '') band.next = floor.label
      band.down = divided(floor, geo)
    } else entries.push({ kind: 'sep', label: sepLabel(floor), up: !above.folded && divided(above.floor, geo), down: divided(floor, geo) })
    entries.push({ kind: 'floor', floor: i, lobby: floor.kind === 'lobby' })
    if (floor.band !== undefined) {
      entries.push({ kind: 'band', label: floor.band, up: divided(floor, geo) })
      above = { folded: false }
    } else above = { floor, folded: false }
  }
  return entries
}

function entryHeight(entry: Entry, input: TowerInput, plan: Plan, geo: Geo, ctx: Ctx, density: Density, view: Overlay): number {
  if (entry.kind === 'ceo') return ceoHeight()
  if (entry.kind !== 'floor') return 1
  if (entry.lobby) return lobbyHeight(input, density, view)
  const floor = plan.floors[entry.floor]
  return floor === undefined ? 0 : bodyHeight(floor, geo, ctx, density)
}

function foldSegs(plan: Plan, i: number, last: number, geo: Geo, ctx: Ctx, press: boolean): Seg[] {
  const group = plan.floors.slice(last, i + 1)
  const label = group.map(one => one.label).join(' · ')
  const keys = group.map(one => one.key).join(',')
  const out = new Out().add('  ').add(`▸ ${label}`, DIM, press ? `floor:${keys}` : undefined).add('  ')
  const rooms = group.flatMap(one => one.rooms)
  if (group.length === 1) out.add(rooms.map(room => `${room.title} ${roomSummary([room], ctx)}`).join('  ·  ') || '─', DIM)
  else out.add(roomSummary(rooms, ctx), DIM)
  return out.fit(geo.inner)
}

function linesOf(entries: readonly Entry[], input: TowerInput, plan: Plan, geo: Geo, ctx: Ctx, density: Density, view: Overlay, press: boolean): Line[] {
  const lines: Line[] = []
  for (const entry of entries) {
    if (entry.kind === 'top' || entry.kind === 'sep' || entry.kind === 'band') lines.push(entry)
    else if (entry.kind === 'ceo') {
      ceoRows(input, plan, ctx, geo, density, view).forEach((segs, r) => lines.push({ kind: 'body', floor: entry.floor, floors: [entry.floor], first: r === 0, segs, folded: false }))
    } else if (entry.kind === 'fold') {
      const range = Array.from({ length: entry.floor - entry.last + 1 }, (_, k) => entry.last + k)
      lines.push({ kind: 'body', floor: entry.last, floors: range, first: true, segs: foldSegs(plan, entry.floor, entry.last, geo, ctx, press), folded: true })
    } else {
      const floor = plan.floors[entry.floor]
      if (floor === undefined) continue
      const body = entry.lobby ? lobbyRows(input, ctx, geo, density, view) : floorBody(floor, geo, ctx, density, press)
      body.forEach((segs, r) => lines.push({ kind: 'body', floor: entry.floor, floors: [entry.floor], first: r === 0, segs, folded: false, ...(entry.lobby ? { lobby: true } : {}) }))
    }
  }
  return lines
}

function sepText(label: string, width: number, at: number | undefined, up: boolean, down: boolean, line: string): string {
  const junction = at !== undefined && (up || down) ? (line === '═' ? (up && down ? '╪' : up ? '╧' : '╤') : up && down ? '┼' : up ? '┴' : '┬') : line
  const stop = at ?? width
  const head = label !== '' ? truncate(`${line} ${label} `, Math.max(0, stop - 1)) : ''
  const left = head + line.repeat(Math.max(0, stop - displayWidth(head)))
  return at === undefined ? left : left + junction + line.repeat(Math.max(0, width - at - 1))
}

function bandSegs(label: string, next: string | undefined, width: number, at: number | undefined, up: boolean, down: boolean): Seg[] {
  const text = sepText(label, width, at, up, down, '═')
  if (next === undefined) return [{ text, ...HEAD }]
  const head = displayWidth(sepText(label, width, undefined, false, false, '═').replace(/═+$/, ''))
  const start = Math.max(head + 2, at !== undefined && at < width ? at + 2 : 0)
  const room = width - start - 1
  if (room < 4) return [{ text, ...HEAD }]
  const tail = truncate(` ${next} `, room)
  const chars = [...text]
  const keep = chars.length - displayWidth(tail) - 1
  return [{ text: chars.slice(0, keep).join(''), ...HEAD }, { text: tail, ...DIM }, { text: chars.slice(chars.length - 1).join(''), ...HEAD }]
}

function fitText(text: string, width: number): string {
  return textOf(fit([{ text }], width))
}

function carCell(view: Overlay, kit: AvatarKit, row: 0 | 1, tall: boolean, frame: number, keyOf: (id: string) => TitleKey | undefined): Seg[] {
  const step = view.step
  const door = step?.door ?? 'closed'
  const rider = step?.rider === 'car' ? view.rider : undefined
  const out = new Out()
  const empty = ' '.repeat(FIGURE_WIDTH)
  if (rider === undefined && door !== 'deliver' && door !== 'box') {
    const wall = door === 'open' ? `──${' '.repeat(FIGURE_WIDTH - 4)}──` : '─'.repeat(FIGURE_WIDTH)
    if (!tall) return out.add(`[${wall}]`, DIM).segs
    return out.add(row === 0 ? `┌${wall}┐` : `└${wall}┘`, DIM).segs
  }
  if (!tall) {
    const face = rider !== undefined ? ` ${mini(rider.mood, kit, frame)} ` : empty
    const style = rider !== undefined ? MOOD_STYLES[rider.mood] : PLAIN
    if (door === 'deliver') return out.add('📨', REPORT).add(face, style).segs
    if (door === 'box') return out.add('📦').add(face, style).segs
    return out.add(door === 'open' ? ' ' : '[').add(face, style).add(']').segs
  }
  const fig = rider !== undefined ? figure(rider.mood, rider.titleKey ?? keyOf(rider.id), kit) : undefined
  const piece = new Out()
  if (fig !== undefined && rider !== undefined) figureSegs(piece, fig, rider.mood, row)
  else piece.add(empty)
  if (door === 'deliver' || door === 'box') {
    if (row === 0) return out.add(door === 'deliver' ? '📨' : '📦', door === 'deliver' ? REPORT : PLAIN).append(piece.segs).segs
    return out.add('  ').append(piece.segs).segs
  }
  return out.add(door === 'open' ? ' ' : '[').append(piece.segs).add(']').segs
}

function roofCell(view: Overlay): string {
  const dir = view.step?.dir ?? ''
  const mark = dir !== '' ? dir : view.waitingCount > 0 ? `+${view.waitingCount}` : ''
  const core = `[${view.car + 1}F]${mark}`
  const text = core.length < SHAFT ? `─${core}` : core.slice(0, SHAFT)
  return text.padEnd(SHAFT, '─')
}

function topLine(geo: Geo, posts: readonly number[]): string {
  const inner = [...'─'.repeat(geo.inner)]
  const start = geo.pad + 1 + LABEL + 1
  for (const col of posts) if (col - start >= 1 && col - start < geo.inner - 1) inner[col - start] = '┴'
  return `╭${'─'.repeat(LABEL)}┬${inner.join('')}`
}

function assemble(lines: readonly Line[], geo: Geo, view: Overlay | undefined, kit: AvatarKit, posts: readonly number[], frame: number, keyOf: (id: string) => TitleKey | undefined): Seg[][] {
  const pad = ' '.repeat(geo.pad)
  const at = geo.twoCol ? geo.room : undefined
  const carRows = new Map<number, 0 | 1>()
  let tall = true
  if (view !== undefined) {
    const rows = lines.map((line, i) => ({ line, i })).filter(({ line }) => line.kind === 'body' && line.floors.includes(view.car))
    const first = rows[0]
    if (first !== undefined) {
      carRows.set(first.i, 0)
      const second = rows[1]
      tall = first.line.kind === 'body' && !first.line.folded && second !== undefined
      if (tall && second !== undefined) carRows.set(second.i, 1)
    }
  }
  return lines.map((line, i) => {
    const out = new Out().add(pad)
    if (line.kind === 'top') {
      out.add(topLine(geo, posts))
      if (view !== undefined && geo.shaft > 0) out.add('┬').add(roofCell(view), view.step !== undefined ? HEAD : PLAIN)
      return out.add('╮').segs
    }
    if (line.kind === 'sep') out.add(`├${'─'.repeat(LABEL)}┼${sepText(line.label, geo.inner, at, line.up, line.down, '─')}┤`)
    else if (line.kind === 'band') out.add(`╞${'═'.repeat(LABEL)}╪`).append(bandSegs(line.label, line.next, geo.inner, at, line.up, line.down === true)).add('╡')
    else if (line.more === true) out.add(`┆${' '.repeat(LABEL)}┆`, DIM).append(line.segs).add('┆', DIM)
    else out.add(`│${line.first ? labelOf(line.floors[0] ?? line.floor, line.floors[line.floors.length - 1]) : ' '.repeat(LABEL)}│`).append(line.segs).add('│')
    if (view !== undefined && geo.shaft > 0) {
      const slot = carRows.get(i)
      out.append(slot !== undefined ? carCell(view, kit, slot, tall, frame, keyOf) : blank(SHAFT)).add('│')
    }
    return out.segs
  })
}

function partnerRows(input: TowerInput, ctx: Ctx): { right: string[][]; below: Seg[][]; width: number } {
  const engagements = (input.office.engagements ?? []).filter(one => one.status !== 'terminated')
  if (engagements.length === 0) return { right: [], below: [], width: 0 }
  const t = ctx.t
  const names = input.office.partnerNames ?? {}
  const reported = new Set((input.office.reports ?? []).map(one => one.id))
  const order: string[] = []
  for (const one of engagements) if (!order.includes(one.partner)) order.push(one.partner)
  const entries = order.map(id => {
    const list = engagements.filter(one => one.partner === id).sort((a, b) => b.seq - a.seq)
    const latest = list[0] as ChairmanEngagement
    const mood: Mood = reported.has(latest.id) ? 'rep' : latest.status === 'failed' ? 'fail' : latest.status === 'delivered' ? 'done' : 'work'
    const state =
      latest.status === 'working'
        ? t.partnerWorking
        : latest.status === 'delivered'
          ? latest.review === 'pending'
            ? `${t.delivered} · ${stringsOf(ctx.locale).reviewPending}`
            : t.delivered
          : latest.status === 'failed'
            ? t.partnerFailed
            : t.contracts(list.length)
    return { id, mood, name: partnerName(id, names), state, latest }
  })
  const lines: [string, string, Mood][] = []
  for (const one of entries) {
    lines.push([partnerFace(one.mood), one.name, one.mood])
    lines.push([PARTNER_BODY, one.state, one.mood])
  }
  const only = entries.length === 1 ? entries[0] : undefined
  const extra = only === undefined ? [] : ['', only.latest.task, ...(only.latest.department !== undefined ? [stringsOf(ctx.locale).orderedBy(only.latest.department)] : [])]
  const want = Math.max(
    displayWidth(t.partners) + 4,
    ...lines.map(([face, text]) => displayWidth(face) + 2 + displayWidth(text) + 2),
    ...extra.map(text => displayWidth(text) + 2),
  )
  const inner = Math.max(ANNEX_MIN, Math.min(ANNEX_MAX, want))
  const right: string[][] = []
  const head = truncate(`┄ ${t.partners} `, inner)
  right.push(['┌', head + '┄'.repeat(Math.max(0, inner - displayWidth(head))), '┐'])
  for (const [face, text] of lines) right.push(['┆', fitText(` ${face}  ${text}`, inner), '┆'])
  for (const text of extra) right.push(['┆', fitText(` ${text}`, inner), '┆'])
  right.push(['└', '┄'.repeat(inner), '┘'])
  const below = entries.map((one, i) => {
    const out = new Out().add(i === 0 ? `  ┄┄ ${t.partners}  ` : ' '.repeat(displayWidth(`  ┄┄ ${t.partners}  `)))
    out.add(partnerFace(one.mood), one.mood === 'fail' ? { color: 'error' } : PARTNER).add(' ').add(one.name, BOLD).add(` · ${one.state}`)
    if (only !== undefined) out.add(` · ${only.latest.task}`, DIM)
    return out.segs
  })
  return { right, below, width: inner + 2 }
}

function annexSegs(parts: readonly string[], mood?: Mood): Seg[] {
  const [open = '', body = '', close = ''] = parts
  const out = new Out().add(open, PARTNER)
  const face = /^ (\[[^\]]*\]|\/\[=\]\\)/.exec(body)
  if (face?.[1] !== undefined) {
    out.add(' ').add(face[1], mood === 'fail' ? { color: 'error' } : PARTNER).add(body.slice(1 + face[1].length))
  } else out.add(body, open === '┌' || open === '└' ? PARTNER : PLAIN)
  return out.add(close, PARTNER).segs
}

type Roof = { rows: Seg[][]; posts: number[] }

function roofRows(input: TowerInput, geo: Geo, ctx: Ctx, full: boolean, floors: number, folded: number): Roof {
  const company = companyTitle(input.office.company)
  if (!full) {
    const parts = [`🏢 ${company ?? ctx.t.hq}`, ctx.t.floors(floors), ...(folded > 0 ? [ctx.t.folded(folded)] : [])]
    return { rows: [new Out().add(' '.repeat(geo.pad)).add(parts.join(' · '), HEAD).segs], posts: [] }
  }
  const building = 1 + LABEL + 1 + geo.inner + 1 + (geo.shaft > 0 ? geo.shaft + 1 : 0)
  const room = Math.max(8, geo.inner - 8)
  const choices = company !== undefined ? [`🏢  ${company}  ·  ${ctx.t.hq}`, `🏢  ${company}`] : [`🏢  ${ctx.t.hq}`]
  const text = fitText(choices.find(one => displayWidth(one) <= room) ?? choices[choices.length - 1] ?? '', room).trimEnd()
  const sign = displayWidth(text) + 4
  const left = geo.pad + Math.max(0, Math.floor((building - sign - 2) / 2))
  const start = geo.pad + 1 + LABEL + 1
  const reach = Math.max(2, Math.min(6, Math.floor(sign / 4)))
  const posts = [left + 1 + reach, left + sign - reach].filter(col => col - start >= 1 && col - start < geo.inner - 1)
  const base = [...'─'.repeat(sign)]
  for (const col of posts) base[col - left - 1] = '┬'
  const at = ' '.repeat(left)
  return {
    rows: [
      [{ text: `${at}╭${'─'.repeat(sign)}╮` }],
      new Out().add(`${at}│  `).add(text, HEAD).add('  │').segs,
      [{ text: `${at}╰${base.join('')}╯` }],
    ],
    posts,
  }
}

function groundRows(input: TowerInput, geo: Geo, ctx: Ctx, view: Overlay | undefined, total: number): Seg[][] {
  const door = Math.max(1, Math.floor((geo.inner - 6) / 2))
  const inner = `${'═'.repeat(door)}╛    ╘${'═'.repeat(Math.max(0, geo.inner - door - 6))}`
  const shaft = geo.shaft > 0 ? `${'═'.repeat(geo.shaft)}╧` : ''
  const line = `${'═'.repeat(geo.pad)}╧${'═'.repeat(LABEL)}╧${inner}╧${shaft}`
  const ground = [{ text: line + '═'.repeat(Math.max(0, total - displayWidth(line))) }]
  const road = new Out()
  if (view?.step?.rider === 'road' && view.rider !== undefined) {
    const rider = view.rider
    const col = geo.pad + 1 + LABEL + 1 + door + 1
    road.add(' '.repeat(col)).add(mini(view.kind === 'in' ? 'work' : rider.mood, ctx.kit, ctx.frame), MOOD_STYLES[view.kind === 'in' ? 'work' : rider.mood]).add(' ')
    if (view.kind === 'fired') road.add('📦 ')
    const what = view.kind === 'in' ? ctx.t.arriving : view.kind === 'fired' ? ctx.t.firedOut : ctx.t.leaving
    road.add(`${rider.name} ${rider.rank} · ${what}`, DIM)
  }
  return [ground, road.segs]
}

export function hiddenOf(off: ReadonlySet<string>, lift: Lift | undefined): Set<string> {
  const hidden = new Set(off)
  if (lift === undefined) return hidden
  for (const ride of [...lift.queue, ...(lift.trip !== undefined ? [lift.trip.ride] : [])]) {
    if (ride.kind === 'out') hidden.delete(ride.rider.id)
    if (ride.kind === 'in') hidden.add(ride.rider.id)
  }
  return hidden
}

function ctxOf(input: TowerInput, plan: Plan, hidden: ReadonlySet<string>, view: Overlay, lift: LiftView | undefined): Ctx {
  const waiting = new Map<string, number>()
  let n = 0
  for (const ride of lift?.waiting ?? []) if (ride.kind === 'report') waiting.set(ride.rider.id, ++n)
  const reporting = new Set((input.office.reports ?? []).map(one => one.id))
  return {
    t: towerText(input.locale),
    locale: input.locale,
    kit: input.kit,
    reporting,
    positions: plan.positions,
    hidden,
    vacant: view.vacant,
    waiting,
    elapsed: input.elapsed ?? (() => ''),
    frame: frameOf(input.beat),
  }
}

function densities(plan: Plan, ctx: Ctx, view: Overlay, expanded: ReadonlySet<string>, twoCol: boolean): Density[] {
  const out: Density[] = [
    { spaced: true, roof: true, fold: new Set(), collapse: false, merge: false, mini: false },
    { spaced: true, roof: false, fold: new Set(), collapse: false, merge: false, mini: false },
    { spaced: false, roof: false, fold: new Set(), collapse: false, merge: false, mini: false },
  ]
  const order = plan.floors
    .map((floor, i) => ({ floor, i }))
    .filter(({ floor, i }) => floor.kind === 'work' && i !== view.riderFloor)
    .map(({ floor, i }) => ({ i, rank: expanded.has(floor.key) ? 5 : floorPriority(floor, ctx), busy: floorActivity(floor, ctx) }))
    .sort((a, b) => a.rank - b.rank || a.busy - b.busy || a.i - b.i)
  const fold = new Set<number>()
  for (const one of order) {
    fold.add(one.i)
    out.push({ spaced: false, roof: false, fold: new Set(fold), collapse: false, merge: false, mini: false })
  }
  const partial = (count: number): Set<number> => new Set(order.slice(0, count).map(one => one.i))
  for (let k = 0; k <= order.length; k++) out.push({ spaced: false, roof: false, fold: partial(k), collapse: true, merge: true, mini: false })
  if (!twoCol) for (let k = 0; k <= order.length; k++) out.push({ spaced: false, roof: false, fold: partial(k), collapse: true, merge: true, mini: true })
  return out
}

type Layout = {
  animate: boolean
  plan: Plan
  view: Overlay
  ctx: Ctx
  geo: Geo
  annex: { right: string[][]; below: Seg[][]; width: number }
  densities: Density[]
}

function layoutOf(input: TowerInput, animate: boolean): Layout {
  const state = animate ? input.lift : undefined
  const hidden = hiddenOf(input.off, state)
  const plan = planOf(input.office, hidden, input.locale)
  const lift = state !== undefined ? viewOf(state, plan.top) : undefined
  const view = overlayOf(lift, plan.top)
  const ctx = ctxOf(input, plan, hidden, view, lift)
  const annex = partnerRows(input, ctx)
  const geo = geoOf(input.width, annex.width, animate)
  return { animate, plan, view, ctx, geo, annex, densities: densities(plan, ctx, view, input.expanded ?? new Set<string>(), geo.twoCol) }
}

function frameRows(input: TowerInput, layout: Layout, density: Density, entries: readonly Entry[]): number {
  const { plan, geo, ctx, view, annex } = layout
  let rows = (density.roof ? 3 : 1) + 2 + 1 + (geo.annex === 'below' ? annex.below.length : 0)
  for (const entry of entries) rows += entryHeight(entry, input, plan, geo, ctx, density, view)
  return rows
}

function fitting(input: TowerInput, layout: Layout): { density: Density; entries: Entry[] } | undefined {
  for (const density of layout.densities) {
    const entries = entriesOf(layout.plan, layout.geo, density)
    if (frameRows(input, layout, density, entries) <= input.rows) return { density, entries }
  }
  return undefined
}

export function renderTower(input: TowerInput): Tower {
  const canAnimate = input.animate && input.width >= 56 && input.lift !== undefined
  const moving = canAnimate ? layoutOf(input, true) : undefined
  const fit = moving !== undefined ? fitting(input, moving) : undefined
  if (moving !== undefined && fit !== undefined) return finish(input, moving, fit.density, fit.entries)
  const still = layoutOf(input, false)
  const stillFit = fitting(input, still)
  if (stillFit !== undefined) return finish(input, still, stillFit.density, stillFit.entries)
  const layout = moving ?? still
  const density = layout.densities[layout.densities.length - 1] ?? layout.densities[0]
  if (density === undefined) return finish(input, layout, { spaced: false, roof: false, fold: new Set(), collapse: true, merge: true, mini: false }, [])
  return finish(input, layout, density, entriesOf(layout.plan, layout.geo, density), true)
}

type Window = { lines: Line[]; offset: number; max: number }

function windowOf(lines: readonly Line[], budget: number, input: TowerInput, layout: Layout, t: TowerText, geo: Geo, press: boolean): Window {
  let headEnd = 1
  while (true) {
    const line = lines[headEnd]
    if (line === undefined || line.kind !== 'body' || line.floor !== layout.plan.top) break
    headEnd++
  }
  const lobbyAt = lines.findIndex(line => line.kind === 'body' && line.lobby === true)
  const tailStart = lobbyAt < 0 ? lines.length : lines[lobbyAt - 1]?.kind === 'sep' ? lobbyAt - 1 : lobbyAt
  const head = lines.slice(0, headEnd)
  const middle = lines.slice(headEnd, Math.max(headEnd, tailStart))
  const tail = lines.slice(Math.max(headEnd, tailStart))
  const room = Math.max(0, budget - head.length - tail.length)
  if (middle.length <= room) return { lines: [...lines], offset: 0, max: 0 }
  const step = layout.view.step
  const focus = layout.animate && step !== undefined ? [...(step.rider === 'car' ? [] : [layout.view.riderFloor]), layout.view.car].filter(one => one > 0 && one !== layout.plan.top) : []
  const place = (show: number): { offset: number; up: boolean; down: boolean; max: number } => {
    const max = Math.max(0, middle.length - show)
    let offset = Math.max(0, Math.min(max, input.scroll ?? 0))
    for (const floor of focus) {
      const at = middle.findIndex(line => line.kind === 'body' && line.floors.includes(floor))
      if (at < 0) continue
      if (at < offset) offset = at
      else if (at >= offset + show) offset = Math.min(max, at - show + 1)
    }
    return { offset, up: offset > 0, down: offset + show < middle.length, max }
  }
  let show = Math.max(0, room - 2)
  let spot = place(show)
  const wide = place(Math.max(0, room - 1))
  if (room >= 1 && Number(wide.up) + Number(wide.down) <= 1) {
    show = Math.max(0, room - 1)
    spot = wide
  }
  const visible = new Set(middle.slice(spot.offset, spot.offset + show).flatMap(line => (line.kind === 'body' ? line.floors : [])))
  const floorsIn = (list: readonly Line[]): number => new Set(list.flatMap(line => (line.kind === 'body' ? line.floors.filter(one => !visible.has(one)) : []))).size
  const more = (dir: 'up' | 'down', n: number): Line => ({
    kind: 'body',
    floor: -1,
    floors: [],
    first: false,
    folded: true,
    more: true,
    segs: new Out().add('  ').add(dir === 'up' ? t.moreUp(n) : t.moreDown(n), DIM, press ? `scroll:${dir}` : undefined).fit(geo.inner),
  })
  const shown = [
    ...(spot.up ? [more('up', floorsIn(middle.slice(0, spot.offset)))] : []),
    ...middle.slice(spot.offset, spot.offset + show),
    ...(spot.down ? [more('down', floorsIn(middle.slice(spot.offset + show)))] : []),
  ]
  return { lines: [...head, ...shown, ...tail], offset: spot.offset, max: spot.max }
}

function finish(input: TowerInput, layout: Layout, density: Density, entries: readonly Entry[], clip = false): Tower {
  const { plan, geo, ctx, view, annex, animate } = layout
  const press = true
  let lines = linesOf(entries, input, plan, geo, ctx, density, view, press)
  let scroll: { offset: number; max: number } | undefined
  const sign = roofRows(input, geo, ctx, density.roof, plan.floors.length, density.fold.size)
  let roof = sign.rows
  let help: Seg[][] = [new Out().add(' '.repeat(geo.pad + 3)).add(ctx.t.help, DIM).segs]
  const below: Seg[][] = geo.annex === 'below' ? annex.below.map(segs => fit(segs, input.width)) : []
  if (clip) {
    let fixed = roof.length + 2 + help.length + below.length
    if (lines.length + fixed > input.rows && help.length > 0) {
      help = []
      fixed--
    }
    const window = windowOf(lines, input.rows - fixed, input, layout, ctx.t, geo, press)
    lines = window.lines
    scroll = { offset: window.offset, max: window.max }
    if (lines.length + fixed > input.rows && roof.length > 0) roof = []
  }
  const keyOf = (id: string): TitleKey | undefined => {
    const one = input.office.staff.find(member => member.id === id)
    return one !== undefined ? titleKeyOf(one) : undefined
  }
  const body = assemble(lines, geo, animate ? view : undefined, input.kit, roof.length > 1 ? sign.posts : [], ctx.frame, keyOf)
  const box = geo.pad + 1 + LABEL + 1 + geo.inner + 1 + (geo.shaft > 0 ? geo.shaft + 1 : 0)
  const total = box + (geo.annex === 'right' ? annex.width + 2 : 0)
  if (geo.annex === 'right') {
    annex.right.forEach((parts, k) => {
      const row = body[k + 1]
      if (row === undefined) return
      const width = displayWidth(textOf(row))
      const gap = k === 2 ? '┄┄' : '  '
      row.push({ text: ' '.repeat(Math.max(0, box - width)) }, ...(k === 2 ? [{ text: gap, ...PARTNER }] : [{ text: gap }]), ...annexSegs(parts, annexMood(input, k)))
    })
  }
  const ground = groundRows(input, geo, ctx, animate ? view : undefined, total)
  const rows = [...roof, ...body, ...ground, ...below, ...help]
  if (clip && rows.length > input.rows && textOf(ground[1] ?? []).trim() === '') rows.splice(roof.length + body.length + 1, 1)
  if (clip && rows.length > input.rows) rows.splice(Math.max(0, input.rows))
  const targets: Target[] = []
  for (const segs of rows) for (const seg of segs) if (seg.press !== undefined && !targets.some(one => one.key === seg.press)) targets.push({ key: seg.press, label: seg.text.trim() })
  return {
    rows: rows.map(segs => ({ text: textOf(segs), tone: 'line' as const, segments: segs })),
    targets,
    animated: animate,
    plan,
    folded: density.fold.size,
    ...(scroll !== undefined ? { scroll } : {}),
  }
}

function annexMood(input: TowerInput, k: number): Mood | undefined {
  if (k === 0) return undefined
  const engagements = (input.office.engagements ?? []).filter(one => one.status !== 'terminated')
  const order: string[] = []
  for (const one of engagements) if (!order.includes(one.partner)) order.push(one.partner)
  const id = order[Math.floor((k - 1) / 2)]
  const latest = engagements.filter(one => one.partner === id).sort((a, b) => b.seq - a.seq)[0]
  return latest?.status === 'failed' ? 'fail' : undefined
}
