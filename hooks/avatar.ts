import type { TitleKey } from './i18n'

export type AvatarKit = 'clawd' | 'face'

export type Mood = 'work' | 'done' | 'rep' | 'fail'

export function kitOf(value: unknown): AvatarKit {
  return value === 'face' ? 'face' : 'clawd'
}

export type Accessory = ' ' | '·' | '╤' | '╦'

const ACCESSORIES: Readonly<Record<TitleKey, Accessory>> = {
  associate: ' ',
  'senior-associate': ' ',
  manager: '·',
  'senior-manager': '╤',
  director: '╤',
  vp: '╦',
  svp: '╦',
  evp: '╦',
}

export function accessoryOf(key: TitleKey | undefined): Accessory {
  return key === undefined ? ' ' : ACCESSORIES[key]
}

const CLAWD_FACE: Readonly<Record<Mood, string>> = { work: '▐▛█▜▌', done: '▐▀█▀▌', rep: '▐▙█▟▌', fail: '▐▚█▞▌' }
const CLAWD_MINI: Readonly<Record<Mood, string>> = { work: '▐▛▜▌', done: '▐▀▀▌', rep: '▐▙▟▌', fail: '▐▚▞▌' }
const CLAWD_BIG: Readonly<Record<Mood, string>> = { work: ' ▐█▛█▜█▌ ', done: ' ▐█▀█▀█▌ ', rep: ' ▐█▙█▟█▌ ', fail: ' ▐█▚█▞█▌ ' }
const FACE_FACE: Readonly<Record<Mood, string>> = { work: '(o_o)', done: '(-_-)', rep: '(^o^)', fail: '(x_x)' }
const FACE_MINI: Readonly<Record<Mood, string>> = { work: '(o.o)', done: '(-.-)', rep: '(^.^)', fail: '(x.x)' }
const PARTNER_FACE: Readonly<Record<Mood, string>> = { work: '[o_o]', done: '[-_-]', rep: '[^_^]', fail: '[x_x]' }

export const PARTNER_BODY = '/[=]\\'

export const CROWN = '👑'

export const FIGURE_WIDTH = 5

export const BIG_WIDTH = 9

export type Piece = readonly [string, string, string]

export type Figure = { face: string; legs: Piece }

export function figure(mood: Mood, key: TitleKey | undefined, kit: AvatarKit): Figure {
  const acc = accessoryOf(key)
  return kit === 'clawd' ? { face: CLAWD_FACE[mood], legs: ['▘▘', acc, '▝▝'] } : { face: FACE_FACE[mood], legs: ['/|', acc, '|\\'] }
}

export function ceoFigure(mood: Mood, kit: AvatarKit): Figure {
  return kit === 'clawd' ? { face: CLAWD_FACE[mood], legs: ['▘▘', '╦', '▝▝'] } : { face: FACE_FACE[mood], legs: ['/|', '╦', '|\\'] }
}

export function mini(mood: Mood, kit: AvatarKit): string {
  return kit === 'clawd' ? CLAWD_MINI[mood] : FACE_MINI[mood]
}

export function partnerFace(mood: Mood): string {
  return PARTNER_FACE[mood]
}

export function bigFigure(mood: Mood, key: TitleKey | undefined, kit: AvatarKit): readonly [Piece, Piece, Piece] {
  const acc = accessoryOf(key)
  if (kit === 'clawd') return [[CLAWD_BIG[mood], '', ''], ['▗▟█████▙▖', '', ''], [' ▘▘ ', acc, ' ▝▝ ']]
  return [[`  ${FACE_FACE[mood]}  `, '', ''], ['  /|', acc, '|\\  '], ['   / \\   ', '', '']]
}
