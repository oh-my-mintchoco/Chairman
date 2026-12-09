export const SUBSTITUTION = '$(…)'

export type SimpleCommand = { words: string[]; fromStdin: boolean }

const MAX_DEPTH = 6

const KEYWORDS: ReadonlySet<string> = new Set(['!', '{', '}', 'if', 'then', 'else', 'elif', 'fi', 'do', 'done', 'while', 'until', 'esac', 'time'])

const SHELLS: ReadonlySet<string> = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'mksh', 'ash', 'fish'])

function closeParen(src: string, from: number): number {
  let depth = 1
  let i = from
  while (i < src.length) {
    const c = src[i]
    if (c === '\\') i += 2
    else if (c === "'") {
      const close = src.indexOf("'", i + 1)
      i = close < 0 ? src.length : close + 1
    } else if (c === '"') {
      i++
      while (i < src.length && src[i] !== '"') i += src[i] === '\\' ? 2 : 1
      i++
    } else {
      if (c === '(') depth++
      if (c === ')') {
        depth--
        if (depth === 0) return i
      }
      i++
    }
  }
  return src.length
}

function closeBacktick(src: string, from: number): number {
  let i = from
  while (i < src.length && src[i] !== '`') i += src[i] === '\\' ? 2 : 1
  return Math.min(i, src.length)
}

function lex(src: string, depth: number): string[][] {
  const commands: string[][] = []
  let words: string[] = []
  let word = ''
  let has = false
  let skipNext = false
  const heredocs: string[] = []
  const push = () => {
    if (has) {
      if (skipNext) skipNext = false
      else words.push(word)
    }
    word = ''
    has = false
  }
  const end = () => {
    push()
    if (words.length > 0) commands.push(words)
    words = []
  }
  const inner = (text: string) => {
    if (depth < MAX_DEPTH) commands.push(...lex(text, depth + 1))
    word += SUBSTITUTION
    has = true
  }
  let i = 0
  while (i < src.length) {
    const c = src[i] ?? ''
    if (c === '\\') {
      if (src[i + 1] !== '\n' && i + 1 < src.length) {
        word += src[i + 1]
        has = true
      }
      i += 2
      continue
    }
    if (c === "'") {
      const close = src.indexOf("'", i + 1)
      const stop = close < 0 ? src.length : close
      word += src.slice(i + 1, stop)
      has = true
      i = stop + 1
      continue
    }
    if (c === '"') {
      has = true
      i++
      while (i < src.length && src[i] !== '"') {
        const d = src[i] ?? ''
        if (d === '\\' && '$`"\\\n'.includes(src[i + 1] ?? '')) {
          if (src[i + 1] !== '\n') word += src[i + 1]
          i += 2
        } else if (d === '$' && src[i + 1] === '(' && src[i + 2] !== '(') {
          const close = closeParen(src, i + 2)
          inner(src.slice(i + 2, close))
          i = close + 1
        } else if (d === '`') {
          const close = closeBacktick(src, i + 1)
          inner(src.slice(i + 1, close))
          i = close + 1
        } else {
          word += d
          i++
        }
      }
      i++
      continue
    }
    if (c === '`') {
      const close = closeBacktick(src, i + 1)
      inner(src.slice(i + 1, close))
      i = close + 1
      continue
    }
    if (c === '$' && src[i + 1] === '(') {
      const close = closeParen(src, i + 2)
      if (src[i + 2] === '(') {
        word += src.slice(i, close + 1)
        has = true
      } else inner(src.slice(i + 2, close))
      i = close + 1
      continue
    }
    if (c === '#' && !has) {
      while (i < src.length && src[i] !== '\n') i++
      continue
    }
    if (c === ' ' || c === '\t' || c === '\r') {
      push()
      i++
      continue
    }
    if (c === '\n') {
      end()
      i++
      while (heredocs.length > 0) {
        const delimiter = heredocs.shift() ?? ''
        while (i < src.length) {
          const stop = src.indexOf('\n', i)
          const line = src.slice(i, stop < 0 ? src.length : stop)
          i = stop < 0 ? src.length : stop + 1
          if (line.replace(/^\t+/, '') === delimiter) break
        }
      }
      continue
    }
    if (c === '&' && src[i + 1] === '>') {
      push()
      i++
      continue
    }
    if (c === ';' || c === '|' || c === '&') {
      end()
      i++
      if (src[i] === c || (c === '|' && src[i] === '&')) i++
      continue
    }
    if (c === '(' || c === ')') {
      end()
      i++
      continue
    }
    if (c === '<' || c === '>') {
      if (has && /^\d+$/.test(word)) {
        word = ''
        has = false
      } else push()
      if (src[i + 1] === '(') {
        const close = closeParen(src, i + 2)
        if (depth < MAX_DEPTH) commands.push(...lex(src.slice(i + 2, close), depth + 1))
        i = close + 1
        continue
      }
      if (src.startsWith('<<<', i)) {
        i += 3
        skipNext = true
        continue
      }
      if (src.startsWith('<<', i)) {
        i += 2
        if (src[i] === '-') i++
        while (src[i] === ' ' || src[i] === '\t') i++
        let delimiter = ''
        while (i < src.length && !' \t\n;&|<>()'.includes(src[i] ?? '')) {
          const d = src[i] ?? ''
          if (d !== '"' && d !== "'" && d !== '\\') delimiter += d
          i++
        }
        if (delimiter !== '') heredocs.push(delimiter)
        continue
      }
      i++
      while (i < src.length && '<>&|'.includes(src[i] ?? '')) i++
      skipNext = true
      continue
    }
    word += c
    has = true
    i++
  }
  end()
  return commands
}

export function commandName(word: string | undefined): string {
  const last = (word ?? '').split('/').pop() ?? ''
  const at = last.indexOf('@', 1)
  return at > 0 ? last.slice(0, at) : last
}

function skipOptions(words: readonly string[], withValue: ReadonlySet<string>): string[] {
  let i = 0
  while (i < words.length) {
    const word = words[i] ?? ''
    if (word === '--') return words.slice(i + 1)
    if (!word.startsWith('-') || word === '-') break
    i += withValue.has(word) ? 2 : 1
  }
  return words.slice(i)
}

const NONE: ReadonlySet<string> = new Set()
const SUDO_VALUES: ReadonlySet<string> = new Set(['-u', '-g', '-h', '-p', '-C', '-U', '-r', '-t', '-D', '-R', '-T', '--user', '--group', '--host', '--prompt', '--close-from', '--other-user', '--role', '--type', '--chdir', '--chroot', '--command-timeout'])
const ENV_VALUES: ReadonlySet<string> = new Set(['-u', '-C', '-P', '--unset', '--chdir'])
const NICE_VALUES: ReadonlySet<string> = new Set(['-n', '-c', '-p', '--adjustment', '--class', '--classdata'])
const TIMEOUT_VALUES: ReadonlySet<string> = new Set(['-s', '-k', '--signal', '--kill-after'])
const EXEC_VALUES: ReadonlySet<string> = new Set(['-a'])
const STDBUF_VALUES: ReadonlySet<string> = new Set(['-i', '-o', '-e'])
const XARGS_VALUES: ReadonlySet<string> = new Set(['-I', '-n', '-P', '-L', '-d', '-E', '-s', '-a', '--delimiter', '--max-args', '--max-procs', '--arg-file', '--max-lines', '--eof', '--max-chars'])
const NPX_VALUES: ReadonlySet<string> = new Set(['-p', '--package'])
const PLAIN_WRAPPERS: ReadonlySet<string> = new Set(['nohup', 'command', 'builtin', 'caffeinate', 'unbuffer', 'setsid', 'chronic'])
export const RUNNER_VALUES: ReadonlySet<string> = new Set(['--registry', '--prefix', '--tag', '--otp', '--access', '--workspace', '-w', '--userconfig', '--filter', '-F', '--cwd', '-C', '--dir', '--cache', '--loglevel'])

export function positionalsOf(words: readonly string[], withValue: ReadonlySet<string> = RUNNER_VALUES): string[] {
  const out: string[] = []
  for (let i = 0; i < words.length; i++) {
    const word = words[i] ?? ''
    if (word.startsWith('-')) {
      if (withValue.has(word)) i++
      continue
    }
    out.push(word)
  }
  return out
}

function nested(script: string, depth: number, stdin: boolean): SimpleCommand[] {
  return depth < MAX_DEPTH ? lex(script, depth + 1).flatMap(one => expand(one, depth + 1, stdin)) : []
}

function expand(raw: readonly string[], depth: number, fromStdin: boolean): SimpleCommand[] {
  let words = [...raw]
  let stdin = fromStdin
  for (let guard = 0; guard < 24; guard++) {
    while (words.length > 0 && (/^[A-Za-z_][A-Za-z0-9_]*\+?=/.test(words[0] ?? '') || KEYWORDS.has(words[0] ?? ''))) words.shift()
    if (words.length === 0) return []
    const name = commandName(words[0])
    const rest = words.slice(1)
    if (name === 'sudo' || name === 'doas') words = skipOptions(rest, SUDO_VALUES)
    else if (name === 'env') {
      let i = 0
      let split: string[] = []
      while (i < rest.length) {
        const word = rest[i] ?? ''
        if (word === '--') {
          i++
          break
        }
        if (word === '-S' || word === '--split-string') {
          split = (rest[i + 1] ?? '').split(/\s+/).filter(one => one !== '')
          i += 2
          break
        }
        if (ENV_VALUES.has(word)) i += 2
        else if (word.startsWith('-') || /^[A-Za-z_][A-Za-z0-9_]*=/.test(word)) i++
        else break
      }
      words = [...split, ...rest.slice(i)]
    } else if (name === 'nice' || name === 'ionice') words = skipOptions(rest, NICE_VALUES)
    else if (name === 'timeout' || name === 'gtimeout') words = skipOptions(rest, TIMEOUT_VALUES).slice(1)
    else if (name === 'exec') words = skipOptions(rest, EXEC_VALUES)
    else if (name === 'stdbuf') words = skipOptions(rest, STDBUF_VALUES)
    else if (PLAIN_WRAPPERS.has(name)) words = skipOptions(rest, NONE)
    else if (name === 'xargs') {
      words = skipOptions(rest, XARGS_VALUES)
      stdin = true
    } else if (name === 'npx' || name === 'bunx' || name === 'pnpx') {
      const call = rest.findIndex(word => word === '-c' || word === '--call')
      if (call >= 0) return nested(rest[call + 1] ?? '', depth, stdin)
      words = skipOptions(rest, NPX_VALUES)
    } else if (['pnpm', 'yarn', 'npm', 'bun'].includes(name) && ['dlx', 'exec', 'x'].includes(positionalsOf(rest)[0] ?? '')) {
      const verb = positionalsOf(rest)[0] ?? ''
      words = skipOptions(rest.slice(rest.indexOf(verb) + 1), NPX_VALUES)
    } else if (SHELLS.has(name)) {
      const first = rest.findIndex(word => !word.startsWith('-'))
      const options = first < 0 ? rest : rest.slice(0, first)
      if (first < 0 || !options.some(word => /^-[A-Za-z]*c[A-Za-z]*$/.test(word))) return [{ words, fromStdin: stdin }]
      return nested(rest[first] ?? '', depth, stdin)
    } else if (name === 'eval') return nested(rest.join(' '), depth, stdin)
    else return [{ words, fromStdin: stdin }]
  }
  return [{ words, fromStdin: stdin }]
}

export function simpleCommands(command: string): SimpleCommand[] {
  return lex(command, 0).flatMap(one => expand(one, 0, false))
}
