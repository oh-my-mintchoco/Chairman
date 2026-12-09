import type { ChairmanEmployee } from '../types'
import { OFFICE_MARK, inPath, isTeamPath, joinPath, placeOf, scopesOf, shownPath, splitPath, staffKeyOfPlace } from './chart'

export const FIRE_VERBS: ReadonlySet<string> = new Set(['fire', '해고', '解雇', '开除'])
export const DISBAND_VERBS: ReadonlySet<string> = new Set(['disband', '폭파', '解散'])
export const CONFIRM_WORDS: ReadonlySet<string> = new Set(['--yes', '-y', 'yes', '확인', '確認', '确认'])
const DONE_WORDS: ReadonlySet<string> = new Set(['done', '완료', '完了', '完成'])
const ALL_WORDS: ReadonlySet<string> = new Set(['all', '전체', '全員', '全部', '所有'])

export type Match =
  | { kind: 'members'; members: ChairmanEmployee[]; isGroup: boolean; isUnit?: boolean }
  | { kind: 'ambiguous'; members: ChairmanEmployee[] }
  | { kind: 'none' }

export type Unit = { kind: 'unit'; path: string; isDivision: boolean; members: ChairmanEmployee[] } | { kind: 'none' }

function norm(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function pathOf(one: ChairmanEmployee): string {
  return joinPath(placeOf(one))
}

function normPath(text: string): string {
  return norm(joinPath(splitPath(text)))
}

export function isActive(one: ChairmanEmployee): boolean {
  return one.status !== 'fired'
}

function inUnit(one: ChairmanEmployee, path: string): boolean {
  return inPath(norm(pathOf(one)), path)
}

function unitAt(list: readonly ChairmanEmployee[], path: string): { members: ChairmanEmployee[]; isUnit: boolean } {
  const exact = list.filter(one => inUnit(one, path))
  if (exact.length > 0 || !isTeamPath(path)) return { members: exact, isUnit: !isTeamPath(path) }
  return { members: list.filter(one => inUnit(one, `${path}/${OFFICE_MARK}`)), isUnit: true }
}

function membersAt(list: readonly ChairmanEmployee[], path: string): ChairmanEmployee[] {
  return unitAt(list, path).members
}

export function matchFire(staff: readonly ChairmanEmployee[], target: string): Match {
  const active = staff.filter(isActive)
  const key = norm(target)
  if (key === '') return { kind: 'none' }
  if (DONE_WORDS.has(key)) return { kind: 'members', members: active.filter(one => one.status === 'done' || one.status === 'failed'), isGroup: false }
  if (ALL_WORDS.has(key)) return { kind: 'members', members: active, isGroup: true, isUnit: true }
  const path = normPath(target)
  const byPath = unitAt(active, path)
  if (byPath.members.length > 0) return { kind: 'members', members: byPath.members, isGroup: true, isUnit: byPath.isUnit }
  const byName = active.filter(one => norm(one.name ?? '') === key)
  if (byName.length === 1) return { kind: 'members', members: byName, isGroup: false }
  if (byName.length > 1) return { kind: 'ambiguous', members: byName }
  const slash = target.lastIndexOf('/')
  if (slash > 0) {
    const prefix = normPath(target.slice(0, slash))
    const name = norm(target.slice(slash + 1))
    const hit = membersAt(active, prefix).filter(one => norm(one.name ?? '') === name)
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
  for (const one of staff) for (const scope of scopesOf(placeOf(one))) known.add(scope)
  for (const record of counts) for (const key of Object.keys(record)) for (const scope of scopesOf(splitPath(key))) known.add(scope)
  const place = splitPath(wanted)
  const wantedStaff = staffKeyOfPlace(place)
  const active = (scope: string): number => staff.filter(one => isActive(one) && inPath(pathOf(one), scope)).length
  const exact = [...known].find(one => norm(one) === wanted)
  const office = [...known].find(one => norm(one) === `${wanted}/${OFFICE_MARK}`)
  const path =
    (exact !== undefined && office !== undefined && isTeamPath(exact) && active(exact) === 0 ? office : exact) ??
    office ??
    (wantedStaff === undefined
      ? undefined
      : [...known].find(one => {
          const unit = splitPath(one)
          return staffKeyOfPlace(unit) === wantedStaff && norm(unit.team ?? '') === norm(place.team ?? '')
        }))
  if (path === undefined) return { kind: 'none' }
  const isAffiliate = path.startsWith('@') && !path.includes('/')
  const isGroup = !isTeamPath(path) && [...known].some(one => one !== path && inPath(one, path))
  const members = staff.filter(one => isActive(one) && inPath(pathOf(one), path))
  return { kind: 'unit', path, isDivision: isAffiliate || isGroup, members }
}

export function withoutUnit(record: Readonly<Record<string, number>>, path: string): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [key, value] of Object.entries(record)) {
    if (!inPath(joinPath(splitPath(key)), path)) out[key] = value
  }
  return out
}

export function describeMember(one: ChairmanEmployee): string {
  return `${shownPath(pathOf(one))}/${one.name ?? '?'} — ${one.task}`
}
