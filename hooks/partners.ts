export type PartnerSpec = {
  id: string
  displayName: string
  vendor: string
  bin: string
  argv: readonly string[]
  modelFlag?: string
  unsafeFlags: readonly string[]
  unsafeByDefault?: true
  unsafeReason?: string
  safeEnv?: Readonly<Record<string, string>>
  unsafeEnv?: Readonly<Record<string, string>>
  isUnattended?: boolean
  env?: Readonly<Record<string, string>>
  verified: boolean
  install?: string
  note: string
}

export const TASK_SLOT = '{task}'

export const PARTNERS: readonly PartnerSpec[] = [
  { id: 'codex', displayName: 'Codex', vendor: 'OpenAI', bin: 'codex', argv: ['exec', '--skip-git-repo-check', TASK_SLOT], modelFlag: '-m', unsafeFlags: ['--sandbox', 'workspace-write'], verified: true, install: 'npm install -g @openai/codex', note: 'stdout is the final message; --json gives JSONL; -m is unverified; --sandbox danger-full-access is dangerous' },
  { id: 'agy', displayName: 'Antigravity', vendor: 'Google', bin: 'agy', argv: ['-p', TASK_SLOT], modelFlag: '--model', unsafeFlags: ['--mode', 'accept-edits'], verified: true, note: 'checked with agy --help here; --effort low..max, --output-format text|json|stream-json; --dangerously-skip-permissions is dangerous' },
  { id: 'grok', displayName: 'Grok Build', vendor: 'xAI', bin: 'grok', argv: ['--no-auto-update', '--no-alt-screen', '-p', TASK_SLOT], modelFlag: '-m', unsafeFlags: ['--always-approve'], verified: true, install: 'curl -fsSL https://x.ai/cli/unified/install.sh | bash', note: '--output-format plain|json|streaming-json; --always-approve is dangerous' },
  { id: 'cursor', displayName: 'Cursor', vendor: 'Anysphere', bin: 'cursor-agent', argv: ['-p', TASK_SLOT], unsafeFlags: ['--force'], verified: false, note: 'unverified; the cursor binary is the editor launcher, not this CLI' },
  { id: 'gemini', displayName: 'Gemini CLI', vendor: 'Google', bin: 'gemini', argv: ['-p', TASK_SLOT], modelFlag: '-m', unsafeFlags: ['--approval-mode=auto_edit'], verified: true, install: 'npm install -g @google/gemini-cli', note: '-o text|json|stream-json; --approval-mode=yolo is dangerous' },
  { id: 'copilot', displayName: 'Copilot CLI', vendor: 'GitHub', bin: 'copilot', argv: ['-p', TASK_SLOT, '-s', '--no-ask-user'], modelFlag: '--model', unsafeFlags: ['--allow-all-tools'], verified: true, install: 'npm install -g @github/copilot', note: '--output-format=text|json; --allow-all-tools is dangerous' },
  { id: 'aider', displayName: 'Aider', vendor: 'Aider', bin: 'aider', argv: ['--message', TASK_SLOT, '--no-auto-commits', '--no-pretty', '--no-stream'], modelFlag: '--model', unsafeFlags: ['--yes-always'], verified: true, install: 'pipx install aider-chat', note: 'prints a transcript, no json; --yes-always is dangerous' },
  { id: 'opencode', displayName: 'OpenCode', vendor: 'SST', bin: 'opencode', argv: ['run', TASK_SLOT], modelFlag: '-m', unsafeFlags: ['--auto'], unsafeByDefault: true, unsafeReason: 'opencode run allows file edits and shell commands without asking by default', verified: true, note: '-m takes provider/model; --format json' },
  { id: 'amp', displayName: 'Amp', vendor: 'Sourcegraph', bin: 'amp', argv: ['-x', TASK_SLOT], modelFlag: '--model', unsafeFlags: [], verified: true, note: 'final answer only, --stream-json; no verified unattended flag (setting amp.dangerouslyAllowAll)' },
  { id: 'qwen', displayName: 'Qwen Code', vendor: 'Alibaba', bin: 'qwen', argv: ['-p', TASK_SLOT], modelFlag: '-m', unsafeFlags: ['--approval-mode', 'auto-edit'], verified: true, install: 'npm install -g @qwen-code/qwen-code@latest', note: '-o text|json|stream-json; --yolo is dangerous' },
  { id: 'goose', displayName: 'Goose', vendor: 'Block', bin: 'goose', argv: ['run', '--no-session', '-q', '-t', TASK_SLOT], modelFlag: '--model', unsafeFlags: [], safeEnv: { GOOSE_MODE: 'approve' }, unsafeEnv: { GOOSE_MODE: 'auto' }, verified: true, note: '--provider/--model, --output-format json; GOOSE_MODE defaults to auto, so safe mode sets GOOSE_MODE=approve' },
  { id: 'droid', displayName: 'Droid', vendor: 'Factory', bin: 'droid', argv: ['exec', TASK_SLOT], modelFlag: '-m', unsafeFlags: ['--auto', 'medium'], verified: true, install: 'curl -fsSL https://app.factory.ai/cli | sh', note: 'needs FACTORY_API_KEY; -r sets effort; --skip-permissions-unsafe is dangerous' },
  { id: 'auggie', displayName: 'Auggie', vendor: 'Augment Code', bin: 'auggie', argv: ['--print', TASK_SLOT], modelFlag: '--model', unsafeFlags: ['--permission', 'tool:allow'], verified: true, note: '--model name[:effort]; --mode json' },
  { id: 'crush', displayName: 'Crush', vendor: 'Charm', bin: 'crush', argv: ['run', '-q', TASK_SLOT], modelFlag: '-m', unsafeFlags: ['-y'], verified: true, install: 'npm install -g @charmland/crush', note: 'no json; -yy is dangerous' },
  { id: 'continue', displayName: 'Continue', vendor: 'Continue', bin: 'cn', argv: ['-p', TASK_SLOT, '--silent'], unsafeFlags: ['--allow', 'Write', '--allow', 'Edit', '--allow', 'Bash'], verified: true, note: 'model through --config; --format json; --allow "*" is dangerous' },
  { id: 'kiro', displayName: 'Kiro', vendor: 'AWS', bin: 'kiro-cli', argv: ['chat', '--v3', '--no-interactive', TASK_SLOT], modelFlag: '--model', unsafeFlags: ['--trust-all-tools'], verified: true, install: 'curl -fsSL https://cli.kiro.dev/install | bash', note: '--output-format stream-json; --trust-all-tools is dangerous' },
  { id: 'cline', displayName: 'Cline', vendor: 'Cline', bin: 'cline', argv: [TASK_SLOT], modelFlag: '-m', unsafeFlags: ['--yolo'], unsafeByDefault: true, unsafeReason: 'one-shot runs default to yolo (auto-approve everything)', verified: false, install: 'npm install -g cline', note: 'one-shot runs default to auto-approve; unverified' },
  { id: 'vibe', displayName: 'Mistral Vibe', vendor: 'Mistral', bin: 'vibe', argv: ['--prompt', TASK_SLOT], modelFlag: '--model', unsafeFlags: ['--auto-approve'], verified: true, note: '--output text|json|streaming; --auto-approve is dangerous' },
  { id: 'kilo', displayName: 'Kilo Code', vendor: 'Kilo', bin: 'kilo', argv: ['run', TASK_SLOT], unsafeFlags: ['--auto'], verified: false, note: 'unverified' },
  { id: 'openhands', displayName: 'OpenHands', vendor: 'All Hands AI', bin: 'openhands', argv: ['--headless', '-t', TASK_SLOT], unsafeFlags: [], unsafeByDefault: true, unsafeReason: 'headless mode always auto-approves every action', verified: false, note: 'headless mode always auto-approves: dangerous by design' },
  { id: 'junie', displayName: 'Junie', vendor: 'JetBrains', bin: 'junie', argv: [TASK_SLOT], modelFlag: '--model', unsafeFlags: [], verified: false, note: 'unverified' },
]

export type PartnerConfig = { templates: string; enabled: string; unattended?: string }

function splitWords(text: string): string[] {
  const words: string[] = []
  const pattern = /"([^"]*)"|'([^']*)'|(\S+)/g
  for (const match of text.matchAll(pattern)) words.push(match[1] ?? match[2] ?? match[3] ?? '')
  return words
}

function listOf(text: string): string[] {
  return text
    .split(/[,\s]+/)
    .map(one => one.trim().toLowerCase())
    .filter(one => one !== '')
}

export function partnerRegistry(config: PartnerConfig): PartnerSpec[] {
  const enabled = new Set(listOf(config.enabled))
  const byId = new Map<string, PartnerSpec>(PARTNERS.map(one => [one.id, { ...one }]))
  for (const line of config.templates.split(/[\n;]+/)) {
    const eq = line.indexOf('=')
    if (eq <= 0) continue
    const id = line.slice(0, eq).trim().toLowerCase()
    const words = splitWords(line.slice(eq + 1))
    const [bin, ...argv] = words
    if (id === '' || bin === undefined) continue
    const known = byId.get(id)
    byId.set(id, {
      id,
      displayName: known?.displayName ?? id,
      vendor: known?.vendor ?? id,
      bin,
      argv: argv.includes(TASK_SLOT) ? argv : [...argv, TASK_SLOT],
      ...(known?.modelFlag !== undefined ? { modelFlag: known.modelFlag } : {}),
      unsafeFlags: known?.unsafeFlags ?? [],
      ...(known?.unsafeByDefault === true ? { unsafeByDefault: true as const } : {}),
      ...(known?.unsafeReason !== undefined ? { unsafeReason: known.unsafeReason } : {}),
      ...(known?.safeEnv !== undefined ? { safeEnv: known.safeEnv } : {}),
      ...(known?.unsafeEnv !== undefined ? { unsafeEnv: known.unsafeEnv } : {}),
      verified: true,
      note: 'set in the userConfig partnerTemplates option',
    })
  }
  const unattended = new Set(listOf(config.unattended ?? ''))
  return [...byId.values()].map(one => {
    const enabledOne = enabled.has(one.id) && one.argv.length > 0 ? { ...one, verified: true } : one
    const isUnattended = unattended.has(one.id) || unattended.has('all')
    const env = isUnattended ? enabledOne.unsafeEnv : enabledOne.safeEnv
    return {
      ...enabledOne,
      isUnattended,
      argv: isUnattended ? beforeTask(enabledOne.argv, enabledOne.unsafeFlags) : enabledOne.argv,
      ...(env !== undefined ? { env } : {}),
    }
  })
}

export function findPartner(registry: readonly PartnerSpec[], name: string): PartnerSpec | undefined {
  const key = name.trim().toLowerCase()
  return registry.find(one => one.id === key || one.bin.toLowerCase() === key || one.displayName.toLowerCase() === key)
}

export function isGated(spec: PartnerSpec): boolean {
  return spec.unsafeByDefault === true && spec.isUnattended !== true
}

export function isEngageable(spec: PartnerSpec, installed: ReadonlySet<string>): boolean {
  return spec.verified && spec.argv.length > 0 && installed.has(spec.id) && !isGated(spec)
}

function beforeTask(argv: readonly string[], extra: readonly string[]): string[] {
  if (extra.length === 0) return [...argv]
  const slot = argv.indexOf(TASK_SLOT)
  if (slot < 0) return [...argv, ...extra]
  const at = slot > 0 && (argv[slot - 1] ?? '').startsWith('-') ? slot - 1 : slot
  return [...argv.slice(0, at), ...extra, ...argv.slice(at)]
}

export function partnerInputError(task: string, model?: string): string | undefined {
  if (task.trim() === '') return 'The task is empty.'
  if (model !== undefined && model.trim().startsWith('-')) return `The model name "${model}" may not start with "-".`
  return undefined
}

export function partnerArgv(spec: PartnerSpec, task: string, model?: string): string[] {
  const flags = model !== undefined && model !== '' && !model.startsWith('-') && spec.modelFlag !== undefined ? [spec.modelFlag, model] : []
  const safeTask = task.startsWith('-') ? ` ${task}` : task
  const args = beforeTask(spec.argv, flags).map(word => (word === TASK_SLOT ? safeTask : word))
  return [spec.bin, ...args]
}

export function detectPartnerCommand(registry: readonly PartnerSpec[], command: string): PartnerSpec | undefined {
  for (const segment of command.split(/&&|\|\||[;|\n]/)) {
    const words = splitWords(segment).filter(word => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(word))
    const first = words[0] === 'env' || words[0] === 'command' || words[0] === 'exec' ? words[1] : words[0]
    if (first === undefined) continue
    const bin = first.split('/').pop() ?? first
    const spec = registry.find(one => one.bin === bin)
    if (spec !== undefined) return spec
  }
  return undefined
}

export function reviewNote(audit: string, seq: number): string {
  return `Have ${audit} review this before use: \`[${audit}] #p${seq} …\``
}

export function mentionsEngagement(text: string, seq: number, partner: string): boolean {
  if (new RegExp(`#p${seq}(?![0-9])`, 'i').test(text)) return true
  const id = partner.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^A-Za-z0-9_-])${id}(?![A-Za-z0-9_-])`, 'i').test(text)
}
