import type { ChairmanEmployee, ChairmanOffice, ChairmanWorkAction, ChairmanWorkEntry } from '../types'
import { bigFigure, frameOf, mini } from './avatar'
import type { AvatarKit, Mood } from './avatar'
import { companyTitle, displayWidth, isIntern, isOverloaded, joinPath, positionLabel, latestReports, splitPath, titleKeyOf, titleStyleOf, titleText, titleOf, truncate, truncateSegments } from './chart'
import type { ChartStyle } from './chart'
import { stringsOf } from './i18n'
import type { Locale } from './i18n'
import { moodOf } from './tower'
import type { Plan, Room, Seg, TowerRow } from './tower'
import { towerText } from './tower-text'

export type WorkAction = ChairmanWorkAction

export type WorkEntry = ChairmanWorkEntry

export type Member = { key: string; label: string; hotkey?: string }

export type Drill = { crumbs: Seg[]; rows: TowerRow[]; members: Member[]; working?: boolean; agentId?: string }

export type DrillInput = {
  office: ChairmanOffice
  locale: Locale
  kit: AvatarKit
  width: number
  plan: Plan
  off: ReadonlySet<string>
  log: Readonly<Record<string, WorkEntry>>
  now?: number
  beat?: number
}

const DIM: ChartStyle = { dim: true }
const BOLD: ChartStyle = { bold: true }
const HEAD: ChartStyle = { color: 'claude', bold: true }
const REPORT: ChartStyle = { color: 'warning', bold: true }
const WORKING: ChartStyle = { color: 'success', bold: true, blink: true }
const MOODS: Readonly<Record<Mood, ChartStyle>> = { work: { color: 'claude' }, done: { dim: true }, rep: { color: 'claude', bold: true }, fail: { color: 'error' } }

function textOf(segs: readonly Seg[]): string {
  return segs.map(one => one.text).join('')
}

class Out {
  readonly segs: Seg[] = []

  add(text: string, style: ChartStyle = {}): this {
    if (text !== '') this.segs.push({ ...style, text })
    return this
  }

  append(segs: readonly Seg[]): this {
    this.segs.push(...segs)
    return this
  }

  fit(width: number): Seg[] {
    const cut = truncateSegments(this.segs, width) as Seg[]
    const gap = width - displayWidth(textOf(cut))
    return gap > 0 ? [...cut, { text: ' '.repeat(gap) }] : cut
  }
}

function row(segs: readonly Seg[]): TowerRow {
  return { text: textOf(segs), tone: 'line', segments: [...segs] }
}

function clampRows(rows: readonly TowerRow[], width: number): TowerRow[] {
  return rows.map(each => {
    if (displayWidth(each.text) <= width) return each
    return row(truncateSegments(each.segments, width) as Seg[])
  })
}

function plain(text: string, style: ChartStyle = {}): TowerRow {
  return row(text === '' ? [] : [{ ...style, text }])
}

function minutes(from: number | undefined, to: number | undefined): number | undefined {
  if (from === undefined || to === undefined) return undefined
  return Math.max(0, Math.floor((to - from) / 60000))
}

export function elapsedText(one: ChairmanEmployee, entry: WorkEntry | undefined, now: number | undefined, locale: Locale): string {
  const t = towerText(locale)
  if (one.status === 'working') {
    const n = minutes(entry?.start, now)
    return n === undefined ? '' : t.minutes(n)
  }
  const n = minutes(entry?.start, entry?.end)
  return n === undefined ? '' : t.took(n)
}

function findRoom(plan: Plan, key: string): Room | undefined {
  for (const floor of plan.floors) for (const room of floor.rooms) if (room.key === key) return room
  return undefined
}

function floorIndex(plan: Plan, key: string): number {
  return plan.floors.findIndex(floor => floor.rooms.some(room => room.key === key))
}

function baseTitle(room: Room): string {
  return room.parts > 1 ? room.title.replace(/ \d+\/\d+$/, '') : room.title
}

function crumbsOf(input: DrillInput, room: Room, tail?: string): Seg[] {
  const t = towerText(input.locale)
  const company = companyTitle(input.office.company) ?? t.hq
  const place = splitPath(room.unit.path)
  const out = new Out().add('  ').add(`🏢 ${company}`, BOLD)
  const titled = baseTitle(room)
  const at = titled.lastIndexOf(room.unit.name)
  const icon = at > 0 ? titled.slice(0, at) : ''
  const division = room.unit.staffKey !== undefined ? t.staffFloor : place.affiliate !== undefined ? `@${place.affiliate} › ${icon}${place.division}` : `${icon}${place.division}`
  const own = division === `${icon}${room.unit.name}` || division === room.unit.name
  if (!own) out.add('  ›  ').add(division)
  out.add('  ›  ').add(own ? baseTitle(room) : room.unit.name, tail === undefined ? HEAD : BOLD)
  if (tail !== undefined) out.add('  ›  ').add(tail, HEAD)
  return out.segs
}

function statusSegs(one: ChairmanEmployee, input: DrillInput, off: boolean): Seg[] {
  const t = towerText(input.locale)
  const elapsed = elapsedText(one, input.log[one.id], input.now, input.locale)
  if (off) return [{ text: t.offNow, dim: true }]
  if (one.status === 'working') return new Out().add('●', WORKING).add(t.workingFor(elapsed).slice(1)).segs
  if (one.status === 'failed') return [{ text: t.failedNow, color: 'error', bold: true }]
  return new Out().add(t.doneAfter(elapsed), DIM).segs
}

function roleText(one: ChairmanEmployee, plan: Plan, input: DrillInput, team?: string): string {
  const position = plan.positions.get(one.id)
  const t = towerText(input.locale)
  const role = position !== undefined ? positionLabel(position, one, stringsOf(input.locale)) : t.member
  return team === undefined ? `${one.rank} · ${role}` : `${one.rank} · ${team} ${role}`
}

function lastAction(entry: WorkEntry | undefined): string | undefined {
  const last = entry?.actions?.[entry.actions.length - 1]
  return last === undefined ? undefined : `${last.tool} ${last.what}`.trim()
}

function overload(out: Out, one: ChairmanEmployee): Out {
  return isOverloaded(one) ? out.add(' ').add('🚨', { color: 'warning', bold: true }) : out
}

function card(one: ChairmanEmployee, n: number, inner: number, input: DrillInput, reporting: ReadonlySet<string>): Seg[][] {
  const off = input.off.has(one.id)
  const mood = moodOf(one, reporting)
  const fig = bigFigure(mood, titleKeyOf(one), input.kit, off || one.status !== 'working' ? 0 : frameOf(input.beat))
  const style = MOODS[off ? 'done' : mood]
  const key = titleKeyOf(one)
  const head = `─ [${n}] `
  const line = (segs: readonly Seg[]): Seg[] => [{ text: '│' }, ...new Out().append(segs).fit(inner), { text: '│' }]
  const pic = (k: 0 | 1 | 2): Out => {
    const piece = fig[k]
    return new Out().add(' ').add(piece[0], style).add(piece[1]).add(piece[2], style).add('  ')
  }
  const t = towerText(input.locale)
  const task = new Out().add(' ').add(one.task, one.status === 'working' ? {} : DIM)
  const note = reporting.has(one.id) ? new Out().add(' └ ').add('📨 ', REPORT).add(t.reported, BOLD) : new Out().add(` └ ${lastAction(input.log[one.id]) ?? ''}`, DIM)
  return [
    [{ text: `╭${head}${'─'.repeat(Math.max(0, inner - displayWidth(head)))}╮` }],
    line([]),
    line(pic(0).segs),
    line(overload(pic(1).add(one.name ?? '', titleStyleOf(key).name), one).segs),
    line(pic(2).add(roleText(one, input.plan, input), titleStyleOf(key).rank).segs),
    line([]),
    line(new Out().add(' ').append(statusSegs(one, input, off)).segs),
    line([]),
    line(task.segs),
    line(note.segs),
    line([]),
    [{ text: `╰${'─'.repeat(inner)}╯` }],
  ]
}

function membersOf(room: Room): ChairmanEmployee[] {
  return room.unit.members
}

export function teamView(input: DrillInput, key: string): Drill | undefined {
  const room = findRoom(input.plan, key)
  if (room === undefined) return undefined
  const t = towerText(input.locale)
  const reporting = new Set((input.office.reports ?? []).map(one => one.id))
  const people = membersOf(room)
  const interns = room.unit.interns
  const width = Math.max(16, Math.min(input.width - 2, 98))
  const panel = width - 2
  const cardOuter = Math.min(30, panel - 2)
  const perRow = Math.max(1, Math.floor((panel - 1) / (cardOuter + 2)))
  const at = floorIndex(input.plan, key)
  const title = `─ ${at + 1}F · ${baseTitle(room)} `
  const place = splitPath(room.unit.path)
  const tag = room.unit.staffKey !== undefined ? t.staffFloor : place.division !== room.unit.name ? place.division : ''
  const tail = tag === '' ? '' : ` ${tag} ─`
  const top = `┌${truncate(title, panel - displayWidth(tail) - 1)}`
  const rows: TowerRow[] = [row([{ text: ' ' }, { text: `${top}${'─'.repeat(Math.max(0, width - 1 - displayWidth(top) - displayWidth(tail)))}${tail}┐`, ...HEAD }])]
  const side = (segs: readonly Seg[]): TowerRow => row([{ text: ' │' }, ...new Out().append(segs).fit(panel), { text: '│' }])
  rows.push(side([]))
  for (let start = 0; start < people.length; start += perRow) {
    const cards = people.slice(start, start + perRow).map((one, i) => card(one, start + i + 1, cardOuter - 2, input, reporting))
    const height = cards[0]?.length ?? 0
    for (let r = 0; r < height; r++) {
      const out = new Out().add(' ')
      cards.forEach((one, i) => {
        if (i > 0) out.add('  ')
        out.append(one[r] ?? [])
      })
      rows.push(side(out.segs))
    }
    rows.push(side([]))
  }
  for (const one of interns) {
    const mood: Mood = one.status === 'working' ? 'work' : one.status === 'failed' ? 'fail' : 'done'
    rows.push(side(new Out().add('  ').add(mini(mood, input.kit, frameOf(input.beat)), MOODS[mood]).add('  ').add(`${one.name ?? ''} ${t.intern} · ${one.task}`, DIM).segs))
  }
  if (interns.length > 0) rows.push(side([]))
  if (people.length === 0 && interns.length === 0) rows.push(side(new Out().add('  ─', DIM).segs), side([]))
  rows.push(row([{ text: ` └${'─'.repeat(panel)}┘` }]))
  const working = people.filter(one => one.status === 'working').length
  const done = people.filter(one => one.status === 'done' && !input.off.has(one.id)).length
  const off = people.filter(one => input.off.has(one.id)).length
  const reports = people.filter(one => reporting.has(one.id)).length
  const stats = [t.headcount(people.length), t.working(working), t.done(done), ...(reports > 0 ? [`📨 ${reports}`] : []), ...(off > 0 ? [t.offDuty(off)] : [])]
  rows.push(plain(''), plain(`   ${stats.join('  ·  ')}`))
  const mine = latestReports((input.office.reports ?? []).filter(one => people.some(member => member.id === one.id)), 3)
  if (mine.length > 0) {
    rows.push(plain(''), plain(` ${'─'.repeat(width - 1)}`, DIM))
    for (const report of mine) {
      const rank = titleText(report.titleKey ?? titleOf(report.model, report.effort), input.locale)
      rows.push(row(truncateSegments(new Out().add('   ').add('📨', REPORT).add('   ').add(`${report.name ?? ''} ${rank}`, BOLD).add(` — ${report.task}`).segs, width) as Seg[]))
    }
  }
  const members = people.map((one, i) => ({ key: `member:${one.id}`, label: `[${i + 1}] ${one.name ?? one.rank}`, ...(i < 9 ? { hotkey: String(i + 1) } : {}) }))
  return { crumbs: crumbsOf(input, room), rows: clampRows(rows, input.width), members }
}

function clock(at: number): string {
  const date = new Date(at)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

export function memberView(input: DrillInput, id: string): Drill | undefined {
  const one = input.office.staff.find(member => member.id === id && member.status !== 'fired')
  if (one === undefined || isIntern(one)) return undefined
  const room = input.plan.floors.flatMap(floor => floor.rooms).find(each => each.unit.members.some(member => member.id === id))
  if (room === undefined) return undefined
  const t = towerText(input.locale)
  const reporting = new Set((input.office.reports ?? []).map(each => each.id))
  const off = input.off.has(id)
  const mood = moodOf(one, reporting)
  const key = titleKeyOf(one)
  const fig = bigFigure(mood, key, input.kit, one.status === 'working' && !input.off.has(one.id) ? frameOf(input.beat) : 0)
  const style = MOODS[off ? 'done' : mood]
  const width = Math.max(16, Math.min(input.width - 2, 98))
  const inner = width - 2
  const head = `─ ${baseTitle(room)} · ${one.name ?? one.rank} `
  const rows: TowerRow[] = [row([{ text: ` ╭${truncate(head, inner)}${'─'.repeat(Math.max(0, inner - displayWidth(truncate(head, inner))))}╮`, ...HEAD }])]
  const side = (segs: readonly Seg[]): TowerRow => row([{ text: ' │' }, ...new Out().append(segs).fit(inner), { text: '│' }])
  const pic = (k: 0 | 1 | 2): Out => {
    const piece = fig[k]
    return new Out().add('   ').add(piece[0], style).add(piece[1]).add(piece[2], style).add('    ')
  }
  const facts = (label: string, value: string): Seg[] => new Out().add(label.padEnd(8 - (displayWidth(label) - label.length), ' '), DIM).add(value).segs
  const left = [pic(1).add(roleText(one, input.plan, input, room.unit.name), titleStyleOf(key).rank), pic(2).append(statusSegs(one, input, off))]
  const right = [facts(t.model, `${one.model ?? '—'} · ${one.rank}`), facts(t.effort, `${one.effort ?? '—'} · ${one.years}`)]
  const at = Math.max(...left.map(each => displayWidth(textOf(each.segs)) + 2), Math.floor(inner * 0.55))
  const beside = right.every(each => at + displayWidth(textOf(each)) <= inner)
  rows.push(side([]))
  rows.push(side(overload(pic(0).add(one.name ?? '', titleStyleOf(key).name), one).segs))
  left.forEach((each, k) => rows.push(side(beside ? new Out().append(each.fit(at)).append(right[k] ?? []).segs : each.segs)))
  if (!beside) {
    rows.push(side([]))
    for (const each of right) rows.push(side(new Out().add('   ').append(each).segs))
  }
  rows.push(side([]))
  rows.push(row([{ text: ` ╰${'─'.repeat(inner)}╯` }]))
  const rule = plain(`   ${'─'.repeat(Math.max(10, Math.min(60, width - 6)))}`, DIM)
  rows.push(plain(''), plain(`   ${t.recent}`, BOLD), rule)
  const actions = input.log[id]?.actions ?? []
  if (actions.length === 0) rows.push(plain(`   ${truncate(t.noActions, width - 4)}`, DIM))
  for (const action of actions.slice(-6)) {
    const outcome = action.outcome === 'ok' ? 'ok' : action.outcome === 'running' ? t.running : action.outcome === 'denied' ? t.denied : t.error
    const what = truncate(action.what, Math.max(8, Math.min(44, width - 34)))
    const tool = truncate(action.tool, Math.max(6, Math.min(24, width - 44)))
    const line = new Out().add(`   ${clock(action.at)}   `, DIM).add(tool + ' '.repeat(Math.max(0, 6 - displayWidth(tool))), BOLD).add(`  ${what}`)
    const used = displayWidth(textOf(line.segs))
    line.add(' '.repeat(Math.max(1, Math.min(66, width - 14) - used))).add(`→ ${outcome}`, action.outcome === 'ok' ? DIM : action.outcome === 'running' ? {} : { color: 'error' })
    rows.push(row(line.segs))
  }
  rows.push(plain(''), plain(`   ${t.summary}`, BOLD), rule)
  const summary = input.log[id]?.summary ?? []
  if (summary.length === 0) rows.push(plain(`   ${truncate(one.status === 'working' ? t.noReport : one.task, width - 4)}`, DIM))
  for (const line of summary.slice(0, 3)) rows.push(plain(`   ${truncate(line, width - 4)}`))
  return {
    crumbs: crumbsOf(input, room, one.name ?? one.rank),
    rows: clampRows(rows, input.width),
    members: [],
    working: one.status === 'working' && !off,
    ...(one.agentId !== undefined ? { agentId: one.agentId } : {}),
  }
}

export function roomKeyOf(plan: Plan, path: string): string | undefined {
  const key = joinPath(splitPath(path))
  for (const floor of plan.floors) for (const room of floor.rooms) if (room.unit.path === key) return room.key
  return undefined
}
