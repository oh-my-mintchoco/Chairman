import type { ChairmanEmployee, ChairmanOffice } from '../types'

export type ChartTone = 'header' | 'ceo' | 'line' | 'dept' | 'working' | 'done' | 'failed' | 'empty'

export type ChartRow = { text: string; tone: ChartTone }

export const FALLBACK_DEPARTMENT = '총무팀'

export const RANKS: Readonly<Record<string, string>> = {
  haiku: '사원',
  sonnet: '과장',
  opus: '부장',
  fable: '이사',
}

export const YEARS: Readonly<Record<string, string>> = {
  low: '1년차',
  medium: '3년차',
  high: '5년차',
  xhigh: '7년차',
  max: '10년차',
}

export function rankOf(model: string | undefined): string {
  const name = (model ?? '').toLowerCase()
  for (const [key, rank] of Object.entries(RANKS)) {
    if (name.includes(key)) return rank
  }
  return '실장'
}

export function yearsOf(effort: string | undefined): string {
  return YEARS[(effort ?? '').toLowerCase()] ?? '신입'
}

export function parseDepartment(description: string): { department: string; task: string } {
  const match = /^\s*\[([^\]\n]{1,24})\]\s*([\s\S]*)$/.exec(description)
  const department = match?.[1]?.trim()
  if (match && department) {
    const task = (match[2] ?? '').trim()
    return { department, task: task || department }
  }
  return { department: FALLBACK_DEPARTMENT, task: description.trim() }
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
}

type Department = { name: string; staff: ChairmanEmployee[]; hired: number }

function departmentsOf(office: ChairmanOffice): Department[] {
  const order: Department[] = []
  const byName = new Map<string, Department>()
  const ensure = (name: string): Department => {
    let dept = byName.get(name)
    if (!dept) {
      dept = { name, staff: [], hired: office.hired[name] ?? 0 }
      byName.set(name, dept)
      order.push(dept)
    }
    return dept
  }
  for (const name of Object.keys(office.hired)) ensure(name)
  for (const one of office.staff) ensure(one.department).staff.push(one)
  for (const dept of order) dept.hired = Math.max(dept.hired, dept.staff.length)
  return order
}

function countOf(staff: readonly ChairmanEmployee[], status: ChairmanEmployee['status']): number {
  return staff.filter(one => one.status === status).length
}

function deptSummary(dept: Department): string {
  const working = countOf(dept.staff, 'working')
  const done = countOf(dept.staff, 'done')
  const failed = countOf(dept.staff, 'failed')
  const parts = [`근무중 ${working}`, `완료 ${done}`]
  if (failed > 0) parts.push(`실패 ${failed}`)
  parts.push(`누적 ${dept.hired}명`)
  return `${dept.name} (${parts.join(' · ')})`
}

function headerRow(office: ChairmanOffice, departments: number): string {
  const working = countOf(office.staff, 'working')
  const done = countOf(office.staff, 'done')
  const failed = countOf(office.staff, 'failed')
  const parts = [
    office.isOn ? '👔 사장 모드 ON' : '사장 모드 OFF',
    `근무중 ${working}`,
    `완료 ${done}`,
  ]
  if (failed > 0) parts.push(`실패 ${failed}`)
  parts.push(`부서 ${departments}`)
  return parts.join(' · ')
}

const CEO_LABEL = ' 👔 사장 (나) '
const EMPTY_TEXT = '아직 직원이 없습니다. 지시를 내려보세요.'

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

function employeeText(one: ChairmanEmployee, compact: boolean): string {
  const role = compact ? `${one.rank}·${one.years}` : `${one.rank} · ${one.years}`
  const gap = compact ? ' ' : '  '
  return `${role}${gap}${MARKS[one.status]} ${one.task}`
}

function toneOf(one: ChairmanEmployee): ChartTone {
  return one.status
}

function wideRows(departments: Department[], width: number): ChartRow[] | undefined {
  const ceoInner = displayWidth(CEO_LABEL)
  const ceoBox = ceoInner + 2
  const boxes = departments.map(dept => {
    const label = ` ${dept.name} `
    const inner = displayWidth(label)
    return { dept, label, inner, outer: inner + 2 }
  })
  const gap = 2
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
  const ceoMark = Math.floor(ceoBox / 2)
  const shift = Math.max(0, ceoMark - ceoCenter)
  ceoCenter += shift
  for (let i = 0; i < centers.length; i++) centers[i] = (centers[i] ?? 0) + shift
  const start = shift
  const ceoLeft = ceoCenter - ceoMark
  const canvas = Math.max(start + rowWidth, ceoLeft + ceoBox)
  if (canvas > width) return undefined

  const rows: ChartRow[] = []
  const indent = ' '.repeat(ceoLeft)
  rows.push({ text: indent + boxWithMark(ceoInner, true, undefined, ''), tone: 'ceo' })
  rows.push({ text: `${indent}│${CEO_LABEL}│`, tone: 'ceo' })
  rows.push({ text: indent + boxWithMark(ceoInner, false, ceoMark, '┬'), tone: 'ceo' })

  const low = Math.min(ceoCenter, ...centers)
  const high = Math.max(ceoCenter, ...centers)
  const line: string[] = []
  for (let p = 0; p <= high; p++) {
    if (p < low) {
      line.push(' ')
      continue
    }
    line.push(junction(p === ceoCenter, centers.includes(p), p > low, p < high))
  }
  rows.push({ text: line.join(''), tone: 'line' })

  const lead = ' '.repeat(start)
  const tops = boxes.map(box => boxWithMark(box.inner, true, Math.floor(box.outer / 2), '┴'))
  const mids = boxes.map(box => `│${box.label}│`)
  const bottoms = boxes.map(box => boxWithMark(box.inner, false, Math.floor(box.outer / 2), '┬'))
  const spacer = ' '.repeat(gap)
  rows.push({ text: lead + tops.join(spacer), tone: 'dept' })
  rows.push({ text: lead + mids.join(spacer), tone: 'dept' })
  rows.push({ text: lead + bottoms.join(spacer), tone: 'dept' })

  for (let d = departments.length - 1; d >= 0; d--) {
    const dept = departments[d]
    const center = centers[d]
    if (dept === undefined || center === undefined) continue
    const stems = new Set(centers.slice(0, d))
    const stemLead = Array.from({ length: center }, (_, p) => (stems.has(p) ? '│' : ' ')).join('')
    const branchRow = (mark: string, text: string): string => truncate(`${stemLead}${mark} ${text}`, width)
    rows.push({ text: branchRow(dept.staff.length > 0 ? '│' : '└', deptSummary(dept)), tone: 'dept' })
    dept.staff.forEach((one, i) => {
      const mark = i === dept.staff.length - 1 ? '└' : '├'
      rows.push({ text: branchRow(mark, employeeText(one, true)), tone: toneOf(one) })
    })
  }
  return rows
}

function narrowRows(departments: Department[], width: number): ChartRow[] {
  const rows: ChartRow[] = [{ text: truncate('👔 사장 (나)', width), tone: 'ceo' }]
  departments.forEach((dept, d) => {
    const isLastDept = d === departments.length - 1
    rows.push({ text: truncate(`${isLastDept ? '└─ ' : '├─ '}${deptSummary(dept)}`, width), tone: 'dept' })
    const stem = isLastDept ? '    ' : '│   '
    dept.staff.forEach((one, i) => {
      const branch = i === dept.staff.length - 1 ? '└─ ' : '├─ '
      rows.push({ text: truncate(stem + branch + employeeText(one, false), width), tone: toneOf(one) })
    })
  })
  return rows
}

export function renderChartRows(office: ChairmanOffice, width: number): ChartRow[] {
  const room = Math.max(8, Math.floor(width))
  const departments = departmentsOf(office)
  const rows: ChartRow[] = [{ text: truncate(headerRow(office, departments.length), room), tone: 'header' }]
  if (departments.length === 0) {
    const ceoInner = displayWidth(CEO_LABEL)
    if (ceoInner + 2 <= room) {
      rows.push({ text: boxWithMark(ceoInner, true, undefined, ''), tone: 'ceo' })
      rows.push({ text: `│${CEO_LABEL}│`, tone: 'ceo' })
      rows.push({ text: boxWithMark(ceoInner, false, undefined, ''), tone: 'ceo' })
    } else {
      rows.push({ text: truncate('👔 사장 (나)', room), tone: 'ceo' })
    }
    rows.push({ text: truncate(EMPTY_TEXT, room), tone: 'empty' })
    return rows
  }
  return [...rows, ...(wideRows(departments, room) ?? narrowRows(departments, room))]
}

export function renderChart(office: ChairmanOffice, width: number): string[] {
  return renderChartRows(office, width).map(row => row.text)
}
