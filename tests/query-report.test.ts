import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defineReport } from '../src/config'
import type {
  AppQueryReportDefinition,
  AppReportDefinition,
  ProvisionConfig,
} from '../src'

// Typed so the test stops compiling if either report shape changes.
const perRecord: AppReportDefinition = defineReport({
  handle: 'lab_results',
  label: 'Lab results',
  subject: { entity: 'test_report' },
  sections: [],
})

const query: AppQueryReportDefinition = defineReport({
  kind: 'query',
  handle: 'bookings_per_week',
  label: 'Bookings per week',
  metric: {
    handle: 'bookings',
    label: 'Bookings',
    unit: 'count',
    period: 'week',
    combine: 'sum',
  },
  args: [
    { kind: 'range', value: 'preset:3m' },
    { kind: 'grain', value: 'week' },
  ],
  sections: [
    {
      handle: 'series',
      kind: 'chart',
      sql: 'SELECT count(*) AS bookings FROM {{@booking}} b',
    },
  ],
})

// A choice argument, a chart kept in row order and a figure read from the
// chart's latest period.
const shaped: AppQueryReportDefinition = defineReport({
  kind: 'query',
  handle: 'class_attendance',
  label: 'Class attendance',
  description: 'Attended bookings per class.',
  info: 'Counts a booking once the member is marked attended. Guests are not counted.',
  source: 'crm',
  metric: { handle: 'attendance', label: 'Attended', unit: 'count', combine: 'value' },
  args: [
    { kind: 'range', value: 'preset:3m' },
    {
      kind: 'choice',
      key: 'show',
      label: 'Show',
      value: 'top',
      options: [
        { value: 'top', label: 'Top performers', sql: 'attended DESC' },
        { value: 'bottom', label: 'Bottom performers', sql: 'attended ASC' },
      ],
    },
  ],
  sections: [
    {
      handle: 'ranked',
      kind: 'chart',
      chart: { mark: 'bar', order: 'as_returned' },
      sql: 'SELECT c.{{@class.name}} AS class, count(*) AS attended FROM {{@class}} c GROUP BY 1 ORDER BY {{show}} LIMIT 5',
    },
    {
      handle: 'by_month',
      kind: 'chart',
      value: 'attended',
      read: 'latest',
      sql: "SELECT date_trunc('month', c.{{@class.start_time}}) AS period, count(*) AS attended FROM {{@class}} c GROUP BY 1",
    },
    {
      handle: 'by_level',
      kind: 'chart',
      chart: { stack: true },
      value: 'weeks',
      unit: 'number',
      label: 'Weeks running',
      sql: "SELECT date_trunc('month', c.{{@class.start_time}}) AS period, c.{{@class.level}} AS level, count(*) AS weeks FROM {{@class}} c GROUP BY 1, 2",
    },
  ],
})

// The two variables that are not a pick from a list.
const variables: AppQueryReportDefinition = defineReport({
  ...query,
  handle: 'bookings_with_variables',
  args: [
    {
      kind: 'toggle',
      key: 'exclude_sundays',
      label: 'Exclude Sundays',
      value: false,
      on: '7',
      off: '8',
      hideWeekdays: [7],
    },
    {
      kind: 'number',
      key: 'quiet_days',
      label: 'Quiet for',
      value: 14,
      min: 1,
      max: 90,
      suffix: 'days',
    },
  ],
})

test('defineReport returns a query report unchanged', () => {
  assert.equal(query.kind, 'query')
  assert.equal(query.metric.handle, 'bookings')
  assert.equal(query.sections[0]?.sql, 'SELECT count(*) AS bookings FROM {{@booking}} b')
})

test('provision takes both report shapes side by side', () => {
  const provision: ProvisionConfig = { reports: [perRecord, query] }
  assert.equal(provision.reports?.length, 2)
})

test('a query report keeps its choice, chart order and latest figure', () => {
  const choice = shaped.args?.find((arg) => arg.kind === 'choice')
  assert.equal(choice?.kind === 'choice' ? choice.options[1]?.sql : '', 'attended ASC')
  assert.deepEqual(shaped.sections[0]?.chart, { mark: 'bar', order: 'as_returned' })
  assert.equal(shaped.sections[1]?.read, 'latest')
})

test('a query report keeps its source, a stacked chart and a section figure of its own', () => {
  assert.equal(shaped.source, 'crm')
  assert.deepEqual(shaped.sections[2]?.chart, { stack: true })
  assert.equal(shaped.sections[2]?.unit, 'number')
  assert.equal(shaped.sections[2]?.label, 'Weeks running')
})

test('a query report keeps its tooltip text', () => {
  assert.equal(shaped.description, 'Attended bookings per class.')
  assert.equal(
    shaped.info,
    'Counts a booking once the member is marked attended. Guests are not counted.',
  )
  // Both are optional: a report without them is still a report.
  assert.equal(query.info, undefined)
})

test('a query report keeps its toggle and its number', () => {
  const [toggle, number] = variables.args ?? []
  assert.deepEqual(toggle?.kind === 'toggle' ? toggle.hideWeekdays : null, [7])
  assert.equal(toggle?.kind === 'toggle' ? toggle.on : null, '7')
  assert.equal(number?.kind === 'number' ? number.max : null, 90)
})

test('a payment provider can say which categories are recurring', () => {
  const provision: ProvisionConfig = {
    paymentProviders: [
      { handle: 'cardco', name: 'CardCo', recurringCategories: ['membership'] },
    ],
  }
  assert.deepEqual(provision.paymentProviders?.[0]?.recurringCategories, ['membership'])
})
