export type ChairmanStatus = 'working' | 'done' | 'failed'

export type ChairmanEmployee = {
  id: string
  agentId?: string
  department: string
  task: string
  model?: string
  effort?: string
  rank: string
  years: string
  subagentType?: string
  status: ChairmanStatus
}

export type ChairmanOffice = {
  isOn: boolean
  staff: readonly ChairmanEmployee[]
  hired: Readonly<Record<string, number>>
}

declare module 'claude-code' {
  interface PluginState {
    chairman: {
      isOn: boolean
      docksPane: boolean
      staff: Shaped<ChairmanEmployee[]>
      hired: Shaped<Record<string, number>>
    }
  }
}
