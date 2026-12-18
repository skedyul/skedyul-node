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

test('defineReport returns a query report unchanged', () => {
  assert.equal(query.kind, 'query')
  assert.equal(query.metric.handle, 'bookings')
  assert.equal(query.sections[0]?.sql, 'SELECT count(*) AS bookings FROM {{@booking}} b')
})

test('provision takes both report shapes side by side', () => {
  const provision: ProvisionConfig = { reports: [perRecord, query] }
  assert.equal(provision.reports?.length, 2)
})
