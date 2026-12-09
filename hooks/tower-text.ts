import type { Locale } from './i18n'

export type TowerText = {
  ceo: string
  autoLong: string
  autoShort: string
  modeOff: string
  hq: string
  floors: (n: number) => string
  folded: (n: number) => string
  working: (n: number) => string
  done: (n: number) => string
  failed: (n: number) => string
  interns: (n: number) => string
  reportsIn: (n: number) => string
  reportsShort: (n: number) => string
  desk: (n: number) => string
  lobby: string
  mailbox: string
  mailEmpty: string
  more: (n: number) => string
  moreUp: (n: number) => string
  moreDown: (n: number) => string
  offDuty: (n: number) => string
  boarding: string
  queued: (n: number) => string
  reported: string
  doneMark: string
  failedMark: string
  minutes: (n: number) => string
  took: (n: number) => string
  staffFloor: string
  intern: string
  help: string
  helpTeam: string
  helpMember: string
  back: string
  toDoor: string
  leaving: string
  arriving: string
  firedOut: string
  allOff: string
  partners: string
  contracts: (n: number) => string
  delivered: string
  partnerWorking: string
  partnerFailed: string
  headcount: (n: number) => string
  member: string
  workingFor: (elapsed: string) => string
  doneAfter: (elapsed: string) => string
  failedNow: string
  offNow: string
  noReport: string
  recent: string
  summary: string
  fullLog: string
  stop: string
  model: string
  effort: string
  noActions: string
  running: string
  denied: string
  error: string
  coordinator: string
}

const KO: TowerText = {
  ceo: '사장 (나)',
  autoLong: '🤖 자율 지시 ON',
  autoShort: '🤖 자율 ON',
  modeOff: '사장 모드 OFF',
  hq: '본사 빌딩',
  floors: n => `${n}층`,
  folded: n => `접힌 층 ${n}`,
  working: n => `근무중 ${n}`,
  done: n => `완료 ${n}`,
  failed: n => `실패 ${n}`,
  interns: n => `인턴 ${n}`,
  reportsIn: n => `📨 보고 ${n}건`,
  reportsShort: n => `📨 보고 ${n}`,
  desk: n => `📝 결재 ${n}`,
  lobby: '로비',
  mailbox: '우편함',
  mailEmpty: '비어 있음',
  more: n => `(외 ${n}건)`,
  moreUp: n => `▸ 위로 ${n}층 더`,
  moreDown: n => `▸ 아래로 ${n}층 더`,
  offDuty: n => `퇴근 ${n}`,
  boarding: '탑승',
  queued: n => `대기 ${n}번`,
  reported: '보고 올림',
  doneMark: '✓ 완료',
  failedMark: '실패',
  minutes: n => `${n}분`,
  took: n => `${n}분 걸림`,
  staffFloor: '스태프',
  intern: '인턴',
  help: '↑↓ 이동 · ⏎ 열기',
  helpTeam: '1-9 직원 열기 · ⏎ 선택 · b 뒤로',
  helpMember: '⏎ 선택 · ←→ 버튼 이동 · b 뒤로',
  back: '← 뒤로',
  toDoor: '>> 정문으로',
  leaving: '퇴근',
  arriving: '출근',
  firedOut: '해고',
  allOff: '모두 퇴근',
  partners: '🤝 협력사',
  contracts: n => `계약 ${n}`,
  delivered: '✓ 납품',
  partnerWorking: '● 작업 중',
  partnerFailed: '✗ 실패',
  headcount: n => `인원 ${n}`,
  member: '팀원',
  workingFor: elapsed => `● 근무중${elapsed === '' ? '' : ` · ${elapsed}`}`,
  doneAfter: elapsed => `✓ 완료${elapsed === '' ? '' : ` · ${elapsed}`}`,
  failedNow: '✗ 실패',
  offNow: '퇴근함',
  noReport: '아직 보고 전입니다. 끝나면 요약이 여기에 뜹니다.',
  recent: '최근 행동',
  summary: '보고 요약',
  fullLog: '전체 로그',
  stop: '중지',
  model: '모델',
  effort: '연차',
  noActions: '아직 기록된 행동이 없습니다.',
  running: '실행 중 …',
  denied: '거부',
  error: '오류',
  coordinator: '총괄',
}

const EN: TowerText = {
  ceo: 'CEO (me)',
  autoLong: '🤖 Autonomous ON',
  autoShort: '🤖 Auto ON',
  modeOff: 'Chairman mode OFF',
  hq: 'Head office',
  floors: n => `${n} floors`,
  folded: n => `${n} folded`,
  working: n => `working ${n}`,
  done: n => `done ${n}`,
  failed: n => `failed ${n}`,
  interns: n => `interns ${n}`,
  reportsIn: n => `📨 ${n} ${n === 1 ? 'report' : 'reports'}`,
  reportsShort: n => `📨 ${n}`,
  desk: n => `📝 ${n}`,
  lobby: 'Lobby',
  mailbox: 'Mailbox',
  mailEmpty: 'empty',
  more: n => `(+${n} more)`,
  moreUp: n => `▸ ${n} more floor${n === 1 ? '' : 's'} above`,
  moreDown: n => `▸ ${n} more floor${n === 1 ? '' : 's'} below`,
  offDuty: n => `off ${n}`,
  boarding: 'boarding',
  queued: n => `queue #${n}`,
  reported: 'reported',
  doneMark: '✓ done',
  failedMark: 'failed',
  minutes: n => `${n} min`,
  took: n => `took ${n} min`,
  staffFloor: 'Staff',
  intern: 'intern',
  help: '↑↓ move · ⏎ open',
  helpTeam: '1-9 open employee · ⏎ select · b back',
  helpMember: '⏎ select · ←→ move · b back',
  back: '← Back',
  toDoor: '>> to the door',
  leaving: 'off duty',
  arriving: 'back to work',
  firedOut: 'fired',
  allOff: 'all off duty',
  partners: '🤝 Partners',
  contracts: n => `${n} ${n === 1 ? 'contract' : 'contracts'}`,
  delivered: '✓ delivered',
  partnerWorking: '● working',
  partnerFailed: '✗ failed',
  headcount: n => `members ${n}`,
  member: 'member',
  workingFor: elapsed => `● working${elapsed === '' ? '' : ` · ${elapsed}`}`,
  doneAfter: elapsed => `✓ done${elapsed === '' ? '' : ` · ${elapsed}`}`,
  failedNow: '✗ failed',
  offNow: 'off duty',
  noReport: 'No report yet. A summary shows here when the work is done.',
  recent: 'Recent actions',
  summary: 'Report summary',
  fullLog: 'Full log',
  stop: 'Stop',
  model: 'Model',
  effort: 'Years',
  noActions: 'No actions recorded yet.',
  running: 'running …',
  denied: 'denied',
  error: 'error',
  coordinator: 'Coordinator',
}

const JA: TowerText = {
  ceo: '社長 (私)',
  autoLong: '🤖 自律指示 ON',
  autoShort: '🤖 自律 ON',
  modeOff: '社長モード OFF',
  hq: '本社ビル',
  floors: n => `${n}階建て`,
  folded: n => `折りたたみ ${n}`,
  working: n => `勤務中 ${n}`,
  done: n => `完了 ${n}`,
  failed: n => `失敗 ${n}`,
  interns: n => `インターン ${n}`,
  reportsIn: n => `📨 報告 ${n}件`,
  reportsShort: n => `📨 報告 ${n}`,
  desk: n => `📝 決裁 ${n}`,
  lobby: 'ロビー',
  mailbox: '郵便受け',
  mailEmpty: '空',
  more: n => `(他 ${n}件)`,
  moreUp: n => `▸ 上にあと ${n} 階`,
  moreDown: n => `▸ 下にあと ${n} 階`,
  offDuty: n => `退勤 ${n}`,
  boarding: '搭乗',
  queued: n => `待ち ${n}番`,
  reported: '報告済み',
  doneMark: '✓ 完了',
  failedMark: '失敗',
  minutes: n => `${n}分`,
  took: n => `${n}分かかった`,
  staffFloor: 'スタッフ',
  intern: 'インターン',
  help: '↑↓ 移動 · ⏎ 開く',
  helpTeam: '1-9 社員を開く · ⏎ 選択 · b 戻る',
  helpMember: '⏎ 選択 · ←→ ボタン移動 · b 戻る',
  back: '← 戻る',
  toDoor: '>> 正門へ',
  leaving: '退勤',
  arriving: '出勤',
  firedOut: '解雇',
  allOff: '全員退勤',
  partners: '🤝 協力会社',
  contracts: n => `契約 ${n}`,
  delivered: '✓ 納品',
  partnerWorking: '● 作業中',
  partnerFailed: '✗ 失敗',
  headcount: n => `人数 ${n}`,
  member: 'メンバー',
  workingFor: elapsed => `● 勤務中${elapsed === '' ? '' : ` · ${elapsed}`}`,
  doneAfter: elapsed => `✓ 完了${elapsed === '' ? '' : ` · ${elapsed}`}`,
  failedNow: '✗ 失敗',
  offNow: '退勤済み',
  noReport: 'まだ報告はありません。終わると要約がここに出ます。',
  recent: '最近の行動',
  summary: '報告の要約',
  fullLog: '全ログ',
  stop: '中止',
  model: 'モデル',
  effort: '年次',
  noActions: 'まだ記録された行動はありません。',
  running: '実行中 …',
  denied: '拒否',
  error: 'エラー',
  coordinator: '統括',
}

const ZH: TowerText = {
  ceo: '总裁 (我)',
  autoLong: '🤖 自主指挥 ON',
  autoShort: '🤖 自主 ON',
  modeOff: '总裁模式 OFF',
  hq: '总部大楼',
  floors: n => `${n} 层`,
  folded: n => `折叠 ${n} 层`,
  working: n => `工作中 ${n}`,
  done: n => `完成 ${n}`,
  failed: n => `失败 ${n}`,
  interns: n => `实习生 ${n}`,
  reportsIn: n => `📨 汇报 ${n} 条`,
  reportsShort: n => `📨 汇报 ${n}`,
  desk: n => `📝 审批 ${n}`,
  lobby: '大堂',
  mailbox: '信箱',
  mailEmpty: '空',
  more: n => `(另 ${n} 条)`,
  moreUp: n => `▸ 上方还有 ${n} 层`,
  moreDown: n => `▸ 下方还有 ${n} 层`,
  offDuty: n => `下班 ${n}`,
  boarding: '乘梯',
  queued: n => `排队第 ${n}`,
  reported: '已汇报',
  doneMark: '✓ 完成',
  failedMark: '失败',
  minutes: n => `${n} 分钟`,
  took: n => `用时 ${n} 分钟`,
  staffFloor: '职能部门',
  intern: '实习生',
  help: '↑↓ 移动 · ⏎ 打开',
  helpTeam: '1-9 打开员工 · ⏎ 选择 · b 返回',
  helpMember: '⏎ 选择 · ←→ 切换按钮 · b 返回',
  back: '← 返回',
  toDoor: '>> 去大门',
  leaving: '下班',
  arriving: '上班',
  firedOut: '被开除',
  allOff: '全部下班',
  partners: '🤝 合作伙伴',
  contracts: n => `合同 ${n}`,
  delivered: '✓ 已交付',
  partnerWorking: '● 工作中',
  partnerFailed: '✗ 失败',
  headcount: n => `人数 ${n}`,
  member: '组员',
  workingFor: elapsed => `● 工作中${elapsed === '' ? '' : ` · ${elapsed}`}`,
  doneAfter: elapsed => `✓ 完成${elapsed === '' ? '' : ` · ${elapsed}`}`,
  failedNow: '✗ 失败',
  offNow: '已下班',
  noReport: '还没有汇报。完成后摘要会显示在这里。',
  recent: '最近操作',
  summary: '汇报摘要',
  fullLog: '完整日志',
  stop: '停止',
  model: '模型',
  effort: '年资',
  noActions: '还没有记录的操作。',
  running: '运行中 …',
  denied: '拒绝',
  error: '错误',
  coordinator: '总协调',
}

const TEXTS: Readonly<Record<Locale, TowerText>> = { ko: KO, en: EN, ja: JA, 'zh-CN': ZH }

export function towerText(locale: Locale): TowerText {
  return TEXTS[locale]
}
