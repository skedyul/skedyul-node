/**
 * Define helper functions for modular config files.
 *
 * These helpers provide type safety when defining resources in separate files.
 * They are identity functions that simply return their input with proper typing.
 *
 * @example
 * // models/compliance-record.ts
 * import { defineModel } from 'skedyul'
 *
 * export default defineModel({
 *   handle: 'compliance_record',
 *   label: 'Compliance Record',
 *   scope: 'internal',
 *   fields: [...]
 * })
 */

import type { ModelDefinition } from './types/model'
import type { EntityDefinition } from './types/entity'
import type { ChannelDefinition } from './types/channel'
import type { ConsentConfig } from './types/consent'
import type { PageDefinition } from './types/page'
import type { WorkflowDefinition } from './types/workflow'
import type { AgentDefinition } from './types/agent'
import type { EnvSchema } from './types/env'
import type { NavigationConfig } from './types/navigation'
import type { SetupStepDefinition } from './types/setup'
import type { BatchOperationDefinition } from './types/batch-operation'
import type {
  AppQueryReportDefinition,
  AppReportDefinition,
} from './types/report'

/**
 * Define a model with full type safety.
 *
 * @example
 * export default defineModel({
 *   handle: 'compliance_record',
 *   label: 'Compliance Record',
 *   labelPlural: 'Compliance Records',
 *   scope: 'internal',
 *   fields: [
 *     { handle: 'status', label: 'Status', type: 'string', owner: 'app' }
 *   ]
 * })
 */
export function defineModel(model: ModelDefinition): ModelDefinition {
  return model
}

/**
 * Define an app entity (CRM map contract) with full type safety.
 *
 * Entities describe external payload shapes that workplaces map to CRM at
 * install time. They are not shared models — workflows apply maps via Liquid
 * filters named after the app handle (e.g. `| acme: "format", "member"`).
 *
 * @example
 * export default defineEntity({
 *   handle: 'member',
 *   label: 'Member',
 *   fields: [
 *     { handle: 'external_id', label: 'External ID', isUnique: true, required: true },
 *     { handle: 'first_name', label: 'First Name' },
 *   ],
 *   contextFields: [
 *     { handle: 'membership_status', label: 'Membership Status',
 *       options: ['prospect', 'trial_member', 'member', 'inactive_member'] },
 *   ],
 * })
 */
export function defineEntity(entity: EntityDefinition): EntityDefinition {
  return entity
}

/**
 * Define a channel with full type safety.
 *
 * @example
 * export default defineChannel({
 *   handle: 'sms',
 *   label: 'SMS',
 *   icon: 'message-square',
 *   fields: [...],
 *   capabilities: {
 *     messaging: { label: 'SMS Messages', send: 'send_sms' }
 *   }
 * })
 */
export function defineChannel(channel: ChannelDefinition): ChannelDefinition {
  return channel
}

/**
 * Declare the consent dimensions an app can report.
 *
 * Each dimension is bound to installed channels by the workplace. Unbound
 * dimensions do nothing. `purpose` defaults to `marketing`.
 *
 * @example
 * export default defineConsent({
 *   dimensions: [
 *     { handle: 'sms', label: 'SMS', identifierKind: 'phone', purpose: 'marketing' },
 *     { handle: 'email', label: 'Email', identifierKind: 'email', purpose: 'marketing' },
 *   ],
 * })
 */
export function defineConsent(consent: ConsentConfig): ConsentConfig {
  return consent
}

/**
 * Define a page with full type safety.
 *
 * @example
 * export default definePage({
 *   handle: 'phone-numbers',
 *   label: 'Phone Numbers',
 *   type: 'list',
 *   path: '/phone-numbers',
 *   blocks: [...]
 * })
 */
export function definePage(page: PageDefinition): PageDefinition {
  return page
}

/**
 * Define a workflow with full type safety.
 *
 * @example
 * export default defineWorkflow({
 *   handle: 'provision_number',
 *   label: 'Provision Number',
 *   path: './workflows/provision-number.yaml',
 *   actions: [...]
 * })
 */
export function defineWorkflow(workflow: WorkflowDefinition): WorkflowDefinition {
  return workflow
}

/**
 * Define an agent with full type safety.
 *
 * @example
 * export default defineAgent({
 *   handle: 'support_agent',
 *   label: 'Support Agent',
 *   description: 'Handles customer support inquiries',
 *   system: 'You are a helpful support agent...',
 *   tools: ['search_knowledge_base', 'create_ticket']
 * })
 */
export function defineAgent(agent: AgentDefinition): AgentDefinition {
  return agent
}

/**
 * Define environment variables with full type safety.
 *
 * @example
 * export default defineEnv({
 *   ACME_API_KEY: {
 *     label: 'Acme API Key',
 *     scope: 'provision',
 *     required: true,
 *     visibility: 'encrypted'
 *   },
 *   BUSINESS_PHONE: {
 *     label: 'Business Phone',
 *     scope: 'install',
 *     required: true
 *   }
 * })
 */
export function defineEnv(env: EnvSchema): EnvSchema {
  return env
}

/**
 * Define navigation configuration with full type safety.
 *
 * @example
 * export default defineNavigation({
 *   sidebar: {
 *     sections: [
 *       {
 *         title: 'Main',
 *         items: [
 *           { label: 'Dashboard', href: '/', icon: 'home' }
 *         ]
 *       }
 *     ]
 *   }
 * })
 */
export function defineNavigation(navigation: NavigationConfig): NavigationConfig {
  return navigation
}

/**
 * Define an install setup step with full type safety.
 *
 * @example
 * export default defineSetupStep({
 *   handle: 'crm_members_bookings_events',
 *   label: 'Setup Members, Bookings and Events',
 *   kind: 'crm',
 *   requires: ['access_granted'],
 *   entities: ['member', 'booking', 'event'],
 *   listenToCrm: true,
 *   capabilities: ['crm.member', 'crm.booking', 'crm.event'],
 * })
 */
export function defineSetupStep(step: SetupStepDefinition): SetupStepDefinition {
  return step
}

/**
 * Define a batch operation with full type safety.
 *
 * Batch operations are long-running, paginated tasks like imports and syncs.
 * The platform handles orchestration, progress tracking, CRM mapping, and upsert.
 *
 * @example
 * export default defineBatchOperation({
 *   handle: 'import_members',
 *   label: 'Import Members',
 *   entity: 'member',
 *   setup: async (ctx) => {
 *     const count = await acmeApi.getMemberCount()
 *     return { total: count }
 *   },
 *   iterate: async (ctx) => {
 *     const apiKey = ctx.env.ACME_API_KEY
 *     const { data, pagination } = await acmeApi.getMembers({
 *       apiKey,
 *       limit: ctx.limit,
 *       offset: ctx.cursor ?? 0,
 *     })
 *     return {
 *       items: data,
 *       pagination: {
 *         hasMore: pagination.hasMore,
 *         nextCursor: pagination.offset + pagination.limit,
 *       }
 *     }
 *   },
 *   maxConcurrent: 1,
 *   pageSize: 50,
 * })
 */
export function defineBatchOperation(
  operation: BatchOperationDefinition,
): BatchOperationDefinition {
  return operation
}

/**
 * Define a report with full type safety.
 *
 * The report names entities and entity fields. A workplace CRM map resolves
 * those to models and columns at runtime. Variants are layouts inside this
 * one report. The UI lists the report, not the variants.
 *
 * @example
 * export default defineReport({
 *   handle: 'lab_results',
 *   label: 'Lab results',
 *   subject: { entity: 'test_report', variantField: 'code' },
 *   sections: [],
 *   variants: [{ key: '622', groups: [] }, { fallback: true, groups: [] }],
 * })
 */
export function defineReport(report: AppReportDefinition): AppReportDefinition
/**
 * Define a query report: a number or a series for the whole workplace.
 * See `AppQueryReportDefinition` for what the SQL may name.
 *
 * @example
 * export default defineReport({
 *   kind: 'query',
 *   handle: 'bookings_per_week',
 *   label: 'Bookings per week',
 *   metric: { handle: 'bookings', label: 'Bookings', unit: 'count', period: 'week', combine: 'sum' },
 *   args: [{ kind: 'range', value: 'preset:3m' }, { kind: 'grain', value: 'week' }],
 *   sections: [{
 *     handle: 'series',
 *     kind: 'chart',
 *     sql: `SELECT date_trunc('week', b.{{@booking.start_time}} AT TIME ZONE 'UTC') AS period, count(*) AS bookings
 *           FROM {{@booking}} b
 *           WHERE (b.{{@booking.start_time}} AT TIME ZONE 'UTC')::date >= '{{range_from}}'::date AND (b.{{@booking.start_time}} AT TIME ZONE 'UTC')::date < '{{range_to}}'::date
 *           GROUP BY 1 ORDER BY 1`,
 *   }],
 * })
 */
export function defineReport(
  report: AppQueryReportDefinition,
): AppQueryReportDefinition
export function defineReport(
  report: AppReportDefinition | AppQueryReportDefinition,
): AppReportDefinition | AppQueryReportDefinition {
  return report
}
