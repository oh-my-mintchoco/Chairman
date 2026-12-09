export const PARTNER_TOOL = 'mcp__chairman__Partner'
export const COMPANY_TOOL = 'mcp__chairman__Company'

export const ALLOWED_TOOLS: ReadonlySet<string> = new Set([
  'Agent',
  'Task',
  'SendMessage',
  'TaskStop',
  'TaskOutput',
  'TaskCreate',
  'TaskGet',
  'TaskList',
  'TaskUpdate',
  'AskUserQuestion',
  'TodoWrite',
  'ToolSearch',
  'ListAgents',
  'Workflow',
  'ScheduleWakeup',
  'Skill',
  'EnterPlanMode',
  'ExitPlanMode',
  'SendUserMessage',
  'PushNotification',
  PARTNER_TOOL,
  COMPANY_TOOL,
])
