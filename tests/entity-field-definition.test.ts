import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CalendarWindowPullInputSchema,
  CRMFieldOptionSchema,
  EntityDefinitionSchema,
  EntityFieldDefinitionSchema,
  FieldOptionSchema,
  InlineFieldDefinitionSchema,
} from '../src/schemas'
import type { FieldOption } from '../src/config/types/base'

// Typed so the test stops compiling if FieldOption loses icon.
const optionWithIcon: FieldOption = {
  label: 'Strength',
  value: 'strength',
  color: 'blue',
  icon: 'Dumbbell',
}

test('FieldOptionSchema keeps icon after parse', () => {
  assert.deepEqual(FieldOptionSchema.parse(optionWithIcon), optionWithIcon)
})

test('InlineFieldDefinitionSchema keeps icon on nested options', () => {
  const parsed = InlineFieldDefinitionSchema.parse({ options: [optionWithIcon] })

  assert.equal(parsed.options?.[0]?.icon, 'Dumbbell')
})

test('CRMFieldOptionSchema keeps icon after parse', () => {
  assert.deepEqual(CRMFieldOptionSchema.parse(optionWithIcon), optionWithIcon)
})

test('option schemas leave icon undefined when it is not declared', () => {
  const option = { label: 'Cardio', value: 'cardio' }

  assert.equal(FieldOptionSchema.parse(option).icon, undefined)
  assert.equal(CRMFieldOptionSchema.parse(option).icon, undefined)
})

test('EntityFieldDefinitionSchema keeps a global definition handle', () => {
  const parsed = EntityFieldDefinitionSchema.parse({
    handle: 'recurrence',
    label: 'Recurrence Rules',
    type: 'object',
    definition: 'calendar/recurrence',
  })

  assert.equal(parsed.definition, 'calendar/recurrence')
  assert.equal(parsed.type, 'object')
})

test('EntityDefinitionSchema keeps definition on entity fields after parse', () => {
  const parsed = EntityDefinitionSchema.parse({
    handle: 'calendar_event',
    label: 'Calendar Event',
    fields: [
      {
        handle: 'recurrence',
        label: 'Recurrence Rules',
        type: 'object',
        definition: 'calendar/recurrence',
      },
      {
        handle: 'recurring_event_id',
        label: 'Recurring Event ID',
        type: 'string',
        definition: 'calendar/series_id',
      },
    ],
  })

  assert.equal(parsed.fields[0]?.definition, 'calendar/recurrence')
  assert.equal(parsed.fields[1]?.definition, 'calendar/series_id')
})

test('EntityDefinitionSchema keeps tools.calendarWindowPull after parse', () => {
  const parsed = EntityDefinitionSchema.parse({
    handle: 'calendar_event',
    label: 'Calendar Event',
    fields: [{ handle: 'summary', label: 'Title' }],
    tools: { calendarWindowPull: 'pull_meetings_window' },
  })

  assert.equal(parsed.tools?.calendarWindowPull, 'pull_meetings_window')
})

test('CalendarWindowPullInputSchema accepts a structured window payload', () => {
  const parsed = CalendarWindowPullInputSchema.parse({
    window: {
      startAt: '2026-09-01T00:00:00.000Z',
      endAt: '2026-09-08T00:00:00.000Z',
      timezone: 'Pacific/Auckland',
    },
    model: { id: 'mdl_event', handle: 'event' },
    entity: { handle: 'calendar_event' },
  })

  assert.equal(parsed.window.startAt, '2026-09-01T00:00:00.000Z')
  assert.equal(parsed.entity?.handle, 'calendar_event')
})

test('EntityFieldDefinitionSchema keeps the unique scope and rejects others', () => {
  const field = { handle: 'email', label: 'Email', isUnique: true }

  assert.equal(
    EntityFieldDefinitionSchema.parse({ ...field, uniqueScope: 'workplace' })
      .uniqueScope,
    'workplace',
  )
  assert.equal(EntityFieldDefinitionSchema.parse(field).uniqueScope, undefined)
  assert.equal(
    EntityFieldDefinitionSchema.safeParse({ ...field, uniqueScope: 'app' })
      .success,
    false,
  )
})
