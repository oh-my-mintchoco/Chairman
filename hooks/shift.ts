import type { ChairmanEmployee } from '../types'
import { inPath, isIntern, joinPath, placeOf, positionUnit } from './chart'
import type { Position } from './chart'

export const LINGER_MS = 10 * 60 * 1000

export type ShiftTrigger = 'prompt' | 'timer'

export type ShiftInput = {
  staff: readonly ChairmanEmployee[]
  off: ReadonlySet<string>
  positions: ReadonlyMap<string, Position>
  doneAt: Readonly<Record<string, number>>
  now: number
  trigger: ShiftTrigger
  busy: ReadonlySet<string>
  blocked: ReadonlySet<string>
}

const HOLD_ORDER: Readonly<Record<Position, number>> = { teamLead: 0, officeHead: 1, divisionHead: 2, affiliateCeo: 3, coordinator: 4 }

function canLeave(one: ChairmanEmployee, input: ShiftInput): boolean {
  if (isIntern(one) || input.off.has(one.id) || input.busy.has(one.id) || input.blocked.has(one.id)) return false
  if (one.status === 'failed') return input.trigger === 'prompt'
  if (one.status !== 'done') return false
  if (input.trigger === 'prompt') return true
  const at = input.doneAt[one.id]
  return at !== undefined && input.now - at >= LINGER_MS
}

export function leavers(input: ShiftInput): string[] {
  const regulars = input.staff.filter(one => !isIntern(one) && one.status !== 'fired')
  const ready = regulars.filter(one => canLeave(one, input))
  const plain = ready.filter(one => !input.positions.has(one.id))
  const holders = ready
    .filter(one => input.positions.has(one.id))
    .sort((a, b) => HOLD_ORDER[input.positions.get(a.id) ?? 'teamLead'] - HOLD_ORDER[input.positions.get(b.id) ?? 'teamLead'])
  const gone = new Set([...input.off, ...plain.map(one => one.id)])
  const out = plain.map(one => one.id)
  for (const one of holders) {
    const position = input.positions.get(one.id)
    if (position === undefined) continue
    const unit = positionUnit(position, one)
    const crew = regulars.filter(other => other.id !== one.id && (position === 'coordinator' || inPath(joinPath(placeOf(other)), unit)))
    if (crew.every(other => gone.has(other.id))) {
      out.push(one.id)
      gone.add(one.id)
    }
  }
  return out
}
