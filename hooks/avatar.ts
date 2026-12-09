import type { TitleKey } from './i18n'

export type AvatarKit = 'clawd' | 'face'

export type Mood = 'work' | 'done' | 'rep' | 'fail'

export function kitOf(value: unknown): AvatarKit {
  return value === 'face' ? 'face' : 'clawd'
}

export type Accessory = ' ' | '▾' | '╤' | '╦'

const ACCESSORIES: Readonly<Record<TitleKey, Accessory>> = {
  associate: ' ',
  'senior-associate': ' ',
  manager: '▾',
  'senior-manager': '╤',
  director: '╤',
  vp: '╦',
  svp: '╦',
  evp: '╦',
}

export function accessoryOf(key: TitleKey | undefined): Accessory {
  return key === undefined ? ' ' : ACCESSORIES[key]
}

export const CROWN = '👑'

export const FIGURE_WIDTH = 7

export const MINI_WIDTH = 5

export const BIG_WIDTH = 9

export const FRAMES = 4

export type Piece = readonly [string, string, string]

export type Figure = { face: string; legs: Piece; bare: boolean }

type Arms = 'mid' | 'up' | 'down' | 'left' | 'right'

const WORK_ARMS: readonly Arms[] = ['mid', 'left', 'mid', 'right']

export function frameOf(beat: number | undefined): number {
  if (beat === undefined || !Number.isFinite(beat)) return 0
  const n = Math.floor(beat) % FRAMES
  return n < 0 ? n + FRAMES : n
}

function armsOf(mood: Mood, frame: number): Arms {
  if (mood === 'rep') return 'up'
  if (mood === 'fail') return 'down'
  if (mood === 'work') return WORK_ARMS[frameOf(frame)] ?? 'mid'
  return 'mid'
}

const CLAWD_EYES: Readonly<Record<Mood, string>> = { work: '█▛█▜█', done: '█▀█▀█', rep: '█▛█▜█', fail: '█▚█▞█' }

function clawd(mood: Mood, acc: Accessory, frame: number): Figure {
  const arms = armsOf(mood, frame)
  const high = (side: 'left' | 'right'): string => (arms === 'up' ? '▀' : arms === 'down' || arms === side ? ' ' : '▄')
  const low = (side: 'left' | 'right'): string => (arms === 'down' || arms === side ? '▀' : ' ')
  return {
    face: `${high('left')}${CLAWD_EYES[mood]}${high('right')}`,
    legs: [`${low('left')}▛▛`, acc === ' ' ? '▀' : acc, `▜▜${low('right')}`],
    bare: acc === ' ',
  }
}

const FACE_FACE: Readonly<Record<Mood, string>> = { work: ' (o_o) ', done: ' (-_-) ', rep: '\\(^o^)/', fail: ' (x_x) ' }

function face(mood: Mood, acc: Accessory, frame: number): Figure {
  const arms = armsOf(mood, frame)
  const left = arms === 'up' ? '  |' : arms === 'left' ? ' _|' : ' /|'
  const right = arms === 'up' ? '|  ' : arms === 'right' ? '|_ ' : '|\\ '
  return { face: FACE_FACE[mood], legs: [left, acc, right], bare: false }
}

export function figure(mood: Mood, key: TitleKey | undefined, kit: AvatarKit, frame = 0): Figure {
  const acc = accessoryOf(key)
  return kit === 'clawd' ? clawd(mood, acc, frame) : face(mood, acc, frame)
}

export function ceoFigure(mood: Mood, kit: AvatarKit, frame = 0): Figure {
  return kit === 'clawd' ? clawd(mood, '╦', frame) : face(mood, '╦', frame)
}

const CLAWD_MINI: Readonly<Record<Mood, readonly [string, string]>> = {
  work: ['▜▘▀▝▛', '▛▘▀▝▜'],
  done: ['▜▀▀▀▛', '▜▀▀▀▛'],
  rep: ['▙▗▄▖▟', '▙▗▄▖▟'],
  fail: ['▜▚▀▞▛', '▜▚▀▞▛'],
}

const FACE_MINI: Readonly<Record<Mood, readonly [string, string]>> = {
  work: ['(o.o)', '(-.o)'],
  done: ['(-.-)', '(-.-)'],
  rep: ['(^.^)', '(^.^)'],
  fail: ['(x.x)', '(x.x)'],
}

export function mini(mood: Mood, kit: AvatarKit, frame = 0): string {
  const pair = kit === 'clawd' ? CLAWD_MINI[mood] : FACE_MINI[mood]
  return pair[frameOf(frame) % 2] ?? pair[0]
}

const PARTNER_FACE: Readonly<Record<Mood, string>> = { work: '[o_o]', done: '[-_-]', rep: '[^_^]', fail: '[x_x]' }

export const PARTNER_BODY = '/[=]\\'

export function partnerFace(mood: Mood): string {
  return PARTNER_FACE[mood]
}

const BIG_EYES: Readonly<Record<Mood, readonly [string, string]>> = {
  work: ['█▛███▜█', '█▙███▟█'],
  done: ['███████', '█▄███▄█'],
  rep: ['█▛███▜█', '█▙███▟█'],
  fail: ['█▚███▞█', '█▙███▟█'],
}

const BIG_FACE: Readonly<Record<Mood, string>> = { work: '(o_o)', done: '(-_-)', rep: '(^o^)', fail: '(x_x)' }

export function bigFigure(mood: Mood, key: TitleKey | undefined, kit: AvatarKit, frame = 0): readonly [Piece, Piece, Piece] {
  const acc = accessoryOf(key)
  const arms = armsOf(mood, frame)
  if (kit === 'clawd') {
    const [top, mid] = BIG_EYES[mood]
    const high = arms === 'up' ? '▄' : ' '
    const side = (which: 'left' | 'right'): string => (arms === 'up' ? ' ' : arms === 'down' || arms === which ? '▄' : '▀')
    return [[`${high}${top}${high}`, '', ''], [`${side('left')}${mid}${side('right')}`, '', ''], [' ▝ ▘', acc, '▝ ▘ ']]
  }
  const left = arms === 'up' ? '  \\' : arms === 'left' ? '  _' : '  /'
  const right = arms === 'up' ? '/  ' : arms === 'right' ? '_  ' : '\\  '
  return [[`  ${BIG_FACE[mood]}  `, '', ''], [`${left}|`, acc, `|${right}`], ['   / \\   ', '', '']]
}
