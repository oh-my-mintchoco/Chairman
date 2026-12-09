import type { ChairmanLift, ChairmanRide, ChairmanRideKind, ChairmanRider, ChairmanTrip } from '../types'

export type RideKind = ChairmanRideKind

export type Rider = ChairmanRider

export type Ride = ChairmanRide

export type Trip = ChairmanTrip

export type Lift = ChairmanLift

export type Door = 'closed' | 'open' | 'deliver' | 'box'

export type Place = 'room' | 'car' | 'lobby' | 'road'

export type Step = { car: number; dir: '' | '^' | 'v'; door: Door; rider: Place; vacant: boolean; delivered: boolean }

export const TICK_MS = 60

export const QUEUE_CAP = 3

export const EMPTY_LIFT: Lift = { tick: 0, car: -1, seq: 0, queue: [] }

const ORDER: Readonly<Record<RideKind, number>> = { report: 0, in: 1, out: 2, fired: 2 }

const DOOR = 3
const BOARD = 5
const DELIVER = 12
const DOWN = 2
const LOBBY = 4
const ROAD = 7
const SEAT = 3

function span(ticks: number, fast: boolean): number {
  return fast ? Math.max(1, Math.ceil(ticks / 2)) : ticks
}

export function climbTicks(floors: number, fast: boolean): number {
  if (floors <= 0) return 0
  const ms = Math.min(150, Math.max(TICK_MS, 1200 / floors))
  return span(Math.max(1, Math.round(ms / TICK_MS)), fast)
}

function repeat(out: Step[], count: number, step: Step): void {
  for (let i = 0; i < count; i++) out.push(step)
}

function travel(out: Step[], from: number, to: number, ticks: number, base: Omit<Step, 'car' | 'dir'>): void {
  if (from === to) return
  const dir = to > from ? '^' : 'v'
  const delta = to > from ? 1 : -1
  for (let k = from + delta; delta > 0 ? k <= to : k >= to; k += delta) repeat(out, ticks, { ...base, car: k, dir })
}

export function stepsOf(trip: Trip): Step[] {
  const { ride, from, floor, top, fast } = trip
  const out: Step[] = []
  const idle = { door: 'closed' as const, vacant: false, delivered: false }
  if (ride.kind === 'in') {
    travel(out, from, 0, 1, { ...idle, rider: 'road' })
    const road = Math.max(span(ROAD, fast) - out.length, span(DOOR, fast))
    repeat(out, road, { car: 0, dir: '', door: 'open', rider: 'road', vacant: false, delivered: false })
    repeat(out, span(LOBBY, fast), { car: 0, dir: '', door: 'open', rider: 'lobby', vacant: false, delivered: false })
    repeat(out, span(DOOR, fast), { car: 0, dir: '', door: 'open', rider: 'car', vacant: false, delivered: false })
    repeat(out, span(DOOR, fast), { car: 0, dir: '', door: 'closed', rider: 'car', vacant: false, delivered: false })
    travel(out, 0, floor, climbTicks(floor, fast), { door: 'closed', rider: 'car', vacant: false, delivered: false })
    repeat(out, span(SEAT, fast), { car: floor, dir: '', door: 'open', rider: 'car', vacant: false, delivered: false })
    return out
  }
  travel(out, from, floor, 1, { ...idle, rider: 'room' })
  repeat(out, span(DOOR, fast), { car: floor, dir: '', door: 'open', rider: 'room', vacant: false, delivered: false })
  repeat(out, span(BOARD, fast), { car: floor, dir: '', door: 'open', rider: 'car', vacant: true, delivered: false })
  const carried: Door = ride.kind === 'fired' ? 'box' : 'closed'
  repeat(out, span(DOOR, fast), { car: floor, dir: '', door: carried, rider: 'car', vacant: true, delivered: false })
  if (ride.kind === 'report') {
    travel(out, floor, top, climbTicks(top - floor, fast), { door: 'closed', rider: 'car', vacant: true, delivered: false })
    repeat(out, span(DELIVER, fast), { car: top, dir: '', door: 'deliver', rider: 'car', vacant: true, delivered: true })
    return out
  }
  travel(out, floor, 0, span(DOWN, fast), { door: carried, rider: 'car', vacant: true, delivered: false })
  repeat(out, span(DOOR, fast), { car: 0, dir: '', door: ride.kind === 'fired' ? 'box' : 'open', rider: 'car', vacant: true, delivered: false })
  repeat(out, span(LOBBY, fast), { car: 0, dir: '', door: 'open', rider: 'lobby', vacant: true, delivered: false })
  repeat(out, span(ROAD, fast), { car: 0, dir: '', door: 'closed', rider: 'road', vacant: true, delivered: false })
  return out
}

export function endFloor(trip: Trip): number {
  if (trip.ride.kind === 'report') return trip.top
  if (trip.ride.kind === 'in') return trip.floor
  return 0
}

export function enqueue(lift: Lift, ride: Omit<Ride, 'seq'>): Lift | undefined {
  if (lift.queue.some(one => one.rider.id === ride.rider.id && one.kind === ride.kind)) return lift
  if (lift.trip?.ride.rider.id === ride.rider.id && lift.trip.ride.kind === ride.kind) return lift
  if (lift.queue.length >= QUEUE_CAP) return undefined
  return { ...lift, seq: lift.seq + 1, queue: [...lift.queue, { ...ride, seq: lift.seq + 1 }] }
}

export function withdraw(lift: Lift, id: string, kinds: readonly RideKind[]): { lift: Lift; removed: RideKind[] } {
  const removed = lift.queue.filter(one => one.rider.id === id && kinds.includes(one.kind)).map(one => one.kind)
  if (removed.length === 0) return { lift, removed }
  return { lift: { ...lift, queue: lift.queue.filter(one => !(one.rider.id === id && kinds.includes(one.kind))) }, removed }
}

export function nextRide(queue: readonly Ride[]): Ride | undefined {
  return [...queue].sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || a.seq - b.seq)[0]
}

export function isBusy(lift: Lift): boolean {
  return lift.trip !== undefined || lift.queue.length > 0
}

export function advance(lift: Lift, top: number, floorOf: (rider: Rider) => number): Lift {
  const tick = lift.tick + 1
  let car = lift.car
  let trip = lift.trip
  if (trip !== undefined && tick - trip.start >= stepsOf(trip).length) {
    car = endFloor(trip)
    trip = undefined
  }
  let queue = lift.queue
  if (trip === undefined && queue.length > 0) {
    const ride = nextRide(queue)
    if (ride !== undefined) {
      const fast = queue.length >= 2
      queue = queue.filter(one => one !== ride)
      const floor = Math.max(0, Math.min(top - 1, floorOf(ride.rider)))
      trip = { ride, start: tick, from: car < 0 ? top : Math.min(car, top), floor, top, fast }
    }
  }
  return { tick, car, seq: lift.seq, queue, ...(trip !== undefined ? { trip } : {}) }
}

export type LiftView = {
  step?: Step
  trip?: Trip
  car: number
  waiting: readonly Ride[]
}

export function viewOf(lift: Lift, top: number): LiftView {
  const trip = lift.trip
  const steps = trip === undefined ? [] : stepsOf(trip)
  const step = trip === undefined ? undefined : steps[Math.max(0, lift.tick - trip.start)]
  const car = step?.car ?? (lift.car < 0 ? top : Math.min(lift.car, top))
  return { ...(step !== undefined ? { step } : {}), ...(trip !== undefined && step !== undefined ? { trip } : {}), car, waiting: [...lift.queue].sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || a.seq - b.seq) }
}
