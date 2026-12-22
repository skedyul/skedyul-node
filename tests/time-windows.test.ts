import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseArgs } from '../src/cli/utils'
import { parseWeekly, timeWindowRequest } from '../src/cli/commands/time-windows'

const request = (...args: string[]) => {
  const { positional, flags } = parseArgs(args)
  // Undefined fields are not sent.
  return JSON.parse(JSON.stringify(timeWindowRequest(positional, flags)))
}

test('time-windows: weekly hours, including a range over the weekend', () => {
  assert.deepEqual(parseWeekly('mon-wed 09:00-17:00, sat 9:00-12:00'), [
    { days: ['monday', 'tuesday', 'wednesday'], startTime: '09:00', endTime: '17:00' },
    { days: ['saturday'], startTime: '9:00', endTime: '12:00' },
  ])
  assert.deepEqual(parseWeekly('sat-mon 20:00-08:00')[0].days, ['saturday', 'sunday', 'monday'])
  assert.throws(() => parseWeekly('t 09:00-17:00'), /Unknown day/)
  assert.throws(() => parseWeekly('mon'), /must look like/)
})

test('time-windows: create a one-off', () => {
  assert.deepEqual(
    request('create', 'Christmas', '--from', '2026-12-25', '--timezone', 'Australia/Sydney', '-w', 'x'),
    {
      body: {
        action: 'create',
        name: 'Christmas',
        timezone: 'Australia/Sydney',
        startDate: '2026-12-25',
      },
    },
  )
})

test('time-windows: attach sends only what was given', () => {
  assert.deepEqual(
    request('attach', 'xmas', '-a', 'sales', '--mode', 'ack_only', '--approve-ack', 'no'),
    {
      body: {
        action: 'attach',
        agent: 'sales',
        window: 'xmas',
        responseMode: 'ack_only',
        ackRequiresApproval: false,
      },
    },
  )
})

test('time-windows: "default" clears, and --outside is no window', () => {
  assert.deepEqual(
    request('set', '-a', 'sales', '--prompt', 'default', '--approve-reply', 'default', '--outside'),
    {
      body: {
        action: 'set_behavior',
        agent: 'sales',
        window: null,
        prompt: null,
        replyRequiresApproval: null,
      },
    },
  )
})

test('time-windows: refuses typos and missing values', () => {
  assert.throws(() => request('attach', 'xmas', '-a', 's', '--promt', 'x'), /does not take --promt/)
  assert.throws(() => request('attach', 'xmas'), /--agent/)
  assert.throws(() => request('create', 'Boxing', 'Day', '--from', '2026-12-26'), /quotes/)
  assert.throws(() => request('set', 'xmas', '-a', 's', '--approve-ack'), /needs a value/)
  assert.throws(() => request('set', '-a', 's', '--outside', 'xmas'), /not both/)
  assert.throws(() => request('toString'), /Unknown command/)
})
