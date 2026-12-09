export type ChairmanStatus = 'working' | 'done' | 'failed' | 'fired'

export type ChairmanTitleKey = 'associate' | 'senior-associate' | 'manager' | 'senior-manager' | 'director' | 'vp' | 'svp' | 'evp'

export type ChairmanPosition = 'affiliateCeo' | 'divisionHead' | 'officeHead' | 'teamLead' | 'coordinator'

export type ChairmanEmployee = {
  id: string
  agentId?: string
  name?: string
  department: string
  affiliate?: string
  division?: string
  office?: string
  team?: string
  task: string
  model?: string
  effort?: string
  rank: string
  years: string
  titleKey?: ChairmanTitleKey
  position?: ChairmanPosition
  subagentType?: string
  isScout?: boolean
  tier?: 'regular' | 'intern'
  parentId?: string
  parentAgentId?: string
  isLead?: boolean
  isHead?: boolean
  reengaged?: number
  demo?: boolean
  status: ChairmanStatus
}

export type ChairmanEngagementStatus = 'contracted' | 'working' | 'delivered' | 'failed' | 'terminated'

export type ChairmanReview = 'pending' | 'done'

export type ChairmanEngagement = {
  id: string
  partner: string
  department?: string
  task: string
  model?: string
  status: ChairmanEngagementStatus
  contact?: string
  review?: ChairmanReview
  seq: number
  demo?: boolean
}

export type ChairmanReport = {
  id: string
  name?: string
  department: string
  task: string
  model?: string
  effort?: string
  titleKey?: ChairmanTitleKey
  partner?: string
  status: 'done' | 'failed'
  seq: number
  demo?: boolean
}

export type ChairmanCompany = {
  name?: string
  tagline?: string
  partners?: Readonly<Record<string, string>>
  byUser?: boolean
}

export type ChairmanOffice = {
  isOn: boolean
  isAuto?: boolean
  staff: readonly ChairmanEmployee[]
  hired: Readonly<Record<string, number>>
  fired?: Readonly<Record<string, number>>
  interns?: Readonly<Record<string, number>>
  reports?: readonly ChairmanReport[]
  engagements?: readonly ChairmanEngagement[]
  company?: string
  partnerNames?: Readonly<Record<string, string>>
  mainModel?: string
}

declare module 'claude-code' {
  interface PluginState {
    chairman: {
      isOn: boolean
      autoOn: boolean
      docksPane: boolean
      blink: boolean
      staff: Shaped<ChairmanEmployee[]>
      hired: Shaped<Record<string, number>>
      fired: Shaped<Record<string, number>>
      interns: Shaped<Record<string, number>>
      reports: Shaped<ChairmanReport[]>
      company: Shaped<ChairmanCompany>
      folder: string
      autoCycles: number
      engagements: Shaped<ChairmanEngagement[]>
      installedPartners: string[]
      sessionModel: string
      sessionEffort: string
    }
  }
}
