import type { ChairmanApproval, ChairmanApprovalCategory, ChairmanApprovalKind, ChairmanEmployee, ChairmanVerdict } from '../types'
import { TITLE_ORDER, isIntern, joinPath, placeOf, staffKeyOfPlace, titleKeyOf, unitKeyOf } from './chart'
import type { Place } from './chart'
import { SUBSTITUTION, commandName, positionalsOf, simpleCommands } from './shell'

export { isOverloaded } from './chart'

export const TEAM_CAP = 5
export const INTERN_CAP = 3
export const PARALLEL_CAP = 8
export const LOOP_CAP = 3
export const BRIEF_AT = 3
export const LONG_REPORT_LINES = 60
export const COMMITTEE_MIN = 2
export const COMMITTEE_MAX = 4

export const APPROVAL_KINDS: readonly ChairmanApprovalKind[] = ['hr', 'committee', 'escalation']
export const APPROVAL_CATEGORIES: readonly ChairmanApprovalCategory[] = ['hire', 'rank', 'transfer', 'fire', 'org', 'delete', 'deploy', 'publish', 'parallel', 'force']
export const VERDICTS: readonly ChairmanVerdict[] = ['approve', 'reject', 'split']
export const GATE_CATEGORIES: ReadonlySet<ChairmanApprovalCategory> = new Set(['delete', 'deploy', 'publish', 'parallel', 'force'])

export const APPROVE_WORDS: ReadonlySet<string> = new Set(['approve', '승인', '承認', '批准'])
export const REJECT_WORDS: ReadonlySet<string> = new Set(['reject', '반려', '却下', '驳回'])
export const APPROVALS_WORDS: ReadonlySet<string> = new Set(['approvals', '결재함', '決裁', '审批'])

function isWorkingRegular(one: ChairmanEmployee): boolean {
  return one.status === 'working' && !isIntern(one) && one.demo !== true
}

export function teamIsFull(staff: readonly ChairmanEmployee[], place: Place): boolean {
  const key = unitKeyOf(place)
  return staff.filter(one => isWorkingRegular(one) && unitKeyOf(placeOf(one)) === key).length >= TEAM_CAP
}

export function internsAreFull(staff: readonly ChairmanEmployee[], lead: ChairmanEmployee): boolean {
  const mine = staff.filter(
    one => isIntern(one) && one.status === 'working' && (one.parentId === lead.id || (lead.agentId !== undefined && one.parentAgentId === lead.agentId)),
  )
  return mine.length >= INTERN_CAP
}

export function parallelIsFull(staff: readonly ChairmanEmployee[]): boolean {
  return staff.filter(isWorkingRegular).length >= PARALLEL_CAP
}

export function hasApproval(approvals: readonly ChairmanApproval[], category: ChairmanApprovalCategory): boolean {
  return approvals.some(one => one.kind === 'committee' && one.status === 'approved' && one.category === category && one.isUsed !== true)
}

function isLiveGate(one: ChairmanApproval): boolean {
  return one.kind === 'committee' && one.status === 'approved' && one.category !== undefined && GATE_CATEGORIES.has(one.category) && one.isUsed !== true
}

export function armApprovals(approvals: readonly ChairmanApproval[]): ChairmanApproval[] {
  return approvals.map(one => (isLiveGate(one) && one.isArmed !== true ? { ...one, isArmed: true } : one))
}

export function useApprovals(approvals: readonly ChairmanApproval[]): ChairmanApproval[] {
  return approvals.map(one => (isLiveGate(one) && one.isArmed === true ? { ...one, isUsed: true } : one))
}

const ISSUE_TAG = /#([A-Za-z0-9][\w-]{1,31})/g

export function issueTagOf(text: string): string | undefined {
  for (const match of text.matchAll(ISSUE_TAG)) {
    const slug = (match[1] ?? '').toLowerCase()
    if (slug === '' || /^p\d+$/.test(slug) || /^\d+$/.test(slug)) continue
    return slug
  }
  return undefined
}

export function loopIsCapped(loops: Readonly<Record<string, number>>, slug: string): boolean {
  return (loops[slug] ?? 0) >= LOOP_CAP
}

export function escalationOf(approvals: readonly ChairmanApproval[], slug: string): ChairmanApproval | undefined {
  const last = [...approvals].reverse().find(one => one.kind === 'escalation' && one.subject === `#${slug}` && one.status !== 'withdrawn')
  return last?.status === 'approved' ? undefined : last
}

export function overloadNoteOf(name: string, unit: string): string {
  return `${name} (${unit}) is overloaded: have it write its handoff note, stop it, hire a fresh employee who starts from the note.`
}

export function slugOfEscalation(item: ChairmanApproval): string | undefined {
  return item.kind === 'escalation' && item.subject.startsWith('#') ? item.subject.slice(1).toLowerCase() : undefined
}

export function isLongReport(text: string): boolean {
  return text.split('\n').length > LONG_REPORT_LINES
}

export function nextApprovalId(approvals: readonly ChairmanApproval[]): number {
  return approvals.reduce((max, one) => Math.max(max, one.id), 0) + 1
}

export function approvalIdOf(word: string | undefined): number | undefined {
  const match = /^#?(\d{1,6})$/.exec((word ?? '').trim())
  return match === null ? undefined : Number(match[1])
}

export function findReviewers(staff: readonly ChairmanEmployee[], names: readonly string[]): { found: ChairmanEmployee[]; missing: string[] } {
  const active = staff.filter(one => one.status !== 'fired' && one.demo !== true)
  const found: ChairmanEmployee[] = []
  const missing: string[] = []
  for (const raw of names) {
    const key = raw.trim().toLowerCase()
    if (key === '') continue
    const one = active.find(member => member.id === raw.trim() || member.agentId === raw.trim() || (member.name ?? '').toLowerCase() === key)
    if (one === undefined) missing.push(raw.trim())
    else if (!found.includes(one)) found.push(one)
  }
  return { found, missing }
}

function divisionKeyOf(one: ChairmanEmployee): string {
  const place = placeOf(one)
  const staffKey = staffKeyOfPlace(place)
  if (staffKey !== undefined) return `staff:${staffKey}`
  return joinPath({ ...(place.affiliate !== undefined ? { affiliate: place.affiliate } : {}), division: place.division }).toLowerCase()
}

export type VerdictProblem =
  | { kind: 'unknown'; names: string[] }
  | { kind: 'no-hr' }
  | { kind: 'count'; n: number }
  | { kind: 'interns'; names: string[] }
  | { kind: 'low-titles'; names: string[] }
  | { kind: 'one-division' }

export function verdictProblem(
  kind: ChairmanApprovalKind,
  reviewers: readonly string[],
  staff: readonly ChairmanEmployee[],
  inheritModel?: string,
): VerdictProblem | undefined {
  if (kind === 'escalation') return undefined
  const { found, missing } = findReviewers(staff, reviewers)
  if (missing.length > 0) return { kind: 'unknown', names: missing }
  if (kind === 'hr') return found.some(one => !isIntern(one) && staffKeyOfPlace(placeOf(one)) === 'hr') ? undefined : { kind: 'no-hr' }
  if (found.length < COMMITTEE_MIN || found.length > COMMITTEE_MAX) return { kind: 'count', n: found.length }
  const interns = found.filter(isIntern)
  if (interns.length > 0) return { kind: 'interns', names: interns.map(one => one.name ?? one.id) }
  const low = found.filter(one => {
    const key = titleKeyOf(one, inheritModel)
    return key === undefined || TITLE_ORDER[key] < TITLE_ORDER['senior-manager']
  })
  if (low.length > 0) return { kind: 'low-titles', names: low.map(one => one.name ?? one.id) }
  if (new Set(found.map(divisionKeyOf)).size < 2) return { kind: 'one-division' }
  return undefined
}

function normalPath(path: string): string {
  const out: string[] = []
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue
    if (part === '..') out.pop()
    else out.push(part)
  }
  return `/${out.join('/')}`
}

type Where = { root: string | undefined; here: string | undefined; home: string | undefined }

const RELATIVE_INSIDE = Symbol('relative')

function resolveTarget(word: string, where: Where): string | typeof RELATIVE_INSIDE | undefined {
  let text = word
  if (where.home !== undefined) text = text.replace(/^(?:\$HOME|\$\{HOME\})(?=\/|$)/, where.home)
  if (where.here !== undefined) text = text.replace(/^(?:\$PWD|\$\{PWD\})(?=\/|$)/, where.here)
  if (text.includes('$') || text.includes(SUBSTITUTION)) return undefined
  const tilde = /^~([^/]*)(\/.*)?$/.exec(text)
  if (tilde !== null) {
    if (tilde[1] !== '' || where.home === undefined || where.home === '') return undefined
    text = `${where.home}${tilde[2] ?? ''}`
  }
  if (text.startsWith('/')) return normalPath(text.replace(/\/\*$/, ''))
  if (where.here === undefined) return where.root === undefined && !text.split('/').includes('..') ? RELATIVE_INSIDE : undefined
  return normalPath(`${where.here}/${text}`)
}

function isRiskyTarget(word: string, where: Where, allowRoot = false): boolean {
  const path = resolveTarget(word, where)
  if (path === RELATIVE_INSIDE) return false
  if (path === undefined || path === '/') return true
  if (where.root === undefined) return true
  if (where.root === '/') return false
  if (path === where.root) return !allowRoot
  return !path.startsWith(`${where.root}/`)
}

function moveTo(where: Where, target: string | undefined): string | undefined {
  if (target === undefined || target === '~') return where.home
  if (target === '-') return undefined
  const path = resolveTarget(target, where)
  return typeof path === 'string' ? path : undefined
}

function isRecursiveDelete(words: readonly string[], fromStdin: boolean, where: Where): boolean {
  if (commandName(words[0]) !== 'rm') return false
  let recursive = false
  let force = false
  let flagsDone = false
  const targets: string[] = []
  for (const word of words.slice(1)) {
    if (!flagsDone && word === '--') {
      flagsDone = true
      continue
    }
    if (!flagsDone && word.startsWith('--')) {
      if (word === '--recursive') recursive = true
      if (word === '--force') force = true
      continue
    }
    if (!flagsDone && word.startsWith('-') && word.length > 1) {
      if (/[rR]/.test(word)) recursive = true
      if (word.includes('f')) force = true
      continue
    }
    targets.push(word)
  }
  return recursive && force && (fromStdin || targets.some(one => isRiskyTarget(one, where)))
}

function isFindDelete(words: readonly string[], where: Where): boolean {
  if (commandName(words[0]) !== 'find') return false
  const args = words.slice(1)
  const deletes = args.includes('-delete') || args.some((word, i) => ['-exec', '-execdir', '-ok', '-okdir'].includes(word) && commandName(args[i + 1]) === 'rm')
  if (!deletes) return false
  const paths: string[] = []
  for (const word of args) {
    if (['-H', '-L', '-P'].includes(word) && paths.length === 0) continue
    if (word.startsWith('-') || word === '(' || word === '!') break
    paths.push(word)
  }
  return paths.some(one => isRiskyTarget(one, where, true))
}

const GIT_VALUES: ReadonlySet<string> = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--config-env'])

function gitArgs(words: readonly string[], sub: string): string[] | undefined {
  if (commandName(words[0]) !== 'git') return undefined
  let i = 1
  while (i < words.length && (words[i] ?? '').startsWith('-')) i += GIT_VALUES.has(words[i] ?? '') ? 2 : 1
  return words[i] === sub ? words.slice(i + 1) : undefined
}

function isForcePush(words: readonly string[]): boolean {
  const args = gitArgs(words, 'push')
  if (args === undefined) return false
  return args.some(
    word =>
      word.startsWith('--force') ||
      word === '--mirror' ||
      word === '--delete' ||
      word === '--prune' ||
      /^-[A-Za-z]*[fd][A-Za-z]*$/.test(word) ||
      (!word.startsWith('-') && (word.startsWith('+') || word.startsWith(':'))),
  )
}

function isHardReset(words: readonly string[]): boolean {
  const args = gitArgs(words, 'reset')
  if (args === undefined || !args.includes('--hard')) return false
  return args.some(word => !word.startsWith('-') && (word.includes('/') || /@\{(?:u|upstream|push)\}/i.test(word) || ['FETCH_HEAD', 'origin', 'upstream'].includes(word)))
}

function isDryRun(words: readonly string[]): boolean {
  return words.some(word => word === '--dry-run' || word === '--dry-run=true')
}

function isPublish(words: readonly string[]): boolean {
  const tool = commandName(words[0])
  if (tool === 'cargo') return positionalsOf(words.slice(1))[0] === 'publish' && !isDryRun(words)
  if (!['npm', 'pnpm', 'yarn', 'bun'].includes(tool)) return false
  const args = positionalsOf(words.slice(1))
  const verb = tool === 'yarn' && args[0] === 'npm' ? args[1] : args[0]
  return (verb === 'publish' || verb === 'pub') && !isDryRun(words)
}

const GH_VALUES: ReadonlySet<string> = new Set(['-R', '--repo'])

function isRelease(words: readonly string[]): boolean {
  if (commandName(words[0]) !== 'gh') return false
  const args = positionalsOf(words.slice(1), GH_VALUES)
  const at = args.indexOf('release')
  return at >= 0 && ['create', 'upload'].includes(args[at + 1] ?? '')
}

// Keep this list narrow: every match blocks an employee's Bash until a committee item is approved, and dropping a pattern lets that command run unreviewed.
export function riskyCategory(command: string, cwd: string, home?: string): ChairmanApprovalCategory | undefined {
  const root = cwd.trim() === '' ? undefined : normalPath(cwd)
  const where: Where = { root, here: root, home: home === undefined || home === '' ? undefined : normalPath(home) }
  for (const { words, fromStdin } of simpleCommands(command)) {
    const name = commandName(words[0])
    if (name === 'cd' || name === 'pushd') {
      where.here = moveTo(where, words.slice(1).find(word => !word.startsWith('-') || word === '-'))
      continue
    }
    if (isForcePush(words) || isHardReset(words)) return 'force'
    if (isPublish(words) || isRelease(words)) return 'publish'
    if (isRecursiveDelete(words, fromStdin, where) || isFindDelete(words, where)) return 'delete'
  }
  return undefined
}
