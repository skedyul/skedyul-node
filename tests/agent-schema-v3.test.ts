import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  parseFollowUpDuration,
  validateAgentYAMLV3,
} from '../src/schemas/agent-schema-v3'

test('validateAgentYAMLV3 still parses deprecated alwaysLoad on skill bindings', () => {
  const result = validateAgentYAMLV3({
    $schema: 'https://skedyul.com/schemas/agent/v3',
    handle: 'sales',
    name: 'Sales',
    skills: [
      {
        skill: 'sales-qualification',
        alwaysLoad: true,
        description: 'Auto-loaded every turn',
      },
    ],
  })

  assert.equal(result.success, true)
  if (!result.success) return

  const skills = result.data.skills
  assert.equal(skills?.length, 1)
  assert.deepEqual(skills?.[0], {
    skill: 'sales-qualification',
    alwaysLoad: true,
    description: 'Auto-loaded every turn',
  })
})

test('validateAgentYAMLV3 preserves behavior.responses maxImmediate and maxScheduled', () => {
  const result = validateAgentYAMLV3({
    handle: 'sales',
    name: 'Sales',
    behavior: {
      responses: {
        maxImmediate: 1,
        maxScheduled: 2,
        requireFinal: true,
        allowSchedule: true,
        allowSilent: true,
      },
    },
  })

  assert.equal(result.success, true)
  if (!result.success) return

  assert.deepEqual(result.data.behavior?.responses, {
    maxImmediate: 1,
    maxScheduled: 2,
    requireFinal: true,
    allowSchedule: true,
    allowSilent: true,
  })
})

test('validateAgentYAMLV3 accepts collaboration and defaults a missing blocking flag', () => {
  const result = validateAgentYAMLV3({
    handle: 'sales',
    name: 'Sales',
    collaboration: {
      threadId: '{{ MANAGEMENT_THREAD_ID }}',
      fallback: {
        prompt: 'You still do not know what to do. Ask the team, then tell the member.',
      },
      scenarios: {
        phone_call: {
          prompt: 'The member wants a call. Ask the team before offering a time.',
          blocking: true,
        },
        successful_conversion: {
          prompt: 'A prospect converted. Tell the team they are coming in.',
          blocking: false,
        },
      },
    },
  })

  assert.equal(result.success, true)
  if (!result.success) return
  assert.equal(result.data.collaboration?.fallback.blocking, undefined)
  assert.equal(result.data.collaboration?.scenarios?.phone_call?.blocking, true)
  assert.equal(result.data.collaboration?.scenarios?.successful_conversion?.blocking, false)
})

test('validateAgentYAMLV3 rejects a non-boolean blocking flag', () => {
  const result = validateAgentYAMLV3({
    handle: 'sales',
    name: 'Sales',
    collaboration: {
      threadId: 'thd_management',
      fallback: { prompt: 'Ask the team.', blocking: 'staff' },
    },
  })

  assert.equal(result.success, false)
})

test('validateAgentYAMLV3 rejects guidance and consultations', () => {
  const guidance = validateAgentYAMLV3({
    handle: 'sales',
    name: 'Sales',
    guidance: {
      prompt: 'Ask the desk.',
      teams: { management: { threadId: 'thd_management' } },
    },
  })
  const consultations = validateAgentYAMLV3({
    handle: 'sales',
    name: 'Sales',
    consultations: [
      {
        handle: 'front-desk',
        threadId: 'thd_front',
        when: 'A call.',
        never: 'A price.',
      },
    ],
  })

  assert.equal(guidance.success, false)
  assert.equal(consultations.success, false)
  if (guidance.success || consultations.success) return
  assert.match(guidance.error.issues[0]?.message ?? '', /collaboration/)
  assert.match(consultations.error.issues[0]?.message ?? '', /collaboration/)
})

test('follow-ups: a no-reply ladder per audience and agent check-ins', () => {
  const result = validateAgentYAMLV3({
    handle: 'sales',
    name: 'Sales',
    behavior: {
      followUps: {
        noReply: {
          enabled: true,
          afterStaffMessages: false,
          audiences: {
            leads: {
              label: 'New enquiries',
              when: [
                { path: 'state.crm.client.stage', op: 'in', value: ['new'] },
              ],
              after: ['1d', '3 days', '1w'],
              closingMessage: true,
            },
          },
        },
        checkIns: { enabled: true, maxAhead: '30d', maxSilentDefers: 2 },
      },
    },
    policies: { messages: { followUp: { requiresApproval: true } } },
    options: [
      'behavior.followUps.noReply.enabled',
      {
        path: 'behavior.followUps.noReply.audiences.leads.after',
        min: 4,
        max: 336,
        maxItems: 4,
      },
    ],
  })

  assert.equal(result.success, true)
  if (!result.success) return
  const followUps = result.data.behavior?.followUps
  assert.deepEqual(followUps?.noReply?.audiences?.leads?.after, [
    '1d',
    '3 days',
    '1w',
  ])
  assert.equal(followUps?.checkIns?.maxSilentDefers, 2)
  assert.equal(result.data.policies?.messages?.followUp?.requiresApproval, true)
})

test('follow-ups: rejects a step that is not a duration and an empty ladder', () => {
  const audience = (after: unknown) =>
    validateAgentYAMLV3({
      handle: 'sales',
      name: 'Sales',
      behavior: {
        followUps: { noReply: { enabled: true, audiences: { all: { after } } } },
      },
    })

  assert.equal(audience(['tomorrow']).success, false)
  assert.equal(audience([]).success, false)
  assert.equal(audience(['36h']).success, true)
})

test('parseFollowUpDuration reads hours, days and weeks', () => {
  assert.equal(parseFollowUpDuration('36h'), 36 * 3_600_000)
  assert.equal(parseFollowUpDuration('3 days'), 3 * 86_400_000)
  assert.equal(parseFollowUpDuration('2w'), 14 * 86_400_000)
  assert.equal(parseFollowUpDuration('soon'), null)
  assert.equal(parseFollowUpDuration(7), null)
})
