import type { ChairmanEmployee } from '../types'
import { placeOf, splitPath } from './chart'

export const FIRE_VERBS: ReadonlySet<string> = new Set(['fire', '해고', '解雇', '开除'])
export const DISBAND_VERBS: ReadonlySet<string> = new Set(['disband', '폭파', '解散'])
export const CONFIRM_WORDS: ReadonlySet<string> = new Set(['--yes', '-y', 'yes', '확인', '確認', '确认'])
const DONE_WORDS: ReadonlySet<string> = new Set(['done', '완료', '完了', '完成'])
const ALL_WORDS: ReadonlySet<string> = new Set(['all', '전체', '全員', '全部', '所有'])

export type Match =
  | { kind: 'members'; members: ChairmanEmployee[]; isGroup: boolean }
  | { kind: 'ambiguous'; members: ChairmanEmployee[] }
  | { kind: 'none' }

export type Unit = { kind: 'unit'; path: string; isDivision: boolean; members: ChairmanEmployee[] } | { kind: 'none' }

function norm(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ')
}

function joinPlace(place: { division: string; team?: string }): string {
  return place.team === undefined ? place.division : `${place.division}/${place.team}`
}

export function pathOf(one: ChairmanEmployee): string {
  return joinPlace(placeOf(one))
}

function normPath(text: string): string {
  return norm(joinPlace(splitPath(text)))
}

export function isActive(one: ChairmanEmployee): boolean {
  return one.status !== 'fired'
}

function inUnit(one: ChairmanEmployee, path: string): boolean {
  return norm(pathOf(one)) === path || norm(placeOf(one).division) === path
}

export function matchFire(staff: readonly ChairmanEmployee[], target: string): Match {
  const active = staff.filter(isActive)
  const key = norm(target)
  if (key === '') return { kind: 'none' }
  if (DONE_WORDS.has(key)) return { kind: 'members', members: active.filter(one => one.status === 'done' || one.status === 'failed'), isGroup: false }
  if (ALL_WORDS.has(key)) return { kind: 'members', members: active, isGroup: true }
  const path = normPath(target)
  const byPath = active.filter(one => inUnit(one, path))
  if (byPath.length > 0) return { kind: 'members', members: byPath, isGroup: true }
  const byName = active.filter(one => norm(one.name ?? '') === key)
  if (byName.length === 1) return { kind: 'members', members: byName, isGroup: false }
  if (byName.length > 1) return { kind: 'ambiguous', members: byName }
  const slash = target.lastIndexOf('/')
  if (slash > 0) {
    const prefix = normPath(target.slice(0, slash))
    const name = norm(target.slice(slash + 1))
    const hit = active.filter(one => norm(one.name ?? '') === name && inUnit(one, prefix))
    if (hit.length === 1) return { kind: 'members', members: hit, isGroup: false }
    if (hit.length > 1) return { kind: 'ambiguous', members: hit }
  }
  return { kind: 'none' }
}

export function matchUnit(
  staff: readonly ChairmanEmployee[],
  counts: readonly Readonly<Record<string, number>>[],
  target: string,
): Unit {
  const wanted = normPath(target)
  if (wanted === '') return { kind: 'none' }
  const known = new Set<string>()
  for (const one of staff) {
    known.add(pathOf(one))
    known.add(placeOf(one).division)
  }
  for (const record of counts) {
    for (const key of Object.keys(record)) {
      const place = splitPath(key)
      known.add(joinPlace(place))
      known.add(place.division)
    }
  }
  const path = [...known].find(one => norm(one) === wanted)
  if (path === undefined) return { kind: 'none' }
  const isTop = splitPath(path).team === undefined
  const isDivision = isTop && [...known].some(one => one.startsWith(`${path}/`))
  const members = staff.filter(one =>
    isActive(one) && (isTop ? placeOf(one).division === path : pathOf(one) === path),
  )
  return { kind: 'unit', path, isDivision, members }
}

export function withoutUnit(record: Readonly<Record<string, number>>, path: string): Record<string, number> {
  const isTop = splitPath(path).team === undefined
  const out: Record<string, number> = {}
  for (const [key, value] of Object.entries(record)) {
    const keyPath = joinPlace(splitPath(key))
    const gone = keyPath === path || (isTop && splitPath(key).division === path)
    if (!gone) out[key] = value
  }
  return out
}

export function describeMember(one: ChairmanEmployee): string {
  return `${pathOf(one)}/${one.name ?? '?'} — ${one.task}`
}
