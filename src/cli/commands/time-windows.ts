import { formatJson, parseArgs } from '../utils'
import { callCliApi, getCredentials, getServerUrl } from '../utils/auth'
import { getWorkplaceToken } from '../api/context'

function printHelp(): void {
  console.log(`
skedyul time-windows - Manage a workplace's time windows and the agents that follow them

Usage:
  skedyul time-windows <command> [options] --workplace <subdomain>

A window is weekly (business hours) or one-off (a holiday, a sale). It only says
when. What an agent does in it is set for each agent.

Workplace windows:
  list                      List windows and the agents that follow each
  create <name>             Create a window
  update <window>           Change a window. Reaches every agent that follows it
  archive <window>          Remove a window. Refused while an agent follows it

    --from, --to            One-off: first and last day, YYYY-MM-DD (--to defaults to --from)
    --hours                 One-off: hours on each day, e.g. 09:00-17:00, or "all-day" (default)
    --weekly                Weekly: e.g. "mon-fri 09:00-17:00, sat 09:00-12:00"
    --timezone              IANA timezone (create defaults to this computer's)
    --name                  New name (update)

An agent's windows (--agent, -a: handle, id or name):
  get                       Show them in order, and what the agent does in each
  attach <window>           Follow a window
  set <window>              Change what the agent does in a window
  set --outside             Change what it does outside all of its windows
  detach <window>           Stop following a window
  order <window> <window>…  Set which wins when several are on: the first. List them all

    --mode                  immediate (attach default), ack_and_schedule, schedule_only or ack_only
    --prompt                Extra instructions, or "default" for the agent's own
    --schedule-for          Weekly window that scheduled replies go out in, or "default"
    --approve-ack           yes or no: a person approves the acknowledgement
    --approve-reply         yes, no or "default": a person approves the scheduled reply

Every command:
  --workplace, -w           Workplace subdomain (required)
  --json                    Output as JSON

Examples:
  skedyul time-windows create "Christmas break" --from 2026-12-25 --to 2026-12-27 -w demo-clinic
  skedyul time-windows create "Business hours" --weekly "mon-fri 09:00-17:00" -w demo-clinic
  skedyul time-windows attach christmas_break -a sales --mode ack_and_schedule -w demo-clinic
  skedyul time-windows get -a sales -w demo-clinic
`)
}

const DAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
]

function dayIndex(text: string): number {
  const name = text.trim().toLowerCase()
  const index = name.length < 3 ? -1 : DAYS.findIndex((day) => day.startsWith(name))
  if (index < 0) throw new Error(`Unknown day: ${text}`)
  return index
}

function parseHours(text: string): { startTime: string; endTime: string } {
  const match = /^(\d{1,2}:\d{2})-(\d{1,2}:\d{2})$/.exec(text.trim())
  if (!match) throw new Error(`Hours must look like 09:00-17:00, not: ${text}`)
  return { startTime: match[1], endTime: match[2] }
}

/** "mon-fri 09:00-17:00, sat 09:00-12:00". A range can wrap: "sat-mon". */
export function parseWeekly(
  text: string,
): Array<{ days: string[]; startTime: string; endTime: string }> {
  return text.split(',').map((part) => {
    const [range, hours, ...extra] = part.trim().split(/\s+/)
    if (!range || !hours || extra.length > 0) {
      throw new Error(`Weekly hours must look like "mon-fri 09:00-17:00", not: ${part.trim()}`)
    }
    const [from, to = from, ...rest] = range.split('-').map(dayIndex)
    if (rest.length > 0) throw new Error(`Unknown days: ${range}`)
    const days = [DAYS[from]]
    for (let day = from; day !== to; ) {
      day = (day + 1) % 7
      days.push(DAYS[day])
    }
    return { days, ...parseHours(hours) }
  })
}

type Flags = Record<string, string | boolean>

const COMMON = ['workplace', 'w', 'json']
const AGENT = ['agent', 'a']
const TIMES = ['from', 'to', 'hours', 'weekly', 'timezone']
const BEHAVIOR = ['mode', 'prompt', 'schedule-for', 'approve-ack', 'approve-reply']

const FLAGS: Record<string, string[]> = {
  list: [],
  create: TIMES,
  update: ['name', ...TIMES],
  archive: [],
  get: AGENT,
  attach: [...AGENT, ...BEHAVIOR],
  set: [...AGENT, ...BEHAVIOR, 'outside'],
  detach: AGENT,
  order: AGENT,
}

function value(flags: Flags, ...names: string[]): string | undefined {
  for (const name of names) {
    const found = flags[name]
    if (found === undefined) continue
    if (typeof found !== 'string' || !found) throw new Error(`--${name} needs a value`)
    return found
  }
  return undefined
}

function choice<T>(flags: Flags, name: string, options: Record<string, T>): T | undefined {
  const found = value(flags, name)
  if (found === undefined) return undefined
  if (!(found in options)) {
    throw new Error(`--${name} must be one of: ${Object.keys(options).join(', ')}`)
  }
  return options[found]
}

const orNull = (text: string | undefined) => (text === 'default' ? null : text)

function timesFrom(flags: Flags): Record<string, unknown> {
  const hours = value(flags, 'hours')
  const weekly = value(flags, 'weekly')
  return {
    timezone: value(flags, 'timezone'),
    startDate: value(flags, 'from'),
    endDate: value(flags, 'to'),
    hours: hours === undefined ? undefined : hours === 'all-day' ? null : parseHours(hours),
    slots: weekly === undefined ? undefined : parseWeekly(weekly),
  }
}

function behaviorFrom(flags: Flags): Record<string, unknown> {
  return {
    responseMode: value(flags, 'mode'),
    prompt: orNull(value(flags, 'prompt')),
    scheduleFor: orNull(value(flags, 'schedule-for')),
    ackRequiresApproval: choice(flags, 'approve-ack', { yes: true, no: false }),
    replyRequiresApproval: choice(flags, 'approve-reply', {
      yes: true,
      no: false,
      default: null,
    }),
  }
}

/** What a command sends: a query to read, or a body to change something. */
export type TimeWindowRequest =
  | { query: Record<string, string> }
  | { body: Record<string, unknown> }

export function timeWindowRequest(positional: string[], flags: Flags): TimeWindowRequest {
  const [command, ...names] = positional
  const allowed = Object.keys(FLAGS).includes(command) ? FLAGS[command] : undefined
  if (!allowed) throw new Error(`Unknown command: ${command}`)
  const unknown = Object.keys(flags).find(
    (flag) => !COMMON.includes(flag) && !allowed.includes(flag),
  )
  if (unknown) throw new Error(`"${command}" does not take --${unknown}`)

  const none = () => {
    if (names.length > 0) throw new Error(`"${command}" does not take: ${names.join(' ')}`)
  }
  const one = (what: string) => {
    if (names.length !== 1) {
      throw new Error(`"${command}" takes one ${what}. Put quotes around a name with spaces.`)
    }
    return names[0]
  }
  const agent = () => {
    const found = value(flags, 'agent', 'a')
    if (!found) throw new Error('--agent (-a) is required')
    return found
  }

  switch (command) {
    case 'list':
      none()
      return { query: {} }
    case 'get':
      none()
      return { query: { agent: agent() } }
    case 'create': {
      const times = timesFrom(flags)
      return {
        body: {
          action: 'create',
          name: one('name'),
          ...times,
          timezone: times.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      }
    }
    case 'update':
      return {
        body: {
          action: 'update',
          window: one('window'),
          name: value(flags, 'name'),
          ...timesFrom(flags),
        },
      }
    case 'archive':
      return { body: { action: 'archive', window: one('window') } }
    case 'attach':
      return {
        body: {
          action: 'attach',
          agent: agent(),
          window: one('window'),
          ...behaviorFrom(flags),
        },
      }
    case 'set':
      if (flags.outside) {
        if (flags.outside !== true) throw new Error('Pass a window or --outside, not both')
        none()
      }
      return {
        body: {
          action: 'set_behavior',
          agent: agent(),
          window: flags.outside ? null : one('window'),
          ...behaviorFrom(flags),
        },
      }
    case 'detach':
      return { body: { action: 'detach', agent: agent(), window: one('window') } }
    default:
      if (names.length === 0) throw new Error('"order" takes every window the agent follows')
      return { body: { action: 'reorder', agent: agent(), windows: names } }
  }
}

// ── Output ──────────────────────────────────────────────────────────────────

interface Hours {
  startTime: string
  endTime: string
}

interface WindowRow {
  id: string
  handle: string
  name: string
  repeats: boolean
  timezone: string
  slots?: Array<Hours & { days: string[] }>
  startDate?: string
  endDate?: string
  hours?: Hours | null
}

interface Behavior {
  responseMode: string
  prompt: { custom: string | null }
  scheduleFor: string | null
  ackRequiresApproval: boolean
  replyRequiresApproval: boolean | null
}

interface TimeWindowResponse {
  windows?: Array<WindowRow & { agents: Array<{ name: string }> }>
  window?: WindowRow
  messagesAlreadyScheduled?: number
  archived?: { handle: string }
  agent?: { name: string }
  outside?: Behavior
}

type AgentWindowRow = Behavior & { key: string; window: WindowRow }

function describeWindow(window: WindowRow): string {
  const hours = ({ startTime, endTime }: Hours) => `${startTime}-${endTime}`
  const when = window.repeats
    ? (window.slots ?? [])
        .map((slot) => `${slot.days.map((day) => day.slice(0, 3)).join(',')} ${hours(slot)}`)
        .join('; ')
    : `${window.startDate} to ${window.endDate}, ${window.hours ? hours(window.hours) : 'all day'}`
  return `${when} (${window.timezone})`
}

function describeBehavior(row: Behavior): string {
  const acks = row.responseMode.startsWith('ack')
  const schedules = row.responseMode.includes('schedule')
  return [
    row.responseMode,
    acks && `acknowledgement ${row.ackRequiresApproval ? 'needs approval' : 'sends itself'}`,
    schedules &&
      row.replyRequiresApproval !== null &&
      `scheduled reply ${row.replyRequiresApproval ? 'needs approval' : 'sends itself'}`,
    schedules && row.scheduleFor && `replies in ${row.scheduleFor}`,
    row.prompt.custom && 'own prompt',
  ]
    .filter(Boolean)
    .join(', ')
}

function printResult(result: TimeWindowResponse): void {
  if (result.agent && result.outside) {
    console.log(`${result.agent.name} (when several are on, the first wins)\n`)
    const rows = (result.windows ?? []) as unknown as AgentWindowRow[]
    rows.forEach((row, index) => {
      console.log(`${index + 1}. ${row.window.name} [${row.key}]`)
      console.log(`   ${describeWindow(row.window)}`)
      console.log(`   ${describeBehavior(row)}`)
    })
    console.log(`Outside these windows: ${describeBehavior(result.outside)}`)
  } else if (result.windows) {
    if (result.windows.length === 0) console.log('No time windows yet.')
    for (const window of result.windows) {
      console.log(`${window.name} [${window.handle}]`)
      console.log(`  ${describeWindow(window)}`)
      console.log(`  Agents: ${window.agents.map((row) => row.name).join(', ') || 'none'}`)
    }
  } else if (result.window) {
    console.log(`Saved ${result.window.name} [${result.window.handle}]`)
    console.log(`  ${describeWindow(result.window)}`)
    if (result.messagesAlreadyScheduled) {
      console.log(
        `  ${result.messagesAlreadyScheduled} messages are already scheduled on these dates. They will not move.`,
      )
    }
  } else if (result.archived) {
    console.log(`Removed ${result.archived.handle}`)
  }
}

export async function timeWindowsCommand(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args)
  if (flags.help || flags.h || positional.length === 0) {
    printHelp()
    return
  }
  try {
    const request = timeWindowRequest(positional, flags)
    const workplace = value(flags, 'workplace', 'w')
    if (!workplace) throw new Error('--workplace (-w) is required')
    const credentials = getCredentials()
    if (!credentials) {
      throw new Error("Not logged in. Run 'skedyul auth login' first.")
    }
    const ctx = { serverUrl: getServerUrl(), token: credentials.token }
    const { workplaceId } = await getWorkplaceToken(ctx, workplace)
    const result =
      'body' in request
        ? await callCliApi<TimeWindowResponse>(ctx, '/time-windows', {
            workplaceId,
            ...request.body,
          })
        : await callCliApi<TimeWindowResponse>(ctx, '/time-windows', undefined, {
            method: 'GET',
            query: { workplaceId, ...request.query },
          })
    if (flags.json) console.log(formatJson(result))
    else printResult(result)
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
