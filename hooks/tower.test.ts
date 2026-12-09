import { describe, expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'
import type { Engine } from 'claude-code/testing'

import type { ChairmanEmployee, ChairmanOffice } from '../types'
import { displayWidth, positionsOf } from './chart'
import { EMPTY_LIFT, QUEUE_CAP, advance, enqueue, isBusy, stepsOf, viewOf, withdraw } from './lift'
import type { Lift, Rider } from './lift'
import { LINGER_MS, leavers } from './shift'
import { BIG_WIDTH, FIGURE_WIDTH, FRAMES, MINI_WIDTH, bigFigure, ceoFigure, figure, frameOf, mini } from './avatar'
import type { AvatarKit, Mood } from './avatar'
import { memberView, teamView } from './drill'
import { planOf, renderTower } from './tower'
import type { TowerInput } from './tower'

const MODEL_OF: Record<string, string> = { 사원: 'haiku', 과장: 'sonnet', 부장: 'opus', 상무: 'opus' }

function person(id: string, department: string, status: ChairmanEmployee['status'] = 'working', rank = '과장', extra: Partial<ChairmanEmployee> = {}): ChairmanEmployee {
  const model = MODEL_OF[rank]
  return { id, name: `직원${id}`, department, task: `일 ${id}`, rank, years: '3년차', status, ...(model !== undefined ? { model } : {}), ...extra }
}

function officeOf(staff: ChairmanEmployee[], extra: Partial<ChairmanOffice> = {}): ChairmanOffice {
  const hired: Record<string, number> = {}
  for (const one of staff) hired[one.department] = (hired[one.department] ?? 0) + 1
  return { isOn: true, isAuto: true, staff, hired, ...extra }
}

function draw(office: ChairmanOffice, width: number, rows: number, more: Partial<TowerInput> = {}) {
  return renderTower({ office, locale: 'ko', kit: 'clawd', width, rows, off: new Set(), animate: true, lift: EMPTY_LIFT, ...more })
}

function fits(lines: readonly { text: string }[], width: number, rows: number): void {
  for (const line of lines) expect(displayWidth(line.text)).toBeLessThanOrEqual(width)
  expect(lines.length).toBeLessThanOrEqual(rows)
}

const SMALL = officeOf([person('1', '개발본부/백엔드팀', 'working', '부장'), person('2', '개발본부/프론트엔드팀', 'done'), person('3', 'QA팀', 'failed', '사원')])

const LARGE = officeOf([
  ...Array.from({ length: 6 }, (_, i) => person(`b${i}`, '개발본부/백엔드팀', i < 2 ? 'working' : 'done')),
  ...Array.from({ length: 3 }, (_, i) => person(`f${i}`, '개발본부/프론트엔드팀', 'done')),
  person('m1', '마케팅본부/콘텐츠팀', 'done'),
  person('m2', '마케팅본부/광고팀', 'done'),
  person('m3', '마케팅본부/브랜드팀', 'working'),
  person('q1', 'QA팀', 'done'),
  person('r1', '리서치팀', 'done'),
  person('a1', '감사실', 'done'),
  person('p1', '@pay/개발본부', 'done'),
])

describe('building', () => {
  test('a small company stacks the lobby, the division floors and the CEO office', () => {
    const tower = draw(SMALL, 100, 60)
    const text = tower.rows.map(row => row.text).join('\n')
    fits(tower.rows, 100, 60)
    expect(tower.animated).toBe(true)
    expect(text).toContain('🏢  본사 빌딩')
    expect(text).toContain('사장 (나) · 🤖 자율 지시 ON')
    expect(text).toContain('👑')
    expect(text).toMatch(/│ 1F │ {2}로비/)
    expect(text).toMatch(/│ 2F │ {2}💻 백엔드팀 +│ {2}💻 프론트엔드팀/)
    expect(text).toContain('─ 개발본부 ─')
    expect(text).toContain('┬─[4F]────╮')
    expect(text).toContain('╰────┬───────┬────╯')
    expect(text).toMatch(/╭────┬─+┴─+┴─+┬─\[4F\]/)
    expect(text).toContain('▄█▛█▜█▄  직원1 부장')
    expect(text).toContain(' ▛▛╤▜▜   일 1')
    expect(text).toContain(' █▚█▞█   직원3 사원')
    expect(text).toContain('▀▛▛▀▜▜▀  실패')
    expect(text).not.toMatch(/─ QA팀 ─/)
    expect(text.indexOf('│ 4F │')).toBeLessThan(text.indexOf('│ 1F │'))
    expect(tower.targets.map(one => one.key)).toEqual(expect.arrayContaining(['room:division:QA팀#1']))
  })

  test('a large company splits crowded rooms and adds floors, affiliates last below the staff', () => {
    const tower = draw(LARGE, 100, 200)
    const text = tower.rows.map(row => row.text).join('\n')
    fits(tower.rows, 100, 200)
    expect(text).toContain('백엔드팀 1/2')
    expect(text).toContain('백엔드팀 2/2')
    expect(text).toContain('개발본부 1/')
    expect(text).toContain('🛂 감사실')
    expect(text).toContain('🏢 pay')
    expect(tower.plan.floors[0]?.kind).toBe('lobby')
    expect(tower.plan.floors[tower.plan.top]?.kind).toBe('ceo')
    for (const floor of tower.plan.floors) expect(floor.rooms.length).toBeLessThanOrEqual(2)
    const staffFloor = tower.plan.floors.findIndex(floor => floor.rooms.some(room => room.unit.staffKey !== undefined))
    const divisionFloor = tower.plan.floors.findIndex(floor => floor.label.startsWith('마케팅본부'))
    expect(staffFloor).toBeGreaterThan(divisionFloor)
  })

  test('a short pane folds the quiet floors first and keeps the busy ones open', () => {
    const tower = draw(LARGE, 100, 34)
    const text = tower.rows.map(row => row.text).join('\n')
    fits(tower.rows, 100, 34)
    expect(tower.folded).toBeGreaterThan(0)
    expect(text).toContain('▸ ')
    expect(text).toContain('직원m3 과장')
    expect(text).toContain('직원b0 과장')
    expect(tower.targets.some(one => one.key.startsWith('floor:'))).toBe(true)
  })

  test('60 columns puts the partner annex below; a short pane goes static and drops the roof sign', () => {
    const office = officeOf([person('1', 'QA팀', 'done')], {
      engagements: [{ id: 'e1', partner: 'codex', task: '리뷰', status: 'working', department: 'QA팀' } as never],
    })
    const tower = draw(office, 60, 60)
    const text = tower.rows.map(row => row.text).join('\n')
    fits(tower.rows, 60, 60)
    expect(text).toContain('┬─[3F]────╮')
    expect(text).toMatch(/┄┄ 🤝 협력사 +\[o_o\] codex/)
    expect(tower.animated).toBe(true)
    const short = draw(LARGE, 60, 16)
    fits(short.rows, 60, 16)
    expect(short.rows.map(row => row.text).join('\n')).not.toContain('|>')
    const tiny = draw(LARGE, 50, 16)
    const tinyText = tiny.rows.map(row => row.text).join('\n')
    fits(tiny.rows, 50, 16)
    expect(tiny.animated).toBe(false)
    expect(tinyText).not.toContain('║')
    expect(tinyText).not.toContain('|>')
    expect(tinyText).toContain('🏢 본사 빌딩 · 10층')
  })

  test('the face avatar set keeps the Clawd footprint', () => {
    const clawd = draw(SMALL, 100, 60)
    const face = draw(SMALL, 100, 60, { kit: 'face' })
    const text = face.rows.map(row => row.text).join('\n')
    expect(text).toContain(' (o_o)   직원1 부장')
    expect(text).toContain(' (x_x)   직원3 사원')
    expect(text).not.toContain('▄█▛█▜█▄')
    expect(face.rows.length).toBe(clawd.rows.length)
    face.rows.forEach((row, i) => expect(displayWidth(row.text)).toBe(displayWidth(clawd.rows[i]?.text ?? '')))
  })

  test('an overloaded employee wears the 🚨 mark and the lobby desk shows approvals', () => {
    const office = officeOf([person('1', 'QA팀', 'working', '과장', { reengaged: 4 })])
    const tower = draw(office, 100, 60, { desk: [[{ text: '📝 결재 대기 #1' }]], deskSummary: '📝 결재 1' })
    const text = tower.rows.map(row => row.text).join('\n')
    expect(text).toContain('직원1 과장 ↻4 🚨')
    expect(text).toMatch(/│ {2}📝 결재 대기 #1/)
    expect(text).toContain('📝 결재 1')
  })

  test('people who left work are counted on their room and hidden from it', () => {
    const office = officeOf([person('1', 'QA팀', 'done'), person('2', 'QA팀', 'done')])
    const tower = draw(office, 100, 60, { off: new Set(['1']) })
    const text = tower.rows.map(row => row.text).join('\n')
    expect(text).toContain('퇴근 1')
    expect(text).not.toContain('직원1 ')
    expect(text).toContain('직원2 ')
    expect(planOf(office, new Set(['1']), 'ko').floors.flatMap(floor => floor.rooms).flatMap(room => room.people).map(one => one.id)).toEqual(['2'])
  })
})

const KITS: AvatarKit[] = ['clawd', 'face']
const MOODS: Mood[] = ['work', 'done', 'rep', 'fail']
const KEYS = [undefined, 'associate', 'manager', 'director', 'vp'] as const

describe('working animation', () => {
  test('every frame of every sprite keeps the same display width', () => {
    for (const kit of KITS) {
      for (const mood of MOODS) {
        for (let beat = -3; beat < FRAMES * 3; beat++) {
          for (const key of KEYS) {
            const fig = figure(mood, key, kit, beat)
            expect(displayWidth(fig.face)).toBe(FIGURE_WIDTH)
            expect(displayWidth(fig.legs.join(''))).toBe(FIGURE_WIDTH)
            for (const piece of bigFigure(mood, key, kit, beat)) expect(displayWidth(piece.join(''))).toBe(BIG_WIDTH)
          }
          const ceo = ceoFigure(mood, kit, beat)
          expect(displayWidth(ceo.face)).toBe(FIGURE_WIDTH)
          expect(displayWidth(ceo.legs.join(''))).toBe(FIGURE_WIDTH)
          expect(displayWidth(mini(mood, kit, beat))).toBe(MINI_WIDTH)
        }
      }
    }
  })

  test('frame selection is deterministic per tick, cycles, and only working sprites move', () => {
    expect(frameOf(undefined)).toBe(0)
    expect(frameOf(Number.NaN)).toBe(0)
    expect(Array.from({ length: FRAMES * 2 }, (_, i) => frameOf(i))).toEqual([0, 1, 2, 3, 0, 1, 2, 3])
    expect(frameOf(-1)).toBe(FRAMES - 1)
    expect(frameOf(12345)).toBe(frameOf(12345))
    const poses = (mood: Mood) => new Set(Array.from({ length: FRAMES }, (_, i) => JSON.stringify(figure(mood, 'manager', 'clawd', i))))
    expect(poses('work').size).toBeGreaterThanOrEqual(2)
    expect(poses('done').size).toBe(1)
    expect(poses('fail').size).toBe(1)
    expect(poses('rep').size).toBe(1)
  })

  test('the building keeps its layout on every beat and redraws the same frame for the same beat', () => {
    const office = officeOf([person('1', 'QA팀', 'working', '과장'), person('2', 'QA팀', 'done', '과장'), person('i', 'QA팀', 'working', '사원', { tier: 'intern' })])
    for (const [width, rows] of [
      [100, 60],
      [60, 30],
      [44, 30],
    ] as const) {
      const frames = Array.from({ length: FRAMES }, (_, beat) => draw(office, width, rows, { beat }).rows.map(row => row.text))
      const first = frames[0] ?? []
      for (const frame of frames) {
        expect(frame.length).toBe(first.length)
        frame.forEach((line, i) => expect(displayWidth(line)).toBe(displayWidth(first[i] ?? '')))
        fits(frame.map(text => ({ text })), width, rows)
      }
      expect(new Set(frames.map(frame => frame.join('\n'))).size).toBeGreaterThan(1)
      expect(draw(office, width, rows, { beat: 7 }).rows.map(row => row.text)).toEqual(draw(office, width, rows, { beat: 7 }).rows.map(row => row.text))
      expect(draw(office, width, rows, { beat: 4 }).rows.map(row => row.text)).toEqual(frames[0])
      expect(draw(office, width, rows).rows.map(row => row.text)).toEqual(frames[0])
      const resting = frames.map(frame => frame.find(line => line.includes('직원2 과장')))
      expect(new Set(resting).size).toBe(1)
    }
  })
})

describe('redesign QA fixes', () => {
  const crowd = officeOf(
    [
      person('1', '개발본부/백엔드팀', 'working', '부장'),
      person('2', '개발본부/백엔드팀', 'done'),
      person('3', '개발본부/프론트엔드팀', 'working'),
      person('i', '개발본부/백엔드팀', 'working', '사원', { tier: 'intern' }),
      person('4', 'QA팀', 'failed', '사원'),
      person('5', '리서치팀', 'done'),
    ],
    {
      engagements: [{ id: 'e1', partner: 'codex', task: '리뷰', status: 'working', department: 'QA팀', seq: 1 } as never],
      reports: [{ id: '5', name: '직원5', department: '리서치팀', task: '조사', status: 'done', seq: 1 }],
    },
  )

  test('the chairman tally keeps every item whole at 80, 100 with or without the annex, and 120 columns', () => {
    const many = [
      ...Array.from({ length: 11 }, (_, i) => person(`w${i}`, `개발본부/팀${i % 3}`, 'working')),
      ...Array.from({ length: 5 }, (_, i) => person(`d${i}`, 'QA팀', 'done')),
      person('f', 'QA팀', 'failed', '사원'),
      person('i', 'QA팀', 'working', '사원', { tier: 'intern' }),
    ]
    const reports = [{ id: 'd0', name: '직원d0', department: 'QA팀', task: '조사', status: 'done' as const, seq: 1 }]
    const annex = { engagements: [{ id: 'e1', partner: 'codex', task: '리뷰', status: 'working', department: 'QA팀', seq: 1 } as never] }
    const cases: [number, Partial<ChairmanOffice>][] = [
      [80, annex],
      [100, annex],
      [100, {}],
      [120, annex],
    ]
    for (const [width, extra] of cases) {
      const tower = draw(officeOf(many, { reports, ...extra }), width, 200)
      const lines = tower.rows.map(row => row.text)
      const top = lines.findIndex(line => line.includes('👑'))
      const ceo = lines.slice(top, top + 3).join('\n')
      for (const item of ['근무중 11', '완료 5', '실패 1', '인턴 1', '📨 보고 1건']) expect(ceo).toContain(item)
      expect(ceo).not.toContain('…')
      expect(ceo).not.toMatch(/[^ ]📨 보고/)
    }
  })

  test('a narrow chairman tally shortens whole items and marks anything it leaves out', () => {
    const small = officeOf([
      person('w1', '개발팀', 'working'),
      person('w2', '개발팀', 'working'),
      person('d1', 'QA팀', 'done'),
      person('d2', 'QA팀', 'done'),
      person('f', 'QA팀', 'failed', '사원'),
      person('i', 'QA팀', 'working', '사원', { tier: 'intern' }),
    ])
    const big = officeOf([
      ...Array.from({ length: 11 }, (_, i) => person(`w${i}`, `개발본부/팀${i % 3}`, 'working')),
      ...Array.from({ length: 15 }, (_, i) => person(`d${i}`, 'QA팀', 'done')),
      person('f', 'QA팀', 'failed', '사원'),
      ...Array.from({ length: 12 }, (_, i) => person(`i${i}`, 'QA팀', 'working', '사원', { tier: 'intern' })),
    ])
    const ceoOf = (office: ChairmanOffice, width: number): string => {
      const lines = draw(office, width, 400).rows.map(row => row.text)
      const top = lines.findIndex(line => line.includes('👑'))
      return lines.slice(top, top + 3).join('\n')
    }
    const at60 = ceoOf(small, 60)
    for (const item of [/근무중 ?2/, /완료 ?2/, /실패 ?1/, /인턴 ?1/]) expect(at60).toMatch(item)
    for (const office of [small, big]) {
      for (let width = 40; width <= 70; width++) {
        const ceo = ceoOf(office, width)
        expect(ceo.split('\n').find(line => /근무중/.test(line)) ?? '').not.toMatch(/[^ ]…/)
        const counts = office === small ? [/근무중 ?2/, /완료 ?2/, /실패 ?1/, /인턴 ?1/] : [/근무중 ?11/, /완료 ?15/, /실패 ?1/, /인턴 ?12/]
        if (!counts.every(item => item.test(ceo))) expect(ceo).toMatch(/\d …/)
      }
    }
  })

  test('a right-hand note never touches the text on its left', () => {
    for (let width = 56; width <= 140; width++) {
      for (const deskSummary of [undefined, '📝 결재 3 · 👥 심의 2']) {
        const tower = draw(crowd, width, 80, deskSummary !== undefined ? { deskSummary } : {})
        for (const row of tower.rows) {
          expect(row.text).not.toMatch(/[^ ]📨 보고/)
          expect(row.text).not.toMatch(/[^ ]📝 결재 3/)
        }
      }
    }
  })

  function liftAt(top: number, floor: number, ride: Rider, want: (step: { door: string; rider: string; vacant: boolean }) => boolean): Lift {
    let lift: Lift = enqueue(EMPTY_LIFT, { kind: 'report', rider: ride }) ?? EMPTY_LIFT
    for (let i = 0; i < 200; i++) {
      lift = advance(lift, top, () => floor)
      const step = viewOf(lift, top).step
      if (step !== undefined && want(step)) return lift
    }
    throw new Error('no such step')
  }

  test('an empty car shows its doors open while the rider walks out of the room, closed otherwise', () => {
    const office = officeOf([person('1', 'QA팀', 'done')])
    const top = planOf(office, new Set(), 'ko').top
    const ride: Rider = { id: '1', name: '직원1', rank: '과장', mood: 'rep', path: 'QA팀' }
    const open = draw(office, 100, 60, { lift: liftAt(top, 1, ride, step => step.door === 'open' && step.rider === 'room') }).rows.map(row => row.text).join('\n')
    expect(open).toContain('│┌──   ──┐│')
    expect(open).toContain('│└──   ──┘│')
    const idle = draw(office, 100, 60).rows.map(row => row.text).join('\n')
    expect(idle).toContain('│┌───────┐│')
    expect(idle).not.toContain('──   ──')
  })

  test('a rider without a stored title wears the same rank mark in the car as in the room', () => {
    const office = officeOf([person('1', 'QA팀', 'done'), person('2', 'QA팀', 'working', '부장')])
    const top = planOf(office, new Set(), 'ko').top
    const ride: Rider = { id: '1', name: '직원1', rank: '과장', mood: 'rep', path: 'QA팀' }
    const before = draw(office, 100, 60).rows.map(row => row.text).join('\n')
    expect(before).toContain(' ▛▛▾▜▜   ✓ 완료')
    const riding = draw(office, 100, 60, { lift: liftAt(top, 1, ride, step => step.vacant && step.rider === 'car' && step.door === 'closed') }).rows.map(row => row.text).join('\n')
    expect(riding).toContain('│[ ▛▛▾▜▜ ]│')
    expect(riding).toContain('│[▀█▛█▜█▀]│')
  })

  test('every mini pose differs, reporting included, and the manager badge is a narrow, non-ambiguous mark', () => {
    for (const kit of KITS) {
      const working = new Set(Array.from({ length: FRAMES }, (_, i) => mini('work', kit, i)))
      const still = (['rep', 'done', 'fail'] as const).map(mood => mini(mood, kit))
      expect(new Set(still).size).toBe(3)
      for (const pose of still) expect(working.has(pose)).toBe(false)
    }
    const badge = figure('work', 'manager', 'clawd').legs[1]
    expect(badge).toBe('▾')
    expect(displayWidth(badge)).toBe(1)
    expect(/\p{Extended_Pictographic}/u.test(badge)).toBe(false)
  })

  test('the employee card moves only while that employee works', () => {
    const office = officeOf([person('w', 'QA팀', 'working'), person('d', 'QA팀', 'done')])
    const plan = planOf(office, new Set(), 'ko')
    const frames = (id: string, off: Set<string> = new Set()) =>
      new Set(Array.from({ length: FRAMES }, (_, beat) => (memberView({ office, locale: 'ko', kit: 'clawd', width: 90, plan, off, log: {}, beat }, id)?.rows ?? []).map(row => row.text).join('\n')))
    expect(frames('w').size).toBeGreaterThan(1)
    expect(frames('d').size).toBe(1)
    expect(frames('d', new Set(['d'])).size).toBe(1)
    const room = plan.floors.flatMap(floor => floor.rooms)[0]
    const team = new Set(Array.from({ length: FRAMES }, (_, beat) => (teamView({ office, locale: 'ko', kit: 'clawd', width: 90, plan, off: new Set(), log: {}, beat }, room?.key ?? '')?.rows ?? []).map(row => row.text).join('\n')))
    expect(team.size).toBeGreaterThan(1)
  })
})

const STATES: ChairmanEmployee['status'][] = ['working', 'done', 'failed', 'done']
const CROWD: ChairmanEmployee[] = []
for (let d = 0; d < 6; d++) for (let k = 0; k < 6; k++) CROWD.push(person(`d${d}k${k}`, `본부${d}/팀${k % 2}`, STATES[(d + k) % 4], k === 0 ? '부장' : '과장'))
CROWD.push(person('s1', '감사실', 'done'), person('s2', '인사팀', 'working'), person('a1', '@pay/개발본부/백엔드팀', 'done'), person('a2', '@shop/영업본부', 'working'))
const TOWER = officeOf(CROWD, {
  reports: CROWD.filter(one => one.status !== 'working')
    .slice(0, 5)
    .map((one, i) => ({ id: one.id, name: one.name, department: one.department, task: one.task, status: one.status === 'failed' ? ('failed' as const) : ('done' as const), seq: i + 1 })),
})

function busyLift(top: number, ticks: number): Lift {
  let lift: Lift = EMPTY_LIFT
  for (const id of ['d0k1', 'd1k1', 'd2k1']) lift = enqueue(lift, { kind: 'report', rider: { id, name: id, rank: '과장', mood: 'rep', path: '본부0/팀1' } }) ?? lift
  for (let i = 0; i < ticks; i++) lift = advance(lift, top, () => 2)
  return lift
}

describe('tall buildings', () => {
  test('a 40-person, 11-floor building renders a tick in a few milliseconds', () => {
    const top = planOf(TOWER, new Set(), 'ko').top
    for (const [width, rows] of [
      [100, 60],
      [100, 25],
      [60, 20],
    ] as const) {
      let lift = busyLift(top, 0)
      const times: number[] = []
      for (let i = 0; i < 60; i++) {
        lift = advance(lift, top, () => 2)
        const office = JSON.parse(JSON.stringify(TOWER)) as ChairmanOffice
        const t0 = performance.now()
        const tower = renderTower({ office, locale: 'ko', kit: 'clawd', width, rows, off: new Set(), animate: true, lift })
        times.push(performance.now() - t0)
        fits(tower.rows, width, rows)
      }
      const warm = times.slice(3)
      expect(warm.reduce((a, b) => a + b, 0) / warm.length).toBeLessThan(15)
    }
  })

  test('every size fits; a building too tall scrolls with more-floors lines and keeps the moving car in view', () => {
    const top = planOf(TOWER, new Set(), 'ko').top
    for (const width of [60, 80, 100, 140]) {
      for (let rows = 8; rows <= 70; rows += 3) {
        for (const ticks of [0, 6, 14, 25]) fits(draw(TOWER, width, rows, { lift: busyLift(top, ticks) }).rows, width, rows)
      }
    }
    for (let ticks = 0; ticks < 40; ticks++) {
      const tower = draw(TOWER, 60, 14, { lift: busyLift(top, ticks) })
      const text = tower.rows.map(row => row.text).join('\n')
      fits(tower.rows, 60, 14)
      expect(text).toContain('│11F │')
      expect(text).toMatch(/│ 1F │ {2}로비/)
      expect(text).toMatch(/▸ (위로|아래로) \d+층 더/)
      const lift = busyLift(top, ticks)
      if (tower.animated && viewOf(lift, top).step !== undefined) expect(tower.rows.some(row => /│(\[|┌|📨|📦| )[^│]{1,8}│ *$/.test(row.text))).toBe(true)
    }
    const still = draw(TOWER, 60, 14, { scroll: 0 })
    expect(still.scroll?.max ?? 0).toBeGreaterThan(0)
    expect(still.targets.map(one => one.key)).toContain('scroll:down')
    const down = draw(TOWER, 60, 14, { scroll: still.scroll?.max ?? 0 })
    expect(down.targets.map(one => one.key)).toContain('scroll:up')
    expect(down.rows.map(row => row.text).join('\n')).toMatch(/┆ {4}┆ {2}▸ 위로 \d+층 더/)
  })

  test('folding never merges across an affiliate band or the staff floor, and no rule sits under a band', () => {
    for (const rows of [20, 23, 25, 28, 31, 35, 40]) {
      const tower = draw(TOWER, 100, rows)
      const lines = tower.rows.map(row => row.text)
      lines.forEach((line, i) => {
        if (line.includes('╞════╪')) expect(lines[i + 1] ?? '').not.toContain('├────┼')
        if (/▸ [^│]*스태프/.test(line)) expect(line).not.toMatch(/▸ (영업본부|개발본부|본부\d)[^│]*스태프|▸ 스태프 · /)
      })
      for (const line of lines.filter(one => /▸ [^│]* · [^│]*/.test(one) && /│\s*\d+-\d+F│/.test(one))) {
        const label = /▸ ([^│]*?) {2}/.exec(line)?.[1] ?? ''
        const names = label.split(' · ')
        const zones = new Set(names.map(name => (name === '스태프' ? 'staff' : name === '영업본부' ? 'shop' : name === '개발본부' ? 'pay' : 'main')))
        expect(zones.size).toBe(1)
      }
    }
    const open = draw(TOWER, 100, 400).rows.map(row => row.text)
    const band = open.findIndex(line => line.includes('🏢 shop'))
    expect(open[band + 1]).not.toContain('├────┼')
    expect(open[band]).toContain(' 개발본부 ')
  })

  test('drill views stay inside the pane at every width, long tool names included', () => {
    const plan = planOf(TOWER, new Set(), 'ko')
    const tool = 'mcp__plugin_github_github__add_comment_to_pending_review'
    const actions = Array.from({ length: 6 }, (_, i) => ({ at: i * 60000, tool, what: '아주 긴 작업 설명 '.repeat(8), outcome: 'ok' as const }))
    const room = plan.floors.flatMap(floor => floor.rooms).find(one => one.unit.members.some(member => member.id === 'd0k1'))
    for (let width = 20; width <= 140; width++) {
      const input = { office: TOWER, locale: 'ko' as const, kit: 'clawd' as const, width, plan, off: new Set<string>(), log: { d0k1: { start: 0, end: 60000, actions, summary: ['요약 '.repeat(40)] } }, now: 600000 }
      for (const view of [teamView(input, room?.key ?? ''), memberView(input, 'd0k1')]) {
        for (const row of view?.rows ?? []) expect(displayWidth(row.text)).toBeLessThanOrEqual(width)
      }
    }
  })
})

function rider(id: string): Rider {
  return { id, name: id, rank: '과장', mood: 'rep', path: 'QA팀' }
}

function run(lift: Lift, top: number, floor: number, ticks: number): Lift[] {
  const out: Lift[] = []
  let state = lift
  for (let i = 0; i < ticks; i++) {
    state = advance(state, top, () => floor)
    out.push(state)
  }
  return out
}

describe('elevator', () => {
  test('a report ride calls the car, boards, climbs to the top floor and delivers', () => {
    const queued = enqueue(EMPTY_LIFT, { kind: 'report', rider: rider('a') })
    expect(queued?.queue.length).toBe(1)
    const frames = run(queued ?? EMPTY_LIFT, 5, 2, 80)
    const views = frames.map(state => viewOf(state, 5))
    const doors = views.map(view => view.step?.door ?? '-')
    expect(views[0]?.step?.car).toBe(4)
    expect(views[0]?.step?.dir).toBe('v')
    expect(doors.indexOf('open')).toBeLessThan(doors.indexOf('deliver'))
    expect(views.find(view => view.step?.door === 'open')?.step?.car).toBe(2)
    expect(views.find(view => view.step?.door === 'deliver')?.step?.car).toBe(5)
    expect(views.some(view => view.step?.dir === '^' && view.step.car === 3)).toBe(true)
    expect(views.find(view => view.step?.vacant === true)?.step?.rider).toBe('car')
    const trip = frames[0]?.trip
    expect(trip).toBeDefined()
    const length = trip === undefined ? 0 : stepsOf(trip).length
    expect(isBusy(frames[length] ?? EMPTY_LIFT)).toBe(false)
    expect(frames[length]?.car).toBe(5)
  })

  test('climbing takes the real floor count, at most 1.2 seconds', () => {
    const climb = (top: number) => {
      const trip = advance(enqueue(EMPTY_LIFT, { kind: 'report', rider: rider('a') }) ?? EMPTY_LIFT, top, () => 1).trip
      return trip === undefined ? 0 : stepsOf(trip).filter(step => step.dir === '^').length
    }
    expect(climb(3)).toBe(2 * 3)
    expect(climb(12) * 60).toBeLessThanOrEqual(1200 + 60 * 11)
    expect(climb(12)).toBeGreaterThan(climb(3))
  })

  test('riders queue up to the cap, reports go first, and a crowd rides fast', () => {
    let lift: Lift = EMPTY_LIFT
    lift = enqueue(lift, { kind: 'out', rider: rider('o') }) ?? lift
    lift = enqueue(lift, { kind: 'report', rider: rider('a') }) ?? lift
    lift = enqueue(lift, { kind: 'report', rider: rider('a') }) ?? lift
    lift = enqueue(lift, { kind: 'report', rider: rider('b') }) ?? lift
    expect(lift.queue.length).toBe(QUEUE_CAP)
    expect(enqueue(lift, { kind: 'report', rider: rider('c') })).toBeUndefined()
    const started = advance(lift, 4, () => 1)
    expect(started.trip?.ride.rider.id).toBe('a')
    expect(started.trip?.fast).toBe(true)
    expect(viewOf(started, 4).waiting.map(one => one.rider.id)).toEqual(['b', 'o'])
    const pulled = withdraw(started, 'o', ['out'])
    expect(pulled.removed).toEqual(['out'])
    expect(pulled.lift.queue.map(one => one.rider.id)).toEqual(['b'])
  })

  test('leaving rides down and out the door; a fired rider carries a box; arriving rides up', () => {
    const out = run(enqueue(EMPTY_LIFT, { kind: 'out', rider: rider('a') }) ?? EMPTY_LIFT, 4, 2, 60).map(state => viewOf(state, 4).step)
    const places = out.map(step => step?.rider)
    expect(places.indexOf('lobby')).toBeGreaterThan(places.indexOf('car'))
    expect(places.indexOf('road')).toBeGreaterThan(places.indexOf('lobby'))
    expect(out.some(step => step?.dir === 'v' && step.car === 1)).toBe(true)
    const fired = run(enqueue(EMPTY_LIFT, { kind: 'fired', rider: rider('a') }) ?? EMPTY_LIFT, 4, 2, 60).map(state => viewOf(state, 4).step?.door)
    expect(fired).toContain('box')
    const back = run(enqueue(EMPTY_LIFT, { kind: 'in', rider: rider('a') }) ?? EMPTY_LIFT, 4, 2, 60).map(state => viewOf(state, 4).step)
    const backPlaces = back.map(step => step?.rider)
    expect(backPlaces[0]).toBe('road')
    expect(backPlaces.indexOf('car')).toBeGreaterThan(backPlaces.indexOf('lobby'))
    expect(back.some(step => step?.dir === '^' && step.car === 2)).toBe(true)
  })
})

describe('going home', () => {
  const lead = person('L', '개발본부/백엔드팀', 'done', '부장')
  const crew = person('C', '개발본부/백엔드팀', 'done')
  const failed = person('F', '개발본부/백엔드팀', 'failed')
  const staff = [lead, crew, failed]
  const positions = positionsOf({ staff, hired: { '개발본부/백엔드팀': 3 } })
  const base = { staff, off: new Set<string>(), positions, doneAt: { L: 0, C: 0 }, now: 0, busy: new Set<string>(), blocked: new Set<string>() }

  test('the next prompt sends everyone home, the team lead last', () => {
    expect(positions.get('L')).toBeDefined()
    expect(leavers({ ...base, trigger: 'prompt' })).toEqual(['C', 'F', 'L'])
  })

  test('ten minutes after done sends done people home; failed ones wait for a prompt', () => {
    expect(leavers({ ...base, trigger: 'timer', now: LINGER_MS - 1 })).toEqual([])
    expect(leavers({ ...base, trigger: 'timer', now: LINGER_MS })).toEqual(['C'])
    expect(leavers({ ...base, trigger: 'timer', now: LINGER_MS, off: new Set(['C', 'F']) })).toEqual(['L'])
  })

  test('people still riding or waiting on approval stay', () => {
    expect(leavers({ ...base, trigger: 'prompt', busy: new Set(['C']) })).toEqual(['F'])
    expect(leavers({ ...base, trigger: 'prompt', blocked: new Set(['F']) })).toEqual(['C'])
  })
})

function engine(on: On) {
  const clock = mock.clock(on)
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__chairman__${e.name}` } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.close', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.invalidate', () => ({ value: undefined }))
  on('tool.offer', () => ({ isOffered: true }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', (_, e, next) => (String(e.tool).startsWith('mcp__') ? next(e) : { result: { status: 'completed', agentId: `agent-${String((e as { tool_use_id?: string }).tool_use_id)}` } }))
  on('agent.spawn', (_, e) => ({ model: 'claude-sonnet-5', agentId: `agent-${e.tool_use_id}` }))
  on('agent.call', () => ({ value: { result: {} } }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))
  return clock
}

const KO = { options: { language: 'ko' } } as const

const RUN = { command: 'chairman', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } } as const

async function begin($: Engine) {
  await $.session.start({ cwd: '/x/acme', surface: 'terminal', isInteractive: true })
  await $.command.run({ ...RUN, args: 'on' })
  await $.tool.call({ tool: 'mcp__chairman__Brief', plan: 'test plan' } as never)
}

async function hire($: Engine, description: string, model: string, id: string) {
  return $.tool.call({ tool: 'Agent', description, prompt: 'x', model, effort: 'low', tool_use_id: id } as never)
}

async function mount($: Engine, columns = 100, rows = 50) {
  return $.ui.mount({
    plugin: 'chairman',
    surface: 'terminal',
    component: 'Pane',
    requestId: 'chairman-office',
    props: { title: 'x', isFocused: false, placement: 'full', view: {}, bodyColumns: columns, scroll: { offset: 0, bodyRows: rows } },
  } as never)
}

function flat(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (node !== null && typeof node === 'object') return ((node as { children?: unknown[] }).children ?? []).map(flat).join('')
  return ''
}

function towerBox(node: unknown): { children?: unknown[] } | undefined {
  if (node === null || typeof node !== 'object') return undefined
  const element = node as { props?: Record<string, unknown>; children?: unknown[] }
  if (element.props?.key === 'tower') return element
  for (const child of element.children ?? []) {
    const found = towerBox(child)
    if (found !== undefined) return found
  }
  return undefined
}

async function shown(ui: { drawn: () => Promise<unknown> }): Promise<string> {
  return (towerBox(await ui.drawn())?.children ?? []).map(flat).join('\n')
}

async function prompt($: Engine) {
  await $.prompt.submit({ text: 'next', wait: false, origin: { kind: 'composer' } } as never)
}

describe('pane', () => {
  test('a report rides the elevator to the CEO office and lands in the mailbox', KO, async ($: Engine, on: On) => {
    const clock = engine(on)
    await begin($)
    const ui = await mount($)
    await hire($, '[QA팀] 회귀', 'sonnet', 'q')
    expect(await shown(ui)).toContain('📨⏳')
    expect(await shown(ui)).toContain('우편함   비어 있음')
    await clock.advance(400)
    expect(await shown(ui)).toMatch(/·····   \S+ 과장 · 탑승/)
    let delivered = false
    for (let i = 0; i < 20 && !delivered; i++) {
      await clock.advance(120)
      delivered = (await shown(ui)).includes('📨▀█▛█▜█▀')
    }
    expect(delivered).toBe(true)
    expect(await shown(ui)).toContain('📨 보고 1건')
    await clock.advance(2000)
    const settled = await shown(ui)
    expect(settled).toMatch(/우편함 {3}\S+ 과장 — 회귀/)
    expect(settled).toContain('┬─[3F]────╮')
  })

  test('the next prompt sends finished people home and re-engaging brings them back', KO, async ($: Engine, on: On) => {
    const clock = engine(on)
    await begin($)
    const ui = await mount($)
    await hire($, '[QA팀] 회귀', 'sonnet', 'q')
    await clock.advance(5000)
    await prompt($)
    await clock.advance(400)
    expect(await shown(ui)).toMatch(/·····   \S+ 과장 · 탑승/)
    let walked = false
    for (let i = 0; i < 30 && !walked; i++) {
      await clock.advance(60)
      walked = (await shown(ui)).includes('과장 · 퇴근')
    }
    expect(walked).toBe(true)
    await clock.advance(3000)
    expect(await shown(ui)).toContain('퇴근 1')
    await $.tool.call({ tool: 'SendMessage', to: 'agent-q', message: 'again' } as never)
    await clock.advance(120)
    expect(await shown(ui)).toContain('과장 · 출근')
    await clock.advance(5000)
    expect(await shown(ui)).not.toContain('퇴근 1')
  })

  test('done people leave on their own after ten minutes', KO, async ($: Engine, on: On) => {
    const clock = engine(on)
    await begin($)
    const ui = await mount($)
    await hire($, '[QA팀] 회귀', 'sonnet', 'q')
    await clock.advance(LINGER_MS - 1000)
    expect(await shown(ui)).not.toContain('퇴근 1')
    await clock.advance(10000)
    expect(await shown(ui)).toContain('퇴근 1')
  })

  test('a fired employee leaves carrying a box', KO, async ($: Engine, on: On) => {
    const clock = engine(on)
    await begin($)
    const ui = await mount($)
    await hire($, '[QA팀] 회귀', 'sonnet', 'q')
    await clock.advance(5000)
    const asked = await $.command.run({ ...RUN, args: 'fire QA팀' })
    const confirm = /\/chairman (\S+ .+)$/m.exec(asked.text ?? '')?.[1]
    if (confirm !== undefined) await $.command.run({ ...RUN, args: confirm })
    let boxed = false
    for (let i = 0; i < 40 && !boxed; i++) {
      await clock.advance(60)
      boxed = (await shown(ui)).includes('📦')
    }
    expect(boxed).toBe(true)
  })

  test('rooms open a team view, members open an employee view, and b goes back', KO, async ($: Engine, on: On) => {
    engine(on)
    await begin($)
    await hire($, '[개발본부/백엔드팀] API', 'opus', 'a')
    await hire($, '[개발본부/백엔드팀] DB', 'sonnet', 'b')
    const ui = await mount($)
    const room = (await ui.findAll({ type: 'Button' })).find(one => one.key?.startsWith('room:') === true && one.key.includes('백엔드팀'))
    await ui.press({ key: room?.key ?? '' })
    const team = flat(await ui.drawn())
    expect(team).toContain('🏢 Acme 주식회사  ›  💻 개발본부  ›  백엔드팀')
    expect(team).toContain('╭─ [1] ')
    expect(team).toContain('╭─ [2] ')
    expect(team).toContain('인원 2')
    const buttons = await ui.findAll({ type: 'Button' })
    expect(buttons.map(one => one.props.hotkey)).toEqual(expect.arrayContaining(['b', '1', '2']))
    await ui.press({ key: 'member:b' })
    const person = flat(await ui.drawn())
    expect(person).toContain('최근 행동')
    expect(person).toContain('보고 요약')
    expect(person).toMatch(/›  백엔드팀  ›  \S+/)
    expect(await ui.find({ key: 'log' })).toBeDefined()
    expect(await ui.find({ key: 'stop' })).toBeUndefined()
    await ui.press({ key: 'back' })
    expect(flat(await ui.drawn())).toContain('╭─ [2] ')
    await ui.press({ key: 'back' })
    expect(await shown(ui)).toContain('본사 빌딩')
    expect(await ui.find({ key: 'back' })).toBeUndefined()
  })

  test('a folded floor opens when pressed', KO, async ($: Engine, on: On) => {
    engine(on)
    await begin($)
    for (let i = 0; i < 6; i++) await hire($, `[본부${i}/팀${i}] 일`, 'sonnet', `h${i}`)
    const ui = await mount($, 100, 30)
    const folds = (await ui.findAll({ type: 'Button' })).filter(one => one.key?.startsWith('floor:') === true)
    expect(folds.length).toBeGreaterThan(0)
    const key = folds[0]?.key ?? ''
    await ui.press({ key })
    expect((await ui.findAll({ type: 'Button' })).some(one => one.key === key)).toBe(false)
  })

  test('the avatar setting switches the pane to the face set', { options: { language: 'ko', avatar: 'face' } }, async ($: Engine, on: On) => {
    engine(on)
    await begin($)
    await hire($, '[QA팀] 회귀', 'sonnet', 'q')
    const ui = await mount($)
    const text = await shown(ui)
    expect(text).toMatch(/\\\(\^o\^\)\/ {2}\S+ 과장/)
    expect(text).not.toContain('▄█▛█▜█▄')
  })

  for (const [extra, stays] of [
    [' 과장', true],
    ['님', true],
    ['X', false],
  ] as const) {
    test(`an approval proposed by "name${extra}" ${stays ? 'keeps that employee at work' : 'does not hold anyone'}`, KO, async ($: Engine, on: On) => {
      const clock = engine(on)
      await begin($)
      await hire($, '[QA팀] 회귀', 'sonnet', 'q')
      await clock.advance(5000)
      const status = (await $.command.run({ ...RUN, args: 'status' })).text ?? ''
      const name = /(\S+) \[과장\]/.exec(status)?.[1] ?? ''
      expect(name).not.toBe('')
      await $.tool.call({ tool: 'mcp__chairman__Approval', action: 'open', kind: 'committee', category: 'deploy', subject: '배포', proposedBy: `${name}${extra}` } as never)
      await prompt($)
      await clock.advance(8000)
      const ui = await mount($)
      expect((await shown(ui)).includes('퇴근 1')).toBe(!stays)
    })
  }

  test('demo off clears the demo people for good, so a new demo starts with nobody gone home', KO, async ($: Engine, on: On) => {
    const clock = engine(on)
    await begin($)
    await $.command.run({ ...RUN, args: 'demo' })
    await prompt($)
    await clock.advance(20000)
    await $.command.run({ ...RUN, args: 'demo off' })
    await $.command.run({ ...RUN, args: 'demo' })
    await clock.advance(100)
    const ui = await mount($, 120, 80)
    expect(await shown(ui)).not.toMatch(/퇴근 \d/)
  })

  test('a tool call writes the action log once and the pane keeps the building unless a drill view is open', KO, async ($: Engine, on: On) => {
    const clock = engine(on)
    await begin($)
    await hire($, '[개발본부/백엔드팀] API', 'sonnet', 'a')
    const ui = await mount($)
    await $.tool.call({ tool: 'Bash', command: 'npm test', description: 'tests', agentId: 'agent-a' } as never)
    await clock.advance(100)
    const room = (await ui.findAll({ type: 'Button' })).find(one => one.key?.startsWith('room:') === true && one.key.includes('백엔드팀'))
    await ui.press({ key: room?.key ?? '' })
    const member = (await ui.findAll({ type: 'Button' })).find(one => one.key?.startsWith('member:') === true)
    await ui.press({ key: member?.key ?? '' })
    const person = flat(await ui.drawn())
    expect(person.match(/Bash/g)?.length ?? 0).toBe(1)
  })

  test('a tall building scrolls with the more-floors lines', KO, async ($: Engine, on: On) => {
    engine(on)
    await begin($)
    for (const [i, team] of ['본부0/팀0', '본부1/팀1', '@p/개발본부/팀2', '@q/영업본부/팀3', '감사실'].entries()) await hire($, `[${team}] 일`, 'sonnet', `t${i}`)
    const ui = await mount($, 60, 13)
    const first = await shown(ui)
    expect(first.split('\n').length).toBeLessThanOrEqual(13)
    expect(first).toMatch(/▸ 아래로 \d+층 더/)
    await ui.press({ key: 'scroll:down' })
    await ui.press({ key: 'scroll:down' })
    const next = await shown(ui)
    expect(next).toMatch(/▸ 위로 \d+층 더/)
    expect(next).not.toBe(first)
  })

  test('a 60-column pane fits its width and height', KO, async ($: Engine, on: On) => {
    engine(on)
    await begin($)
    for (let i = 0; i < 4; i++) await hire($, `[개발본부/팀${i}] 일`, 'sonnet', `n${i}`)
    const ui = await mount($, 60, 24)
    const lines = (await shown(ui)).split('\n')
    expect(lines.length).toBeLessThanOrEqual(24)
    for (const line of lines) expect(displayWidth(line)).toBeLessThanOrEqual(60)
  })
})
