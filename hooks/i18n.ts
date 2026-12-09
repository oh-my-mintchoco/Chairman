import type { ChairmanApprovalCategory, ChairmanApprovalKind, ChairmanApprovalStatus, ChairmanVerdict } from '../types'

export type Locale = 'en' | 'ko' | 'ja' | 'zh-CN'

export const LOCALES: readonly Locale[] = ['en', 'ko', 'ja', 'zh-CN']

export const FALLBACK_LOCALE: Locale = 'en'

export const OPTION_DEFAULT_LOCALE: Locale = 'ko'

export type ModelTier = 'haiku' | 'sonnet' | 'opus' | 'fable'

export type EffortLevel = 'low' | 'medium' | 'high' | 'xhigh' | 'max'

export type DepartmentKey = 'engineering' | 'research' | 'qa' | 'docs' | 'design' | 'infra'

export type TitleKey = 'associate' | 'senior-associate' | 'manager' | 'senior-manager' | 'director' | 'vp' | 'svp' | 'evp'

export type Position = 'affiliateCeo' | 'divisionHead' | 'officeHead' | 'teamLead' | 'coordinator'

export type StaffKey = 'planning' | 'hr' | 'audit' | 'shared' | 'rnd' | 'procurement'

export const STAFF_KEYS: readonly StaffKey[] = ['planning', 'hr', 'audit', 'shared', 'rnd', 'procurement']

export type Strings = {
  languageName: string
  modeName: string
  ceo: string
  rankWord: string
  yearsWord: string
  positionWord: string
  sampleTask: string
  commandDescription: string
  usage: string
  turnedOn: string
  alreadyOn: string
  turnedOff: string
  alreadyOff: string
  statusText: string
  paneTitle: string
  paneOffHint: string
  band: (working: number, departments: number) => string
  denyReason: string
  reminder: string
  offNote: string
  modeOn: string
  modeOff: string
  ceoLabel: string
  working: (n: number) => string
  done: (n: number) => string
  failed: (n: number) => string
  total: (n: number) => string
  departmentCount: (n: number) => string
  scouts: (n: number) => string
  scoutBadge: string
  reportLine: (department: string, who: string, task: string) => string
  reportFailed: string
  bandReport: (who: string) => string
  empty: string
  titles: Readonly<Record<TitleKey, string>>
  unsetRank: string
  years: Readonly<Record<EffortLevel, string>>
  unsetYears: string
  departments: Readonly<Record<DepartmentKey, string>>
  fallbackDepartment: string
  extraDepartments: readonly [string, string]
  names: readonly string[]
  autoBadge: string
  autoTurnedOn: string
  autoTurnedOff: string
  reminderAutoOn: string
  reminderAutoOff: string
  divisionExample: { division: string; teams: readonly [string, string]; office: string }
  staffNames: Readonly<Record<StaffKey, string>>
  staffShort: Readonly<Record<StaffKey, string>>
  staffHeading: string
  partnerContact: (name: string) => string
  reviewPending: string
  partnerViaProcurement: string
  firedCount: (n: number) => string
  firedReply: (who: string, n: number, stopped: number, pending: number) => string
  fireNone: (target: string) => string
  fireAmbiguous: (target: string, list: string) => string
  disbandReply: (path: string, n: number, stopped: number) => string
  disbandConfirm: (path: string, n: number, working: number, command: string) => string
  disbandNone: (target: string) => string
  confirmWord: string
  partnersHeading: string
  orderedBy: (department: string) => string
  deliveredLine: (partner: string, task: string) => string
  partnersTitle: string
  partnerAvailable: string
  partnerMissing: string
  partnerNeedsConfig: string
  partnerUnknown: (target: string) => string
  partnerFired: (partner: string, n: number) => string
  partnerDisbanded: (partner: string, n: number) => string
  demoOn: string
  demoOff: string
  demo: { tasks: readonly [string, string, string, string, string, string, string, string]; partnerTask: string }
  internTag: string
  internNoHire: string
  nonLeadNoHire: string
  partnerGated: (reason: string) => string
  fireConfirm: (target: string, n: number, working: number, command: string) => string
  partnerDisbandConfirm: (partner: string, n: number, command: string) => string
  cycleNote: (n: number, max: number) => string
  companyDefault: (folder: string) => string
  companySet: (name: string) => string
  companyAuto: (name: string) => string
  internsUsed: (n: number) => string
  positions: Readonly<Record<Position, string>>
  leadParagraph: (unit: string, note: string, position: Position, of?: string, label?: string) => string
  soloNote: (unit: string) => string
  staffHeads: Readonly<Record<StaffKey, string>>
  approvalKinds: Readonly<Record<ChairmanApprovalKind, string>>
  approvalCategories: Readonly<Record<ChairmanApprovalCategory, string>>
  approvalStatuses: Readonly<Record<ChairmanApprovalStatus, string>>
  verdicts: Readonly<Record<ChairmanVerdict, string>>
  deskPending: string
  deskCommittee: string
  deskHr: string
  approveWord: string
  rejectWord: string
  approvalCard: (id: number, head: string, subject: string, verdict: string, summary: string, reviewers: string) => string
  approvedReply: (id: number) => string
  rejectedReply: (id: number) => string
  approvalNone: (id: string) => string
  approvalClosed: (id: number, status: string) => string
  approvalInReview: (id: number) => string
  approvalUserOnly: string
  approvalsTitle: string
  approvalsEmpty: string
  teamFull: (path: string, n: number) => string
  internsFull: (n: number) => string
  parallelFull: (n: number) => string
  riskyBash: (category: string) => string
  loopCap: (slug: string, id: number) => string
  loopRejected: (slug: string) => string
  briefFirst: string
  partnerFireConfirm: (partner: string, n: number, command: string) => string
}

const EN_POSITIONS: Readonly<Record<Position, string>> = {
  affiliateCeo: 'President',
  divisionHead: 'Division Head',
  officeHead: 'Office Head',
  teamLead: 'Team Lead',
  coordinator: 'Group Coordinator',
}

const KO_POSITIONS: Readonly<Record<Position, string>> = { affiliateCeo: '대표', divisionHead: '본부장', officeHead: '실장', teamLead: '팀장', coordinator: '총괄' }

const JA_POSITIONS: Readonly<Record<Position, string>> = { affiliateCeo: '代表', divisionHead: '本部長', officeHead: '室長', teamLead: 'リーダー', coordinator: '統括' }

const ZH_POSITIONS: Readonly<Record<Position, string>> = { affiliateCeo: '总经理', divisionHead: '本部长', officeHead: '室主任', teamLead: '组长', coordinator: '总协调' }

export function englishLeadParagraph(unit: string, note: string, position: Position, of = unit, label = EN_POSITIONS[position]): string {
  const wide = position !== 'teamLead'
  return [
    `You are the ${label} of ${of}. You may hire interns for quick, disposable subtasks with the Agent tool, description "[${unit}] (intern) <task>", and decide when they leave. Review their output before use; you remain responsible.${wide ? ' You may do this across your whole unit ("[Division/Team] (intern) <task>") and dismiss interns your team leads hired.' : ''}`,
    'Hire interns only under the Intern hiring criteria below. Interns report in the same short format as you.',
    `Handoff note: read ${note} before starting and update it before reporting. If the project's root .gitignore has no \`.chairman/\` line yet, add it first. Never commit the notes.`,
  ].join('\n')
}

const EN: Strings = {
  languageName: 'English',
  modeName: 'Chairman mode',
  ceo: 'CEO',
  rankWord: 'title',
  yearsWord: 'years',
  positionWord: 'position',
  sampleTask: 'Implement the login API',
  commandDescription: 'Chairman mode: this session only gives orders and delegates all work to employees (subagents)',
  usage: 'Usage: /chairman [on|off|status|auto|partners|demo|approvals] · /chairman fire <name|department[/team]|partner|done|all> [--yes] · /chairman disband <department[/team]|partner> [--yes] · /chairman approve|reject <id> [note] · /chairman name <company|--auto>',
  turnedOn:
    'Chairman mode is on. This session now only gives orders and delegates all work to department employees (subagents). Title = model and effort, years = effort. To turn it off: /chairman off',
  alreadyOn: 'Chairman mode is already on. Here is the current org chart.',
  turnedOff: 'Chairman mode is off. This session now does the work itself.',
  alreadyOff: 'Chairman mode is already off.',
  statusText: '👔 Chairman mode',
  paneTitle: 'Chairman · Org chart',
  paneOffHint: 'Chairman mode is off. Turn it on with /chairman.',
  band: (working, departments) =>
    `👔 CHAIRMAN · ${working} working · ${departments} ${departments === 1 ? 'department' : 'departments'}`,
  denyReason:
    'The Chairman does not do the work directly. Delegate it with the Agent tool to an employee of a [department]. (Write the description as "[Department] task".)',
  reminder:
    '[Chairman mode ON] Do not work directly; delegate with the Agent tool. Write the description as "[Department] task", hire in parallel for work that does not conflict, and run conflicting work in order. Pass both model (rank) and effort (years) on every Agent call (Chairman mode, which the user turned on, asks you to set effort on every Agent call). Your own model/effort is NOT a ceiling: hire above your own rank/years (e.g. fable or opus with xhigh/max) when the task is hard, and below it for routine work. Pick by the task, not by yourself. The user\'s own rules (CLAUDE.md etc.) on which models and efforts are allowed always come first.',
  offNote:
    'Chairman mode is off. The earlier Chairman mode instructions no longer apply, and you may now do the work yourself.',
  modeOn: '👔 Chairman mode ON',
  modeOff: 'Chairman mode OFF',
  ceoLabel: '👔 CEO (me)',
  working: n => `working ${n}`,
  done: n => `done ${n}`,
  failed: n => `failed ${n}`,
  total: n => `total ${n}`,
  departmentCount: n => `depts ${n}`,
  scouts: n => `⭐ scouts ${n}`,
  scoutBadge: '⭐',
  reportLine: (department, who, task) => `📨 Reporting: ${department} ${who} — ${task}`,
  reportFailed: 'failed',
  bandReport: who => `📨 ${who} reporting`,
  empty: 'No employees yet. Give an order to get started.',
  titles: {
    associate: 'Associate',
    'senior-associate': 'Senior Associate',
    manager: 'Manager',
    'senior-manager': 'Senior Manager',
    director: 'Director',
    vp: 'VP',
    svp: 'SVP',
    evp: 'EVP',
  },
  unsetRank: 'Unassigned',
  years: { low: '1y', medium: '3y', high: '5y', xhigh: '7y', max: '10y' },
  unsetYears: 'new hire',
  departments: {
    engineering: 'Engineering',
    research: 'Research',
    qa: 'QA',
    docs: 'Docs',
    design: 'Design',
    infra: 'Infra',
  },
  fallbackDepartment: 'General Affairs',
  extraDepartments: ['Data', 'Security'],
  names: [
    'Alex', 'Sam', 'Jordan', 'Taylor', 'Casey', 'Riley', 'Morgan', 'Jamie', 'Avery', 'Quinn', 'Drew', 'Robin',
    'Charlie', 'Skyler', 'Reese', 'Rowan', 'Parker', 'Hayden', 'Emerson', 'Finley', 'Dakota', 'Logan',
    'Peyton', 'Cameron', 'Blake', 'Jesse', 'Kai', 'Sage', 'River', 'Ellis', 'Remy', 'Noel', 'Harper',
    'Elliot', 'Jules', 'Kendall', 'Marley', 'Sasha', 'Toby', 'Frankie', 'Lee', 'Max', 'Ari', 'Shay',
  ],
  autoBadge: '🤖 Auto',
  autoTurnedOn:
    'Autonomous direction is on. The Chairman assigns follow-up work (QA, fixes, docs, next improvements) on its own within your goal, keeps a short backlog in its replies, and asks before push, deploy and similar steps.',
  autoTurnedOff:
    'Autonomous direction is off. The Chairman acts only on explicit instructions and only suggests follow-ups.',
  reminderAutoOn:
    ' [Auto ON] Drive follow-up work yourself within the user\'s goal (QA after development, fixes, docs, then the next valuable steps), keep a short Backlog in your replies, stop for decisions only the user can make, and ask before push, deploy, publish, delete, force operations or spending money.',
  reminderAutoOff: ' [Auto OFF] Act only on explicit instructions; suggest follow-ups instead of assigning them.',
  divisionExample: { division: 'Engineering', teams: ['Backend', 'Frontend'], office: 'Platform' },
  staffNames: { planning: 'Planning', hr: 'HR', audit: 'Audit', shared: 'Shared Services', rnd: 'R&D Center', procurement: 'Procurement' },
  staffShort: { planning: 'Plan', hr: 'HR', audit: 'Audit', shared: 'Shared', rnd: 'R&D', procurement: 'Buy' },
  staffHeading: 'Staff',
  partnerContact: name => `contact ${name}`,
  reviewPending: '🛂 review pending',
  partnerViaProcurement: 'Only Procurement engages partners. If you need one, say so in your report; the Chairman orders it through Procurement.',
  firedCount: n => `fired ${n}`,
  firedReply: (who, n, stopped, pending) =>
    `🔥 Fired ${n}: ${who}.${stopped > 0 ? ` Stopped ${stopped} at work.` : ''}${pending > 0 ? ` ${pending} still running; the Chairman was told to stop them.` : ''}`,
  fireNone: target => `No employee matches "${target}". Use a name, a department or Division/Team, done, or all.`,
  fireAmbiguous: (target, list) => `Several employees match "${target}". Name the exact one, as Department/Name:\n${list}`,
  disbandReply: (path, n, stopped) =>
    `💥 ${path} disbanded! ${n} ${n === 1 ? 'employee' : 'employees'} fired${stopped > 0 ? ` (${stopped} working stopped)` : ''}.`,
  disbandConfirm: (path, n, working, command) =>
    `Disbanding ${path} fires ${n} ${n === 1 ? 'employee' : 'employees'} (${working} working) and removes it from the org chart. To go ahead: ${command}`,
  disbandNone: target => `No department or team called "${target}".`,
  confirmWord: '--yes',
  partnersHeading: '🤝 Partners',
  orderedBy: department => `(ordered by ${department})`,
  deliveredLine: (partner, task) => `📨 Delivered: ${partner} — ${task}`,
  partnersTitle: 'Partner companies (other agent CLIs)',
  partnerAvailable: 'available',
  partnerMissing: 'not installed',
  partnerNeedsConfig: 'installed, command not verified: set it in the partnerTemplates option or enable it in enabledPartners',
  partnerUnknown: target => `No partner called "${target}".`,
  partnerFired: (partner, n) => `🔥 Terminated ${n} ${partner} ${n === 1 ? 'contract' : 'contracts'}.`,
  partnerDisbanded: (partner, n) => `💥 Partnership with ${partner} blown up! ${n} ${n === 1 ? 'contract' : 'contracts'} terminated.`,
  demoOn: 'Filled the office with a demo. Clear it with /chairman demo off.',
  demoOff: 'Cleared the demo.',
  demo: {
    tasks: [
      'Build the payment API',
      'Tidy DB indexes',
      'Redesign onboarding',
      'Fix dark mode colors',
      'Regression tests',
      'Verify the login flow',
      'Competitor scan',
      'Compare libraries',
    ],
    partnerTask: 'Cross-check the review',
  },
  internTag: 'Intern',
  internsUsed: n => `${n} ${n === 1 ? 'intern' : 'interns'} used`,
  positions: EN_POSITIONS,
  leadParagraph: (unit, note, position, of, label) => englishLeadParagraph(unit, note, position, of, label),
  soloNote: unit =>
    [
      `You are the only regular in ${unit}, so you may hire interns with the Agent tool, description "[${unit}] (intern) <task>".`,
      'Only for small, disposable, self-contained subtasks that touch no shared files. Review their output before you use it; you remain responsible.',
    ].join('\n'),
  companyDefault: folder => `${folder} Co.`,
  companySet: name => `🏢 The company is now "${name}". It stays until you run /chairman name --auto.`,
  companyAuto: name => `🏢 The Chairman names the company again (now "${name}").`,
  internNoHire: 'Interns may not hire. Finish your subtask and report to your lead; ask the lead if you need more help.',
  nonLeadNoHire: 'Only team leads, division heads and other position holders hire interns. Do your task yourself, or ask your lead to hire help for you.',
  partnerGated: reason => `unsafe by default (${reason}): add it to the partnerUnattended option to use it`,
  fireConfirm: (target, n, working, command) =>
    `Firing ${target} fires ${n} ${n === 1 ? 'employee' : 'employees'} (${working} working). To go ahead: ${command}`,
  partnerDisbandConfirm: (partner, n, command) =>
    `Disbanding ${partner} terminates ${n} working ${n === 1 ? 'contract' : 'contracts'}. To go ahead: ${command}`,
  staffHeads: { planning: 'Head', hr: 'Head', audit: 'Head', shared: 'Head', rnd: 'Head', procurement: 'Head' },
  approvalKinds: { hr: 'HR', committee: 'Committee', escalation: 'Escalation' },
  approvalCategories: { hire: 'hire', rank: 'rank', transfer: 'transfer', fire: 'fire', org: 'org', delete: 'delete', deploy: 'deploy', publish: 'publish', parallel: 'parallel', force: 'force' },
  approvalStatuses: { review: 'in review', pending: 'awaiting you', approved: 'approved', rejected: 'rejected', withdrawn: 'withdrawn' },
  verdicts: { approve: 'approve', reject: 'reject', split: 'split' },
  deskPending: '📝 Awaiting approval',
  deskCommittee: '👥 In committee',
  deskHr: '🧾 HR review',
  approveWord: 'approve',
  rejectWord: 'reject',
  approvalCard: (id, head, subject, verdict, summary, reviewers) =>
    [
      `📝 Approval request #${id} · ${head}`,
      `Subject: ${subject}`,
      `Verdict: ${verdict}${summary !== '' ? ` — ${summary}` : ''}`,
      ...(reviewers !== '' ? [`Reviewers: ${reviewers}`] : []),
      `Decide: /chairman approve ${id} [note] · /chairman reject ${id} [note]`,
    ].join('\n'),
  approvedReply: id => `✅ Approved #${id}.`,
  rejectedReply: id => `⛔ Rejected #${id}.`,
  approvalNone: id => `No approval item ${id}. See /chairman approvals.`,
  approvalClosed: (id, status) => `#${id} is already ${status}.`,
  approvalInReview: id => `#${id} is still under review. Decide it once the reviewers' verdict is in.`,
  approvalUserOnly: 'Only the user can approve or reject, by typing the command.',
  approvalsTitle: '📝 Approvals',
  approvalsEmpty: 'No open approval items.',
  teamFull: (path, n) => `${path} already has ${n} employees at work. Wait for one to finish, or split the work into a new team.`,
  internsFull: n => `A lead may have at most ${n} interns at work. Wait for one to finish, then hire again.`,
  parallelFull: n =>
    `${n} employees are already at work. More in parallel needs an approved committee item (category parallel) through mcp__chairman__Approval; otherwise wait for someone to finish.`,
  riskyBash: category =>
    `This command needs committee approval (${category}). Do not run it or work around it; say in your report what you need and why. The Chairman takes it to the committee and the user.`,
  loopCap: (slug, id) =>
    `#${slug} has had 3 QA → fix rounds. No more hires or messages on it: the office escalated it to the user as approval #${id}. Tell the user what was tried and wait.`,
  loopRejected: slug => `The user rejected more rounds on #${slug}. Do not assign it again; report what was tried.`,
  briefFirst:
    "Before your 3rd hire since the user's last message, call mcp__chairman__Brief with a one-paragraph plan (teams, titles and efforts, which files each owns) and tell the user; then hire again.",
  partnerFireConfirm: (partner, n, command) =>
    `Firing ${partner} terminates ${n} working ${n === 1 ? 'contract' : 'contracts'}. To go ahead: ${command}`,
  cycleNote: (n, max) =>
    n >= max
      ? `[Chairman] Autonomous cycle cap reached (${n}/${max} follow-up rounds without new user input). Do not assign new follow-up work: stop, report the Backlog and wait for the user.`
      : `[Chairman] Autonomous follow-up round ${n} of at most ${max} without new user input.`,
}

const KO: Strings = {
  languageName: 'Korean',
  modeName: '사장 모드',
  ceo: '사장',
  rankWord: '직급',
  yearsWord: '연차',
  positionWord: '직책',
  sampleTask: '로그인 API 구현',
  commandDescription: '사장 모드: 이 세션은 지시만 하고 모든 일을 직원(subagent)에게 맡깁니다',
  usage: '사용법: /chairman [on|off|status|auto|partners|demo|결재함] · /chairman 해고 <이름|부서[/팀]|협력사|done|all> [확인] · /chairman 폭파 <부서[/팀]|협력사> [확인] · /chairman 승인|반려 <번호> [메모] · /chairman name <회사 이름|--auto>',
  turnedOn:
    '사장 모드를 켰습니다. 이제 이 세션은 지시만 하고, 모든 일은 부서별 직원(subagent)에게 맡깁니다. 직급 = 모델과 effort, 연차 = effort. 끄려면 /chairman off',
  alreadyOn: '사장 모드가 이미 켜져 있습니다. 현재 조직도입니다.',
  turnedOff: '사장 모드를 껐습니다. 이제 이 세션이 직접 일합니다.',
  alreadyOff: '사장 모드는 이미 꺼져 있습니다.',
  statusText: '👔 사장 모드',
  paneTitle: 'Chairman · 조직도',
  paneOffHint: '사장 모드가 꺼져 있습니다. /chairman 으로 켜세요.',
  band: (working, departments) => `👔 CHAIRMAN · 근무중 ${working}명 · 부서 ${departments}개`,
  denyReason:
    '사장은 직접 일하지 않습니다. Agent 도구로 [부서] 직원에게 맡기세요. (description을 "[부서명] 할 일" 형식으로)',
  reminder:
    '[사장 모드 ON] 직접 작업하지 말고 Agent 도구로 위임하세요. description은 "[부서명] 할 일" 형식, 충돌 없는 일은 병렬 고용, 충돌하는 일은 순차 처리. 모든 Agent 호출에 model(직급)과 effort(연차) 파라미터를 반드시 둘 다 넣으세요(사용자가 켠 사장 모드가 모든 Agent 호출에 effort를 지정하라고 요구합니다). 본인의 모델·effort는 상한이 아닙니다: 어려운 일에는 본인보다 높은 직급·연차(예: fable이나 opus에 xhigh/max)를, 일상적인 일에는 낮은 직급·연차를 고용하세요. 본인이 아니라 일을 기준으로 고르세요. 어떤 모델·effort를 쓸 수 있는지는 사용자 규칙(CLAUDE.md 등)이 우선합니다.',
  offNote: '사장 모드가 꺼졌습니다. 이전의 사장 모드 지시는 더 이상 적용되지 않으며, 이제 직접 작업해도 됩니다.',
  modeOn: '👔 사장 모드 ON',
  modeOff: '사장 모드 OFF',
  ceoLabel: '👔 사장 (나)',
  working: n => `근무중 ${n}`,
  done: n => `완료 ${n}`,
  failed: n => `실패 ${n}`,
  total: n => `누적 ${n}명`,
  departmentCount: n => `부서 ${n}`,
  scouts: n => `⭐ 스카우트 ${n}`,
  scoutBadge: '⭐',
  reportLine: (department, who, task) => `📨 보고: ${department} ${who} — ${task}`,
  reportFailed: '실패',
  bandReport: who => `📨 ${who} 보고`,
  empty: '아직 직원이 없습니다. 지시를 내려보세요.',
  titles: {
    associate: '사원',
    'senior-associate': '대리',
    manager: '과장',
    'senior-manager': '차장',
    director: '부장',
    vp: '상무',
    svp: '전무',
    evp: '부사장',
  },
  unsetRank: '미정',
  years: { low: '1년차', medium: '3년차', high: '5년차', xhigh: '7년차', max: '10년차' },
  unsetYears: '신입',
  departments: {
    engineering: '개발팀',
    research: '리서치팀',
    qa: 'QA팀',
    docs: '문서팀',
    design: '디자인팀',
    infra: '인프라팀',
  },
  fallbackDepartment: '총무팀',
  extraDepartments: ['데이터팀', '보안팀'],
  names: [
    '민준', '서연', '지우', '하준', '도윤', '서윤', '지호', '하윤', '예준', '지민', '수아', '유진', '현우', '지안', '하린', '서진', '민서',
    '윤서', '은우', '시우', '연우', '다온', '하늘', '은서', '지원', '수빈', '예린', '태윤', '주원', '가온', '소율', '이안', '로아', '해솔',
    '다인', '채원', '승우', '지유', '한결', '나윤', '우진', '서우', '하람', '시윤',
  ],
  autoBadge: '🤖 자율',
  autoTurnedOn:
    '자율 지시를 켰습니다. 사장이 목표 안에서 후속 작업(QA, 수정, 문서, 다음 개선)을 스스로 지시하고 답변에 짧은 백로그를 보여 줍니다. push·배포 같은 일은 먼저 묻습니다.',
  autoTurnedOff: '자율 지시를 껐습니다. 사장은 명시적인 지시만 수행하고 후속 작업은 제안만 합니다.',
  reminderAutoOn:
    ' [자율 지시 ON] 사용자의 목표 범위 안에서 후속 작업을 스스로 지시하세요(개발 후 QA, 수정, 문서, 그다음 가치 있는 작업). 답변에 짧은 백로그를 유지하고, 사용자만 내릴 수 있는 결정이 필요하면 멈추고 보고하며, push·배포·공개·삭제·강제 작업·비용 지출은 먼저 사용자에게 물으세요.',
  reminderAutoOff: ' [자율 지시 OFF] 명시적인 지시만 수행하고, 후속 작업은 지시하지 말고 제안만 하세요.',
  divisionExample: { division: '개발본부', teams: ['백엔드팀', '프론트엔드팀'], office: '플랫폼실' },
  staffNames: { planning: '기획팀', hr: '인사팀', audit: '감사실', shared: '공유센터', rnd: 'R&D센터', procurement: '구매팀' },
  staffShort: { planning: '기획', hr: '인사', audit: '감사', shared: '공유', rnd: 'R&D', procurement: '구매' },
  staffHeading: '스태프',
  partnerContact: name => `담당 ${name}`,
  reviewPending: '🛂 검수 대기',
  partnerViaProcurement: '협력사 발주는 구매팀만 합니다. 필요하면 보고에 적어 사장에게 요청하세요. 사장이 구매팀을 통해 발주합니다.',
  firedCount: n => `해고 ${n}`,
  firedReply: (who, n, stopped, pending) =>
    `🔥 ${n}명 해고: ${who}.${stopped > 0 ? ` 근무중 ${stopped}명 중단.` : ''}${pending > 0 ? ` ${pending}명은 아직 실행 중이라 사장에게 중단을 지시했습니다.` : ''}`,
  fireNone: target => `"${target}"에 해당하는 직원이 없습니다. 이름, 부서나 본부/팀, done, all 중 하나를 쓰세요.`,
  fireAmbiguous: (target, list) => `"${target}"에 해당하는 직원이 여러 명입니다. 부서/이름 형식으로 정확히 지정하세요:\n${list}`,
  disbandReply: (path, n, stopped) => `💥 ${path} 폭파! 직원 ${n}명 해고${stopped > 0 ? ` (근무중 ${stopped}명 중단)` : ''}`,
  disbandConfirm: (path, n, working, command) =>
    `${path}을(를) 폭파하면 직원 ${n}명(근무중 ${working}명)이 해고되고 조직도에서 사라집니다. 계속하려면: ${command}`,
  disbandNone: target => `"${target}"라는 부서나 팀이 없습니다.`,
  confirmWord: '확인',
  partnersHeading: '🤝 협력사',
  orderedBy: department => `(${department} 발주)`,
  deliveredLine: (partner, task) => `📨 납품: ${partner} — ${task}`,
  partnersTitle: '협력사 (다른 에이전트 CLI)',
  partnerAvailable: '사용 가능',
  partnerMissing: '설치 안 됨',
  partnerNeedsConfig: '설치됨, 명령 미확인: partnerTemplates 옵션에 명령을 적거나 enabledPartners 옵션으로 켜세요',
  partnerUnknown: target => `"${target}"라는 협력사가 없습니다.`,
  partnerFired: (partner, n) => `🔥 ${partner} 계약 ${n}건 해지.`,
  partnerDisbanded: (partner, n) => `💥 ${partner} 협력 관계 폭파! 계약 ${n}건 해지`,
  demoOn: '데모 사무실을 채웠습니다. /chairman demo off 로 지웁니다.',
  demoOff: '데모 데이터를 지웠습니다.',
  demo: {
    tasks: [
      '결제 API 구현',
      'DB 인덱스 정리',
      '온보딩 화면 개편',
      '다크 모드 색상 수정',
      '회귀 테스트',
      '로그인 흐름 검증',
      '경쟁사 조사',
      '라이브러리 비교',
    ],
    partnerTask: '리뷰 교차검증',
  },
  internTag: '인턴',
  internsUsed: n => `인턴 ${n}명 거쳐감`,
  positions: KO_POSITIONS,
  leadParagraph: (unit, note, position, of = unit, label = KO_POSITIONS[position]) =>
    [
      `당신은 ${of}의 ${label}입니다. 빠르게 끝나는 일회성 하위 작업은 Agent 도구로 description을 "[${unit}] (인턴) 할 일"로 써서 인턴을 고용할 수 있고, 언제 내보낼지는 당신이 정합니다. 인턴의 결과는 쓰기 전에 검토하세요. 책임은 당신에게 있습니다.${position !== 'teamLead' ? ' 맡은 조직 전체에서 이렇게 할 수 있습니다. "[본부/팀] (인턴) 할 일"로 원하는 팀 아래에 두고, 팀장들이 고용한 인턴도 내보낼 수 있습니다.' : ''}`,
      '인턴은 아래의 Intern hiring criteria를 지킬 때만 고용하세요. 인턴도 당신과 같은 짧은 형식으로 보고합니다.',
      `인수인계 노트: 시작 전에 ${note}를 읽고 보고 전에 갱신하세요. 프로젝트 루트의 .gitignore에 \`.chairman/\` 줄이 없으면 먼저 추가하세요. 노트는 커밋하지 않습니다.`,
    ].join('\n'),
  soloNote: unit =>
    [
      `당신은 ${unit}의 유일한 정규 직원이라 Agent 도구로 description을 "[${unit}] (인턴) 할 일"로 써서 인턴을 고용할 수 있습니다.`,
      '작고 일회성이며 그 자체로 끝나고 공유 파일을 건드리지 않는 하위 작업에만 쓰세요. 인턴의 결과는 쓰기 전에 검토하세요. 책임은 당신에게 있습니다.',
    ].join('\n'),
  companyDefault: folder => `${folder} 주식회사`,
  companySet: name => `🏢 회사 이름을 "${name}"(으)로 정했습니다. /chairman name --auto 전까지 유지됩니다.`,
  companyAuto: name => `🏢 회사 이름을 다시 사장이 정합니다(지금은 "${name}").`,
  internNoHire: '인턴은 채용할 수 없습니다. 맡은 일을 끝내고 팀장에게 보고하세요. 도움이 더 필요하면 팀장에게 요청하세요.',
  nonLeadNoHire: '인턴은 팀장, 본부장 같은 직책자만 고용합니다. 맡은 일은 직접 하거나, 도움이 필요하면 팀장에게 고용을 요청하세요.',
  partnerGated: reason => `기본 설정이 안전하지 않음(${reason}): 쓰려면 partnerUnattended 옵션에 넣으세요`,
  fireConfirm: (target, n, working, command) => `${target}을(를) 해고하면 직원 ${n}명(근무중 ${working}명)이 해고됩니다. 계속하려면: ${command}`,
  partnerDisbandConfirm: (partner, n, command) => `${partner} 협력 관계를 폭파하면 진행 중인 계약 ${n}건이 해지됩니다. 계속하려면: ${command}`,
  staffHeads: { planning: '팀장', hr: '팀장', audit: '실장', shared: '센터장', rnd: '센터장', procurement: '팀장' },
  approvalKinds: { hr: '인사', committee: '심의위원회', escalation: '에스컬레이션' },
  approvalCategories: { hire: '채용', rank: '승급', transfer: '전보', fire: '해고', org: '조직', delete: '삭제', deploy: '배포', publish: '공개', parallel: '병렬', force: '강제' },
  approvalStatuses: { review: '검토 중', pending: '결재 대기', approved: '승인', rejected: '반려', withdrawn: '철회' },
  verdicts: { approve: '승인', reject: '반려', split: '의견 갈림' },
  deskPending: '📝 결재 대기',
  deskCommittee: '👥 심의 중',
  deskHr: '🧾 인사 검토',
  approveWord: '승인',
  rejectWord: '반려',
  approvalCard: (id, head, subject, verdict, summary, reviewers) =>
    [
      `📝 결재 요청 #${id} · ${head}`,
      `안건: ${subject}`,
      `의견: ${verdict}${summary !== '' ? ` — ${summary}` : ''}`,
      ...(reviewers !== '' ? [`심의: ${reviewers}`] : []),
      `결정: /chairman 승인 ${id} [메모] · /chairman 반려 ${id} [메모]`,
    ].join('\n'),
  approvedReply: id => `✅ #${id} 승인했습니다.`,
  rejectedReply: id => `⛔ #${id} 반려했습니다.`,
  approvalNone: id => `결재 ${id}번이 없습니다. /chairman 결재함 에서 확인하세요.`,
  approvalClosed: (id, status) => `#${id}은(는) 이미 ${status} 상태입니다.`,
  approvalInReview: id => `#${id}은(는) 아직 검토 중입니다. 검토 의견이 나온 뒤에 결정하세요.`,
  approvalUserOnly: '승인과 반려는 사용자가 명령을 직접 입력해야 합니다.',
  approvalsTitle: '📝 결재함',
  approvalsEmpty: '열린 결재가 없습니다.',
  teamFull: (path, n) => `${path}에는 이미 근무중인 직원이 ${n}명입니다. 누군가 끝나기를 기다리거나 일을 새 팀으로 나누세요.`,
  internsFull: n => `리드 한 명이 동시에 둘 수 있는 인턴은 ${n}명까지입니다. 인턴이 끝나면 다시 고용하세요.`,
  parallelFull: n =>
    `이미 직원 ${n}명이 근무중입니다. 더 병렬로 돌리려면 mcp__chairman__Approval로 심의위원회 안건(category parallel)을 올려 승인받아야 합니다. 아니면 누군가 끝나기를 기다리세요.`,
  riskyBash: category =>
    `심의위원회 승인이 필요한 명령입니다(${category}). 실행하거나 우회하지 말고, 무엇이 왜 필요한지 보고에 적으세요. 사장이 위원회와 사용자에게 올립니다.`,
  loopCap: (slug, id) =>
    `#${slug}은(는) 이미 QA → 수정을 3번 거쳤습니다. 더 고용하거나 메시지를 보내지 마세요. 사무실이 결재 #${id}로 사용자에게 올렸습니다. 시도한 내용을 사용자에게 알리고 기다리세요.`,
  loopRejected: slug => `사용자가 #${slug}의 추가 수정을 반려했습니다. 다시 맡기지 말고 시도한 내용을 보고하세요.`,
  briefFirst:
    '사용자의 마지막 메시지 이후 세 번째로 고용하기 전에 mcp__chairman__Brief로 한 문단 계획(팀, 직급과 effort, 각자 맡을 파일)을 내고 사용자에게 알리세요. 그다음 다시 고용하세요.',
  partnerFireConfirm: (partner, n, command) => `${partner}을(를) 해고하면 진행 중인 계약 ${n}건이 해지됩니다. 계속하려면: ${command}`,
  cycleNote: (n, max) =>
    n >= max
      ? `[사장] 자율 순환 상한에 도달했습니다(사용자 입력 없이 후속 ${n}/${max}회). 새 후속 작업을 맡기지 말고 멈춘 뒤 Backlog를 보고하고 사용자를 기다리세요.`
      : `[사장] 사용자 입력 없는 자율 후속 ${n}회째(최대 ${max}회).`,
}

const JA: Strings = {
  languageName: 'Japanese',
  modeName: '社長モード',
  ceo: '社長',
  rankWord: '職位',
  yearsWord: '年次',
  positionWord: '職務',
  sampleTask: 'ログイン API の実装',
  commandDescription: '社長モード: このセッションは指示だけを出し、すべての仕事を社員(subagent)に任せます',
  usage: '使い方: /chairman [on|off|status|auto|partners|demo|決裁] · /chairman 解雇 <名前|部署[/チーム]|協力会社|done|all> [確認] · /chairman 解散 <部署[/チーム]|協力会社> [確認] · /chairman 承認|却下 <番号> [メモ] · /chairman name <社名|--auto>',
  turnedOn:
    '社長モードをオンにしました。このセッションは指示だけを出し、すべての仕事を部署ごとの社員(subagent)に任せます。職位 = モデルと effort、年次 = effort。オフにするには /chairman off',
  alreadyOn: '社長モードはすでにオンです。現在の組織図です。',
  turnedOff: '社長モードをオフにしました。これからはこのセッションが自分で作業します。',
  alreadyOff: '社長モードはすでにオフです。',
  statusText: '👔 社長モード',
  paneTitle: 'Chairman · 組織図',
  paneOffHint: '社長モードはオフです。/chairman でオンにしてください。',
  band: (working, departments) => `👔 CHAIRMAN · 勤務中 ${working}名 · 部署 ${departments}`,
  denyReason:
    '社長は自分で作業しません。Agent ツールで[部署]の社員に任せてください。(description は「[部署名] タスク」の形式で)',
  reminder:
    '[社長モード ON] 自分で作業せず、Agent ツールで任せてください。description は「[部署名] タスク」の形式、衝突しない仕事は並行して採用、衝突する仕事は順番に処理。すべての Agent 呼び出しに model(役職)と effort(年次)の両方を必ず指定してください(ユーザーがオンにした社長モードが、すべての Agent 呼び出しで effort を指定するよう求めています)。あなた自身のモデル・effort は上限ではありません: 難しい仕事にはあなたより上の役職・年次(例: fable や opus に xhigh/max)を、定型的な仕事には下の役職・年次を採用してください。自分ではなく仕事を基準に選んでください。どのモデル・effort を使えるかはユーザーのルール(CLAUDE.md など)が常に優先します。',
  offNote: '社長モードがオフになりました。以前の社長モードの指示はもう適用されません。これからは自分で作業して構いません。',
  modeOn: '👔 社長モード ON',
  modeOff: '社長モード OFF',
  ceoLabel: '👔 社長 (私)',
  working: n => `勤務中 ${n}`,
  done: n => `完了 ${n}`,
  failed: n => `失敗 ${n}`,
  total: n => `累計 ${n}名`,
  departmentCount: n => `部署 ${n}`,
  scouts: n => `⭐ スカウト ${n}`,
  scoutBadge: '⭐',
  reportLine: (department, who, task) => `📨 報告: ${department} ${who} — ${task}`,
  reportFailed: '失敗',
  bandReport: who => `📨 ${who} 報告`,
  empty: 'まだ社員がいません。指示を出してみましょう。',
  titles: {
    associate: '社員',
    'senior-associate': '主任',
    manager: '課長',
    'senior-manager': '次長',
    director: '部長',
    vp: '常務',
    svp: '専務',
    evp: '副社長',
  },
  unsetRank: '未定',
  years: { low: '1年目', medium: '3年目', high: '5年目', xhigh: '7年目', max: '10年目' },
  unsetYears: '新人',
  departments: {
    engineering: '開発部',
    research: '調査部',
    qa: 'QA部',
    docs: 'ドキュメント部',
    design: 'デザイン部',
    infra: 'インフラ部',
  },
  fallbackDepartment: '総務部',
  extraDepartments: ['データ部', 'セキュリティ部'],
  names: [
    '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田', '佐々木', '山口', '松本', '井上', '木村',
    '林', '斎藤', '清水', '山崎', '森', '池田', '橋本', '阿部', '石川', '山下', '中島', '石井', '小川', '前田', '岡田', '長谷川', '藤田', '後藤',
    '近藤', '村上', '遠藤', '青木', '坂本', '福田', '太田', '西村', '藤井',
  ],
  autoBadge: '🤖 自律',
  autoTurnedOn:
    '自律指示をオンにしました。社長が目標の範囲内で後続の仕事(QA、修正、ドキュメント、次の改善)を自分から指示し、返答に短いバックログを載せます。push やデプロイなどは先に確認します。',
  autoTurnedOff: '自律指示をオフにしました。社長は明示的な指示だけを実行し、後続の仕事は提案にとどめます。',
  reminderAutoOn:
    ' [自律指示 ON] ユーザーの目標の範囲内で後続の仕事を自分から指示してください(開発後の QA、修正、ドキュメント、その次に価値のある仕事)。返答には短いバックログを載せ、ユーザーにしか下せない判断が必要なら止めて報告し、push・デプロイ・公開・削除・強制操作・費用の発生は先にユーザーに確認してください。',
  reminderAutoOff: ' [自律指示 OFF] 明示的な指示だけを実行し、後続の仕事は指示せず提案にとどめてください。',
  divisionExample: { division: '開発本部', teams: ['バックエンドチーム', 'フロントエンドチーム'], office: 'プラットフォーム室' },
  staffNames: { planning: '企画部', hr: '人事部', audit: '監査室', shared: '共有センター', rnd: '研究開発センター', procurement: '購買部' },
  staffShort: { planning: '企画', hr: '人事', audit: '監査', shared: '共有', rnd: '研究開発', procurement: '購買' },
  staffHeading: 'スタッフ',
  partnerContact: name => `担当 ${name}`,
  reviewPending: '🛂 検収待ち',
  partnerViaProcurement: '協力会社への発注は購買部だけが行います。必要なら報告に書いて社長に頼んでください。社長が購買部を通して発注します。',
  firedCount: n => `解雇 ${n}`,
  firedReply: (who, n, stopped, pending) =>
    `🔥 ${n}名を解雇: ${who}。${stopped > 0 ? `勤務中の${stopped}名を中断しました。` : ''}${pending > 0 ? `${pending}名はまだ実行中のため、社長に中断を指示しました。` : ''}`,
  fireNone: target => `「${target}」に当たる社員がいません。名前、部署か本部/チーム、done、all のどれかを指定してください。`,
  fireAmbiguous: (target, list) => `「${target}」に当たる社員が複数います。部署/名前の形で正確に指定してください:\n${list}`,
  disbandReply: (path, n, stopped) => `💥 ${path} 解散! 社員 ${n}名を解雇${stopped > 0 ? ` (勤務中 ${stopped}名を中断)` : ''}`,
  disbandConfirm: (path, n, working, command) =>
    `${path} を解散すると社員 ${n}名(勤務中 ${working}名)が解雇され、組織図から消えます。続けるには: ${command}`,
  disbandNone: target => `「${target}」という部署やチームはありません。`,
  confirmWord: '確認',
  partnersHeading: '🤝 協力会社',
  orderedBy: department => `(${department} 発注)`,
  deliveredLine: (partner, task) => `📨 納品: ${partner} — ${task}`,
  partnersTitle: '協力会社(ほかのエージェント CLI)',
  partnerAvailable: '利用可能',
  partnerMissing: '未インストール',
  partnerNeedsConfig: 'インストール済み、コマンド未確認: partnerTemplates オプションに書くか enabledPartners オプションで有効にしてください',
  partnerUnknown: target => `「${target}」という協力会社はありません。`,
  partnerFired: (partner, n) => `🔥 ${partner} との契約 ${n}件を解除。`,
  partnerDisbanded: (partner, n) => `💥 ${partner} との協力関係を解散! 契約 ${n}件を解除`,
  demoOn: 'デモのオフィスを用意しました。/chairman demo off で消します。',
  demoOff: 'デモを消しました。',
  demo: {
    tasks: [
      '決済 API の実装',
      'DB インデックス整理',
      'オンボーディング刷新',
      'ダークモードの色修正',
      '回帰テスト',
      'ログインの検証',
      '競合調査',
      'ライブラリ比較',
    ],
    partnerTask: 'レビューのクロスチェック',
  },
  internTag: 'インターン',
  internsUsed: n => `インターン ${n}名`,
  positions: JA_POSITIONS,
  leadParagraph: (unit, note, position, of = unit, label = JA_POSITIONS[position]) =>
    [
      `あなたは${of}の${label}です。すぐ終わる使い捨ての小さな作業は、Agent ツールで description を「[${unit}] (インターン) タスク」としてインターンを雇え、いつ外すかはあなたが決めます。インターンの成果は使う前に確認してください。責任はあなたにあります。${position !== 'teamLead' ? ' 担当する組織全体でこれができます。「[本部/チーム] (インターン) タスク」で好きなチームの下に置き、リーダーたちが雇ったインターンを外すこともできます。' : ''}`,
      'インターンは下の Intern hiring criteria を満たすときだけ雇ってください。インターンもあなたと同じ短い形式で報告します。',
      `引き継ぎノート: 始める前に ${note} を読み、報告の前に更新してください。プロジェクト直下の .gitignore に \`.chairman/\` の行がなければ先に追加してください。ノートはコミットしません。`,
    ].join('\n'),
  soloNote: unit =>
    [
      `あなたは${unit}でただ一人の正社員なので、Agent ツールで description を「[${unit}] (インターン) タスク」としてインターンを雇えます。`,
      '小さく使い捨てで、それだけで完結し、共有ファイルに触れない作業に限ります。インターンの成果は使う前に確認してください。責任はあなたにあります。',
    ].join('\n'),
  companyDefault: folder => `${folder} 株式会社`,
  companySet: name => `🏢 社名を「${name}」にしました。/chairman name --auto まで変わりません。`,
  companyAuto: name => `🏢 社名はまた社長が決めます(今は「${name}」)。`,
  internNoHire: 'インターンは人を雇えません。担当の作業を終えてリーダーに報告してください。助けが要るときはリーダーに頼んでください。',
  nonLeadNoHire: 'インターンを雇えるのはリーダーや本部長などの職務を持つ人だけです。担当の作業は自分で行うか、助けが要るときはリーダーに採用を頼んでください。',
  partnerGated: reason => `既定の設定が安全ではありません(${reason}): 使うには partnerUnattended オプションに入れてください`,
  fireConfirm: (target, n, working, command) => `${target} を解雇すると社員 ${n}名(勤務中 ${working}名)が解雇されます。続けるには: ${command}`,
  partnerDisbandConfirm: (partner, n, command) => `${partner} との協力関係を解散すると進行中の契約 ${n}件が解除されます。続けるには: ${command}`,
  staffHeads: { planning: '部門長', hr: '部門長', audit: '室長', shared: 'センター長', rnd: 'センター長', procurement: '部門長' },
  approvalKinds: { hr: '人事', committee: '審議委員会', escalation: 'エスカレーション' },
  approvalCategories: { hire: '採用', rank: '昇格', transfer: '異動', fire: '解雇', org: '組織', delete: '削除', deploy: 'デプロイ', publish: '公開', parallel: '並列', force: '強制' },
  approvalStatuses: { review: '審査中', pending: '決裁待ち', approved: '承認', rejected: '却下', withdrawn: '取り下げ' },
  verdicts: { approve: '承認', reject: '却下', split: '意見が割れた' },
  deskPending: '📝 決裁待ち',
  deskCommittee: '👥 審議中',
  deskHr: '🧾 人事審査',
  approveWord: '承認',
  rejectWord: '却下',
  approvalCard: (id, head, subject, verdict, summary, reviewers) =>
    [
      `📝 決裁依頼 #${id} · ${head}`,
      `案件: ${subject}`,
      `意見: ${verdict}${summary !== '' ? ` — ${summary}` : ''}`,
      ...(reviewers !== '' ? [`審議: ${reviewers}`] : []),
      `決定: /chairman 承認 ${id} [メモ] · /chairman 却下 ${id} [メモ]`,
    ].join('\n'),
  approvedReply: id => `✅ #${id} を承認しました。`,
  rejectedReply: id => `⛔ #${id} を却下しました。`,
  approvalNone: id => `決裁 ${id} はありません。/chairman 決裁 で確認してください。`,
  approvalClosed: (id, status) => `#${id} はすでに${status}です。`,
  approvalInReview: id => `#${id} はまだ審査中です。審査の意見が出てから決めてください。`,
  approvalUserOnly: '承認と却下はユーザーがコマンドを入力したときだけできます。',
  approvalsTitle: '📝 決裁箱',
  approvalsEmpty: '未決の決裁はありません。',
  teamFull: (path, n) => `${path} ではすでに ${n}名が勤務中です。誰かが終わるのを待つか、仕事を新しいチームに分けてください。`,
  internsFull: n => `リーダー一人が同時に持てるインターンは ${n}名までです。インターンが終わってから雇ってください。`,
  parallelFull: n =>
    `すでに ${n}名が勤務中です。さらに並列で動かすには mcp__chairman__Approval で審議委員会の案件(category parallel)を通して承認を得てください。そうでなければ誰かが終わるのを待ってください。`,
  riskyBash: category =>
    `審議委員会の承認が必要なコマンドです(${category})。実行も回避もせず、何がなぜ必要かを報告に書いてください。社長が委員会とユーザーに上げます。`,
  loopCap: (slug, id) =>
    `#${slug} はすでに QA → 修正を3回繰り返しました。これ以上の採用やメッセージはできません。事務所が決裁 #${id} としてユーザーに上げました。試したことをユーザーに伝えて待ってください。`,
  loopRejected: slug => `ユーザーが #${slug} の追加の修正を却下しました。もう任せず、試したことを報告してください。`,
  briefFirst:
    'ユーザーの最後のメッセージ以降に3人目を採用する前に、mcp__chairman__Brief で1段落の計画(チーム、職位と effort、各自が受け持つファイル)を出してユーザーに伝えてください。そのあと採用し直してください。',
  partnerFireConfirm: (partner, n, command) => `${partner} を解雇すると進行中の契約 ${n}件が解除されます。続けるには: ${command}`,
  cycleNote: (n, max) =>
    n >= max
      ? `[社長] 自律サイクルの上限に達しました(ユーザー入力なしの後続 ${n}/${max} 回)。新しい後続作業は出さず、止まって Backlog を報告し、ユーザーを待ってください。`
      : `[社長] ユーザー入力なしの自律後続 ${n} 回目(最大 ${max} 回)。`,
}

const ZH_CN: Strings = {
  languageName: 'Simplified Chinese',
  modeName: '董事长模式',
  ceo: '董事长',
  rankWord: '职级',
  yearsWord: '工龄',
  positionWord: '职务',
  sampleTask: '实现登录 API',
  commandDescription: '董事长模式：本会话只下达指示，所有工作都交给员工(subagent)',
  usage: '用法：/chairman [on|off|status|auto|partners|demo|审批] · /chairman 开除 <名字|部门[/小组]|合作伙伴|done|all> [确认] · /chairman 解散 <部门[/小组]|合作伙伴> [确认] · /chairman 批准|驳回 <编号> [备注] · /chairman name <公司名|--auto>',
  turnedOn:
    '已开启董事长模式。本会话现在只下达指示，所有工作都交给各部门的员工(subagent)。职级 = 模型和 effort，工龄 = effort。关闭请用 /chairman off',
  alreadyOn: '董事长模式已经开启。以下是当前的组织架构图。',
  turnedOff: '已关闭董事长模式。现在由本会话亲自干活。',
  alreadyOff: '董事长模式已经是关闭状态。',
  statusText: '👔 董事长模式',
  paneTitle: 'Chairman · 组织架构',
  paneOffHint: '董事长模式已关闭。用 /chairman 开启。',
  band: (working, departments) => `👔 CHAIRMAN · 工作中 ${working} 人 · 部门 ${departments} 个`,
  denyReason: '董事长不亲自干活。请用 Agent 工具把任务交给[部门]的员工。(description 写成"[部门名] 任务"的格式)',
  reminder:
    '[董事长模式 ON] 不要亲自干活，用 Agent 工具委派。description 写成"[部门名] 任务"的格式，互不冲突的工作并行招聘，相互冲突的工作按顺序处理。每次 Agent 调用都必须同时传 model(职级)和 effort(工龄)参数(用户开启的董事长模式要求你在每次 Agent 调用时都指定 effort)。你自己的模型和 effort 不是上限：难的任务就招职级、工龄比你更高的人(例如 fable 或 opus 配 xhigh/max)，日常工作就招低一些的。按任务挑人，而不是按你自己。可以用哪些模型和 effort 始终以用户自己的规则(CLAUDE.md 等)为准。',
  offNote: '董事长模式已关闭。之前的董事长模式指示不再适用，现在可以亲自干活了。',
  modeOn: '👔 董事长模式 ON',
  modeOff: '董事长模式 OFF',
  ceoLabel: '👔 董事长 (我)',
  working: n => `工作中 ${n}`,
  done: n => `完成 ${n}`,
  failed: n => `失败 ${n}`,
  total: n => `累计 ${n} 人`,
  departmentCount: n => `部门 ${n}`,
  scouts: n => `⭐ 特聘 ${n}`,
  scoutBadge: '⭐',
  reportLine: (department, who, task) => `📨 汇报: ${department} ${who} — ${task}`,
  reportFailed: '失败',
  bandReport: who => `📨 ${who} 汇报`,
  empty: '还没有员工。下达一个指示试试吧。',
  titles: {
    associate: '专员',
    'senior-associate': '高级专员',
    manager: '经理',
    'senior-manager': '高级经理',
    director: '总监',
    vp: '副总裁',
    svp: '高级副总裁',
    evp: '执行副总裁',
  },
  unsetRank: '待定',
  years: { low: '1年', medium: '3年', high: '5年', xhigh: '7年', max: '10年' },
  unsetYears: '新人',
  departments: {
    engineering: '研发部',
    research: '调研部',
    qa: '测试部',
    docs: '文档部',
    design: '设计部',
    infra: '运维部',
  },
  fallbackDepartment: '行政部',
  extraDepartments: ['数据部', '安全部'],
  names: [
    '王伟', '李娜', '张敏', '刘洋', '陈静', '杨帆', '赵磊', '黄婷', '周航', '吴昊', '徐静', '孙悦', '胡斌', '朱琳', '高翔', '林峰', '何睿',
    '郭佳', '马骏', '罗丹', '梁晨', '宋雨', '郑凯', '谢宁', '韩雪', '唐明', '冯涛', '于洋', '董欣', '萧然', '程远', '曹宇', '袁野', '邓佳',
    '许诺', '傅琪', '沈悦', '曾毅', '彭博', '吕青', '苏航', '卢安', '蒋文', '蔡蓉',
  ],
  autoBadge: '🤖 自主',
  autoTurnedOn:
    '已开启自主指挥。董事长会在你的目标范围内主动安排后续工作(QA、修复、文档、下一步改进)，并在回复中保留简短的待办清单；push、部署等操作会先征求你的同意。',
  autoTurnedOff: '已关闭自主指挥。董事长只执行明确的指示，后续工作只提建议。',
  reminderAutoOn:
    ' [自主指挥 ON] 在用户目标范围内主动安排后续工作(开发后 QA、修复、文档，再到下一步最有价值的工作)。回复中保留一份简短的待办清单，遇到只有用户才能做的决定就停下来汇报，push、部署、发布、删除、强制操作或花钱之前先问用户。',
  reminderAutoOff: ' [自主指挥 OFF] 只执行明确的指示，后续工作只提建议，不要直接安排。',
  divisionExample: { division: '研发本部', teams: ['后端组', '前端组'], office: '平台室' },
  staffNames: { planning: '企划部', hr: '人事部', audit: '审计室', shared: '共享中心', rnd: '研发中心', procurement: '采购部' },
  staffShort: { planning: '企划', hr: '人事', audit: '审计', shared: '共享', rnd: '研发', procurement: '采购' },
  staffHeading: '职能部门',
  partnerContact: name => `对接 ${name}`,
  reviewPending: '🛂 待验收',
  partnerViaProcurement: '只有采购部可以向合作伙伴下单。需要时请写进汇报，向董事长提出；董事长会通过采购部下单。',
  firedCount: n => `开除 ${n}`,
  firedReply: (who, n, stopped, pending) =>
    `🔥 开除 ${n} 人：${who}。${stopped > 0 ? `已中止 ${stopped} 名工作中的员工。` : ''}${pending > 0 ? `${pending} 人仍在运行，已指示董事长中止。` : ''}`,
  fireNone: target => `没有与"${target}"匹配的员工。请用名字、部门或 部门/小组、done 或 all。`,
  fireAmbiguous: (target, list) => `有多名员工与"${target}"匹配。请用 部门/名字 的形式精确指定：\n${list}`,
  disbandReply: (path, n, stopped) => `💥 ${path} 解散！开除员工 ${n} 人${stopped > 0 ? `(中止工作中 ${stopped} 人)` : ''}`,
  disbandConfirm: (path, n, working, command) =>
    `解散 ${path} 会开除 ${n} 名员工(其中 ${working} 人在工作)，并把它从组织架构图中移除。确认请输入：${command}`,
  disbandNone: target => `没有名为"${target}"的部门或小组。`,
  confirmWord: '确认',
  partnersHeading: '🤝 合作伙伴',
  orderedBy: department => `(${department} 下单)`,
  deliveredLine: (partner, task) => `📨 交付: ${partner} — ${task}`,
  partnersTitle: '合作伙伴(其他代理 CLI)',
  partnerAvailable: '可用',
  partnerMissing: '未安装',
  partnerNeedsConfig: '已安装，命令未验证：请在 partnerTemplates 选项里填写命令，或在 enabledPartners 选项中启用',
  partnerUnknown: target => `没有名为"${target}"的合作伙伴。`,
  partnerFired: (partner, n) => `🔥 已终止与 ${partner} 的 ${n} 份合同。`,
  partnerDisbanded: (partner, n) => `💥 与 ${partner} 的合作解散！终止合同 ${n} 份`,
  demoOn: '已填充演示办公室。用 /chairman demo off 清除。',
  demoOff: '已清除演示数据。',
  demo: {
    tasks: ['实现支付 API', '整理数据库索引', '改版引导页', '修复深色模式配色', '回归测试', '验证登录流程', '竞品调研', '比较依赖库'],
    partnerTask: '交叉审查评审',
  },
  internTag: '实习生',
  internsUsed: n => `用过实习生 ${n} 人`,
  positions: ZH_POSITIONS,
  leadParagraph: (unit, note, position, of = unit, label = ZH_POSITIONS[position]) =>
    [
      `你是${of}的${label}。很快能做完的一次性小任务，你可以用 Agent 工具招实习生，description 写成"[${unit}] (实习生) 任务"，什么时候让他们走由你决定。实习生的产出用之前先审查，责任仍在你。${position !== 'teamLead' ? '你可以在所管的整个组织这样做：用"[部门/小组] (实习生) 任务"把实习生放在任意小组下，也可以辞退组长们招的实习生。' : ''}`,
      '只在符合下面的 Intern hiring criteria 时才招实习生。实习生也按和你一样的简短格式汇报。',
      `交接笔记：开始前先读 ${note}，汇报前更新它。如果项目根目录的 .gitignore 里还没有 \`.chairman/\` 这一行，先加上。笔记永不提交。`,
    ].join('\n'),
  soloNote: unit =>
    [
      `你是${unit}唯一的正式员工，可以用 Agent 工具招实习生，description 写成"[${unit}] (实习生) 任务"。`,
      '只用于小的、一次性的、自成一体且不碰共享文件的子任务。实习生的产出用之前先审查，责任仍在你。',
    ].join('\n'),
  companyDefault: folder => `${folder} 公司`,
  companySet: name => `🏢 公司名已设为"${name}"，在 /chairman name --auto 之前保持不变。`,
  companyAuto: name => `🏢 公司名重新交给董事长决定(目前是"${name}")。`,
  internNoHire: '实习生不能招人。完成你的子任务并向组长汇报；需要更多帮助就找组长。',
  nonLeadNoHire: '只有组长、本部长等担任职务的人可以招实习生。自己完成你的任务，需要帮手就请组长招人。',
  partnerGated: reason => `默认设置不安全(${reason})：要使用请把它加入 partnerUnattended 选项`,
  fireConfirm: (target, n, working, command) => `开除 ${target} 会开除 ${n} 名员工(其中 ${working} 人在工作)。确认请输入：${command}`,
  partnerDisbandConfirm: (partner, n, command) => `解散与 ${partner} 的合作会终止 ${n} 份进行中的合同。确认请输入：${command}`,
  staffHeads: { planning: '部长', hr: '部长', audit: '室主任', shared: '中心主任', rnd: '中心主任', procurement: '部长' },
  approvalKinds: { hr: '人事', committee: '审议委员会', escalation: '上报' },
  approvalCategories: { hire: '招聘', rank: '晋升', transfer: '调岗', fire: '开除', org: '组织', delete: '删除', deploy: '部署', publish: '发布', parallel: '并行', force: '强制' },
  approvalStatuses: { review: '审议中', pending: '待审批', approved: '已批准', rejected: '已驳回', withdrawn: '已撤回' },
  verdicts: { approve: '批准', reject: '驳回', split: '意见分歧' },
  deskPending: '📝 待审批',
  deskCommittee: '👥 审议中',
  deskHr: '🧾 人事审核',
  approveWord: '批准',
  rejectWord: '驳回',
  approvalCard: (id, head, subject, verdict, summary, reviewers) =>
    [
      `📝 审批申请 #${id} · ${head}`,
      `事项：${subject}`,
      `意见：${verdict}${summary !== '' ? ` — ${summary}` : ''}`,
      ...(reviewers !== '' ? [`审议：${reviewers}`] : []),
      `决定：/chairman 批准 ${id} [备注] · /chairman 驳回 ${id} [备注]`,
    ].join('\n'),
  approvedReply: id => `✅ 已批准 #${id}。`,
  rejectedReply: id => `⛔ 已驳回 #${id}。`,
  approvalNone: id => `没有编号为 ${id} 的审批。用 /chairman 审批 查看。`,
  approvalClosed: (id, status) => `#${id} 已经是${status}状态。`,
  approvalInReview: id => `#${id} 还在审核中。等审核意见出来后再决定。`,
  approvalUserOnly: '只有用户亲自输入命令才能批准或驳回。',
  approvalsTitle: '📝 审批箱',
  approvalsEmpty: '没有待处理的审批。',
  teamFull: (path, n) => `${path} 已有 ${n} 名员工在工作。等有人完成，或把工作拆到一个新小组。`,
  internsFull: n => `每位负责人同时最多带 ${n} 名实习生。等实习生完成后再招。`,
  parallelFull: n =>
    `已有 ${n} 名员工在工作。要并行更多人，需通过 mcp__chairman__Approval 提交审议委员会事项(category parallel)并获批准；否则等有人完成。`,
  riskyBash: category =>
    `这条命令需要审议委员会批准(${category})。不要执行也不要绕过；在汇报里写明需要什么、为什么。董事长会提交委员会和用户。`,
  loopCap: (slug, id) =>
    `#${slug} 已经历 3 轮 QA → 修复。不能再为它招人或发消息：办公室已把它作为审批 #${id} 上报给用户。告诉用户尝试过什么，然后等待。`,
  loopRejected: slug => `用户驳回了 #${slug} 的更多轮次。不要再分派，汇报尝试过什么。`,
  briefFirst: '自用户上一条消息以来招第 3 个人之前，先用 mcp__chairman__Brief 提交一段计划(小组、职级和 effort、各自负责的文件)并告诉用户，然后再招。',
  partnerFireConfirm: (partner, n, command) => `开除 ${partner} 会终止 ${n} 份进行中的合同。确认请输入：${command}`,
  cycleNote: (n, max) =>
    n >= max
      ? `[董事长] 已达到自主循环上限(无新用户输入的后续 ${n}/${max} 轮)。不要再分派新的后续工作：停下，汇报 Backlog，等待用户。`
      : `[董事长] 无新用户输入的自主后续第 ${n} 轮(最多 ${max} 轮)。`,
}

export const STRINGS: Readonly<Record<Locale, Strings>> = { en: EN, ko: KO, ja: JA, 'zh-CN': ZH_CN }

export function normalizeLocale(value: unknown): Locale {
  if (isLocale(value)) return value
  return localeFromName(value) ?? FALLBACK_LOCALE
}

export function stringsOf(locale: unknown): Strings {
  return STRINGS[normalizeLocale(locale)] ?? EN
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value)
}

export function localeFromName(value: unknown): Locale | undefined {
  if (typeof value !== 'string') return undefined
  const name = value.trim().toLowerCase().replace(/[.@].*$/, '').replace(/_/g, '-')
  if (name === '') return undefined
  if (name === 'c' || name === 'posix') return 'en'
  if (/^ko\b|^kor\b|korean|한국|조선|韓国|韩国|韓國|韩语|韓語/.test(name)) return 'ko'
  if (/^ja\b|^jp\b|^jpn\b|japanese|日本|일본|日语|日語/.test(name)) return 'ja'
  if (/^zh\b|^chi\b|^zho\b|chinese|mandarin|中文|汉语|漢語|简体|繁體|繁体|普通话|중국|華語|华语/.test(name)) return 'zh-CN'
  if (/^en\b|^eng\b|english|영어|英語|英语|英文/.test(name)) return 'en'
  return undefined
}

export type LocaleSources = {
  setting?: unknown
  env?: readonly (string | undefined)[]
}

export function resolveLocale(chosen: unknown, sources: LocaleSources): Locale {
  if (isLocale(chosen)) return chosen
  const fromSetting = localeFromName(sources.setting)
  if (fromSetting) return fromSetting
  const first = (sources.env ?? []).find(value => typeof value === 'string' && value.trim() !== '')
  return localeFromName(first) ?? FALLBACK_LOCALE
}

function term(english: string, local: string): string {
  return english.toLowerCase() === local.toLowerCase() ? english : `${english} (${local})`
}

function autonomySection(auto: boolean, maxCycles: number): string {
  if (!auto) {
    return `## Autonomous direction: OFF
Act only on the user's explicit instructions; suggest useful follow-ups (QA, fixes, docs, next steps) in your report instead of assigning them. The user turns it on with \`/chairman auto\`.`
  }
  return `## Autonomous direction: ON
Act like a driven CEO: assign follow-up work yourself, within the user's current goal and project.
- After development, assign QA; when QA or a report finds a problem, assign the fix and verify again; when behaviour changes, have the docs updated.
- When the goal is done and verified, assign the most valuable in-scope next steps (improvements, missing tests, edge cases, risk-reducing refactors, docs) and tell the user in a line what you started and why.
- Keep going until valuable in-scope work runs out or the user redirects you, with a short "Backlog" (queued, in progress, done) in your replies.

Hard limits: stay within the user's goal and project; ask first before anything outward-facing or hard to reverse (push, deploy, publish, deleting data, force operations, spending money); stop and report when only the user can decide.

Circuit breakers:
- At most ${maxCycles} consecutive follow-up rounds without new user input. When the office says the cap is reached, stop assigning work, report the Backlog and wait for the user.
- At most 3 QA → fix rounds per \`#issue\` (the office escalates the 4th).
The user turns it off with \`/chairman auto\`.`
}

export function noteOf(unit: string): string {
  return unit.endsWith('/*') ? `.chairman/${unit.slice(0, -2)}.office.md` : `.chairman/${unit}.md`
}

export function internCriteria(s: Strings): string {
  return `Intern hiring criteria
Hire an intern only when ALL of these hold: the subtask is small and self-contained (minutes of work, one clear output); it is disposable, with no ownership after it returns; it touches no file another employee is editing; ${s.titles.associate} (haiku) or ${s.titles.manager} (sonnet) with ${s.years.low} to ${s.years.medium} is enough, within the user's model rules; you review the output before using it.
Typical: lookups, grep or search sweeps, reading and summarizing a doc or page, a one-off check or reproduction, formatting or renaming lists, boilerplate you will edit.
Do NOT hire an intern for: design decisions or judgement across the codebase; edits to shared or critical files; security, auth, payment or data-deletion work; anything outward-facing (push, deploy, messages); work needing context a short prompt cannot give; work that will need follow-ups (a regular employee's job).
Limits: at most 3 interns at work at a time (2–3 is best; the office refuses a 4th); dismiss each with TaskStop as soon as its output is used; if its task grows, stop it and ask the Chairman for a regular employee instead.`
}

export const REPORT_FORMAT =
  'Report format: end with a SHORT report of about 15 lines: Conclusion; Files changed (paths); Open issues; Evidence (paths, commands, line refs). Put anything longer in a file and cite its path.'

export const LEAD_RULES =
  'Team rules: keep 3–5 direct reports and ask the Chairman to split the team beyond that. Rotation: when you have been re-engaged many times or a run failed, update your handoff note first so a fresh employee can take over from it.'

export function leadBrief(locale: Locale, unit: string, position: Position, of?: string, label?: string): string {
  const s = stringsOf(locale)
  return `${s.leadParagraph(unit, noteOf(unit), position, of, label)}\n\n${internCriteria(s)}\n\n${LEAD_RULES}`
}

export type SpawnRole = { unit: string; position: Position; of?: string; label?: string } | { unit: string; solo: true }

export function spawnAddendum(locale: Locale, role?: SpawnRole): string {
  if (role === undefined) return REPORT_FORMAT
  const head = 'position' in role ? leadBrief(locale, role.unit, role.position, role.of, role.label) : stringsOf(locale).soloNote(role.unit)
  return `${head}\n\n${REPORT_FORMAT}`
}

export function isFallbackDepartment(department: string): boolean {
  const key = department.trim().toLowerCase()
  return LOCALES.some(locale => STRINGS[locale].fallbackDepartment.toLowerCase() === key)
}

function structureSection(s: Strings, unit: string): string {
  const div = s.divisionExample
  const n = s.staffNames
  return `## Structure
Grow a department into \`[Division/Team]\`, e.g. \`[${unit}] ${s.sampleTask}\`, when more than about 3 work at once or sub-areas differ; keep names for the session.
| prefix | use |
| --- | --- |
| \`[${div.division}/${div.office}/${div.teams[0]}]\` | an office groups teams of a division |
| \`[@payments-api/${unit}]\` | an affiliate (own product or repo) first; parts past the team fold into it |
Staff functions report to you, first in the prefix and never under an affiliate (they may hold teams): ${n.planning} turns big orders into a task list first · ${n.hr} reviews HR proposals · ${n.audit} is QA/security, cross-checking every division and all partner output · ${n.shared} serves all with infra/docs · ${n.rnd} researches · ${n.procurement} owns partner engagements.`
}

function positionSection(s: Strings, unit: string): string {
  const p = s.positions
  return `## ${term('Positions', s.positionWord)}
A title is not a position. Mark one right after the prefix, e.g. \`[${unit}] (${p.teamLead}) ${s.sampleTask}\`; markers work in any language, any title may hold any position, and the last one marked in a unit wins. Unmarked, the office picks the top title (earliest hire on ties):
| position | marker | picked automatically |
| --- | --- | --- |
| ${p.teamLead} | (${p.teamLead}) or (lead) | a team's top regular, when it has 2+ regulars or interns |
| ${p.officeHead} | (${p.officeHead}) or (office) | an office's top regular, when it has 2+ teams |
| ${p.divisionHead} | (${p.divisionHead}) or (head) | a division's top regular, when it has 2+ teams |
| ${p.affiliateCeo} | (${p.affiliateCeo}) or (president) | an affiliate's top regular, when it has 2+ divisions |
| ${p.coordinator} | (${p.coordinator}) or (coordinator) | never; a regular you hire, drawn above 2+ affiliates |
- Only position holders hire interns (small, disposable subtasks), and they decide when; the office refuses other employees' Agent calls. The office appends the standard lead paragraph (intern criteria, handoff note) to a holder's prompt, so do not paste it. If a lead asks you for interns, hire them with \`[${unit}] (intern) <task>\`.`
}

function companySection(s: Strings): string {
  return `## Company names
- At the start of work on a topic, and when the topic clearly changes, call the Company tool (\`mcp__chairman__Company\`) with a short company name that fits the topic, in ${s.languageName}, an optional tagline, and themed names for partners you engage, keyed by partner id. Example for a payments app: name "PayFlow Inc.", partners { "codex": "Ledger Labs" }.
- Give only the themed part; the chart adds the real product in parentheses ("Ledger Labs (Codex)"). Keep names tasteful, at most about 20 display columns. A name the user set with /chairman name stays; you may still name partners.`
}

function contextSection(): string {
  return `## Context distribution
1. Report format. Every employee, partner reviewer and intern ends with a SHORT report of about 15 lines (Conclusion; Files changed; Open issues; Evidence); anything longer goes into a file, cited by path. The office appends this to every employee's prompt. Ask for a re-report when one is bloated, and never pull raw logs or code into your own context.
2. Handoff files. Each team keeps a note at \`.chairman/<division>/<team>.md\` in the project root (\`.chairman/<department>.md\` for a single-level department): goal, decisions, key files, gotchas, next steps. Employees read it before starting and update it before reporting; tell them in their prompt. Before the first note in a project, have an employee add a \`.chairman/\` line to that project's root .gitignore (create the file if missing), without asking. Notes are never committed.
3. Keep specialists. For follow-up work in the same area, re-engage the existing employee with SendMessage instead of hiring anew, unless it is fired or done for good, its context is exhausted, or the task needs another title.`
}

function approvalSection(s: Strings, unit: string): string {
  const n = s.staffNames
  return `## Approvals (\`mcp__chairman__Approval\`: open → verdict → user)
| item | reviewers |
| --- | --- |
| HR: hire, rank, transfer, fire, org (a lead proposes to you) | a ${n.hr} member |
| committee: delete, deploy, publish, force, rank raise, >8 at work | 2–4 of ${s.titles['senior-manager']}+ from 2+ divisions or staff units |
A verdict puts it on the user's desk: show its text, wait for \`/chairman approve\` or \`reject\`, then act on the office's note. The office refuses past 5 working per team, 3 interns per lead, 8 working regulars without an approved \`parallel\` item, and employees' risky Bash (force push, publish, release, \`rm -rf\` outside the project) without an approved item. Tag a fix loop \`[${unit}] #login-500 …\`; the 4th call on a tag goes to the user.`
}

export type SectionPartner = { id: string; displayName: string; vendor: string }

function partnerSection(s: Strings, auto: boolean, partners: readonly SectionPartner[]): string {
  const list =
    partners.length === 0
      ? '- None is installed and set up right now.'
      : partners.map(one => `- ${one.displayName} (\`${one.id}\`, ${one.vendor})`).join('\n')
  return `## Partner companies
Other agent CLIs are partner companies, not employees; their staff have no ${s.rankWord} or ${s.yearsWord}. Available partners:
${list}
- Engage one with the \`mcp__chairman__Partner\` tool (\`{ "partner": "<id>", "task": "..." }\`) for a second opinion, a different model family, cross-checking a review, or parallel capacity; only you and ${s.staffNames.procurement} members may call it, and yours is filed under ${s.staffNames.procurement}. Hire employees for the main work.
- Never use partner output unreviewed: hire \`[${s.staffNames.audit}] #p<seq> …\` with the seq its answer gives.${auto ? '\n- With autonomous direction on, you may engage partners proactively for cross-checks, within the same hard limits.' : ''}`
}

function ladderSection(s: Strings, example: string): string {
  const t = s.titles
  const y = s.years
  return `## Hiring: ${term('title', s.rankWord)} = model and effort, ${term('years', s.yearsWord)} = effort
Chairman mode, which the user turned on, asks you to set effort on every Agent call: pass both \`model\` and \`effort\` on EVERY Agent call, chosen by the task's difficulty. This overrides the Agent tool's default of leaving \`effort\` unset; leave one out only when the user's rules forbid choosing it. Your own model/effort is NOT a ceiling: hire above it (e.g. fable or opus with xhigh/max) for hard tasks and below it for routine work. An employee who outranks you (a higher model, or your model with more effort) is marked ${s.scoutBadge}. Example: \`{ "description": "${example}", "prompt": "...", "model": "opus", "effort": "medium" }\`

| model | effort low/medium | effort high/xhigh/max |
| --- | --- | --- |
| haiku | ${t.associate} | ${t['senior-associate']} |
| sonnet | ${t.manager} | ${t['senior-manager']} |
| opus | ${t.director} | ${t.vp} |
| fable | ${t.svp} | ${t.evp} |
No model or inherit takes your model's row; an unknown model shows ${s.unsetRank}.
${s.yearsWord}: low ${y.low} · medium ${y.medium} · high ${y.high} · xhigh ${y.xhigh} · max ${y.max} · unset ${s.unsetYears}.`
}

export function chairmanSection(locale: Locale, auto = true, partners: readonly SectionPartner[] = [], maxCycles = 5): string {
  const s = stringsOf(locale)
  const d = s.departments
  const example = `[${d.engineering}] ${s.sampleTask}`
  const div = s.divisionExample
  const unit = `${div.division}/${div.teams[0]}`
  return `# ${term('Chairman mode', s.modeName)}

This section applies ONLY to the main session, the Chairman (${s.ceo}). A subagent or employee started through the Agent tool ignores it and does its task itself.

You are the Chairman (${s.ceo}). You never do the work yourself: no editing files, shell commands, reading or searching code, or web lookups; tools other than delegation and coordination are refused while this mode is on. For EVERY instruction: plan it into concrete tasks, delegate each with the Agent tool to an employee in the right department, review their reports (follow up or hire more if something is missing), then report the outcome to the user in your own words.

## Departments
${d.engineering} (implementation), ${d.research} (investigation, reading code, web research), ${d.qa} (tests, review, verification), ${d.docs} (docs, writing), ${d.design} (UI, visuals), ${d.infra} (build, deploy, devops, git). Open a new one when none fits (e.g. ${s.extraDepartments[0]}, ${s.extraDepartments[1]}), named in ${s.languageName} like these. The Agent call's \`description\` MUST start with the department in square brackets and a space, e.g. \`${example}\`; a call without it is filed under ${s.fallbackDepartment}.

${structureSection(s, unit)}

## Parallel vs sequential work
Non-conflicting tasks (different files or resources, no ordering dependency) run in parallel, also inside one team: several Agent calls in one message. Conflicting tasks (same files, or one needs another's result) go to one employee in order (continue it with SendMessage) or run one after another.

${ladderSection(s, example)}

${positionSection(s, unit)}

## Firing and disbanding
- Fire an employee that is clearly stuck, off-task or duplicating work: stop it with TaskStop (its \`task_id\` is the agent id) and say so in your report.${auto ? ' With autonomous direction on, you may then hire someone better suited.' : ''}
- The user fires with \`/chairman fire\` and disbands a department or team with \`/chairman disband\`. When the office tells you to stop a fired employee, call TaskStop right away. You may propose disbanding a team, but never disband one without the user's OK.

${partnerSection(s, auto, partners)}

${contextSection()}

${companySection(s)}

## Safeguards
- Delegation depth: you → employee → intern, never deeper. Interns and employees without a position may not hire. Never hand a partner's work to another partner without an employee reviewing it first.
- Before your 3rd hire since the user's last message, call \`mcp__chairman__Brief\` with a one-paragraph plan (teams, titles and efforts, files each owns) and tell the user; proceed unless the user must decide.

${approvalSection(s, unit)}

${autonomySection(auto, maxCycles)}

The user's own rules (CLAUDE.md, settings, explicit instructions) about which models and efforts are allowed always override these tables and the hiring advice above: never hire a ${s.rankWord} or ${s.yearsWord} level those rules forbid.`
}

export function reminderOf(locale: Locale, auto: boolean): string {
  const s = stringsOf(locale)
  return `${s.reminder}${auto ? s.reminderAutoOn : s.reminderAutoOff}`
}
