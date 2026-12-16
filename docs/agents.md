# Agents, skills & workflows

Skedyul supports two agent configuration models plus YAML-based skills and event-driven workflows.

## Overview

| Model | Where defined | Deployed via | Use case |
|-------|---------------|--------------|----------|
| **Provision agents** | `skedyul.config.ts` → `defineAgent()` | App version deploy | Simple multi-tenant agents bound to app tools |
| **App agent YAML v3** | `agents/<handle>/` + `skills/<handle>/` in the integration app repo | GitHub AppVersion provision (or Dev tarball) | Large app-owned agents; git diffs, no MCP YAML upload |
| **Workplace agent YAML v3** | `agents/*.yaml` | `skedyul agents deploy` | Skills-based autonomous agents per workplace |
| **Workplace skills** | `skills/*.yaml` | `skedyul skills deploy` | Reusable workplace capability bundles. Pass `--app <appId>` only while the platform still accepts app-scoped YAML. |
| **Workflow YAML v2** | `workflows/*.yaml` | `skedyul workflows deploy` | Event-driven automation with steps |

App-owned v3 agents and skills live under the app `projectDirectory`:

```
skills/<handle>/skill.yml
skills/<handle>/instructions.md
skills/<handle>/examples/<name>.yml
skills/<handle>/evaluators/<name>.yml
agents/<handle>/agent.yml
agents/<handle>/scenarios/<name>.yml
```

Skill refs on app agents stay `@app/skills/handle`. Invalid trees fail CHECK / RELEASE the same way a bad `skedyul.config.ts` does. `skills_deploy` / `agents_deploy` with app scope is rejected — use `skedyul skills export --file … --dir <app>` / `skedyul agents export --file … --dir <app>` to split a YAML blob into that layout, then commit and provision.

---

## Provision agents (`defineAgent`)

Declared in `skedyul.config.ts` and provisioned with your app version:

```ts
import { defineAgent } from 'skedyul'

export default defineAgent({
  handle: 'booking_assistant',
  label: 'Booking Assistant',
  description: 'Helps users schedule appointments',
  system: `You are an appointment scheduling assistant.
Help users find available times and book appointments.`,
  tools: ['list_availability', 'create_appointment', 'cancel_appointment'],
  llmModelId: 'gpt-4o',           // Optional model override
  parentAgent: 'composer',        // Optional: bind as sub-agent
})
```

| Field | Description |
|-------|-------------|
| `system` | Static system prompt (no templating) |
| `tools` | Tool names from your app's tool registry |
| `llmModelId` | Optional LLM model override |
| `parentAgent` | `'composer'` or another agent handle — creates an AGENT-type tool on the parent |

Add to config:

```ts
export default defineConfig({
  // ...
  agents: [bookingAssistant],
})
```

---

## Agent YAML v3

Workplace-deployed agents with skills, personas, scheduling policies, and versioning.

### Minimal example

```yaml
# agents/booking.yaml
$schema: https://skedyul.com/schemas/agent/v3
handle: booking
name: Booking Agent
description: Schedules appointments for patients

behavior:
  persona:
    name: Alex
    voice: Warm, concise, professional
  message:
    maxChars: 320
    emojis: false

skills:
  - scheduling
  - intake

tools:
  - system:skill:load

prompts:
  system: |
    You help patients book appointments. Confirm date, time, and service before booking.

runtime:
  model: gpt-4o
  personaModel: gpt-4o-mini
```

### Key sections

| Section | Description |
|---------|-------------|
| `skills` | Skill references — skills own the tool definitions. A workplace skill is a bare handle (`booking`). A skill from an installed app is `@app-handle/skills/skill-handle` (for example `@acme/skills/booking`). Set `alwaysLoad: true` to pre-seed that skill before the first model step; otherwise the agent calls `system:skill:load`. |
| `tools` | Bootstrap tools always available (e.g. `system:skill:load`). A tool may be a name or `{ tool, description?, fields?, where? }`. `fields` is the CRM list projection: those field handles are hydrated. Omit `fields` to hydrate every field. `where` is a base filter locked onto every list, count or aggregate call, for example `{ active: { eq: true } }`; the model's own filter is ANDed with it. |
| `prompts` | `system` and `titleEnrichment`. `recovery` and `followUp` parse and are marked not implemented. |
| `behavior` | How the agent talks: timezone, persona, message rules, response limits, conversation policy, scheduling, time windows, time gaps and follow-ups. See [Behavior](#behavior) |
| `options` | Config paths a workplace may change on the agent settings page. See [Options](#options) |
| `settings` | Install-scoped values that templates reference with Liquid. See [Settings](#settings) |
| `policies` | Message/tool approval requirements. The only home for approvals |
| `runtime` | `model` and `personaModel` LLM selection, and `maxIterations` (model steps per run, `1`–`50`, default `10`) |
| `routing` | Harness skill routing: a router step picks the turn's skills from `skills[].description`, Liquid `guidance`, and the conversation. See [Routing](#routing) |
| `sandbox` | Sandbox testing context. `sandbox.enabled` parses and is marked not implemented — the caller chooses sandbox mode. |
| `collaboration` | Staff chat for situations the agent cannot finish alone. See [Collaboration](#collaboration) |

Skill evaluators are quality rubrics for that skill's replies and writes. Put each one in `skills/<handle>/evaluators/<name>.yml`. An inline `evaluators:` list still works when that folder is empty. The agent owns only turn-level `target: skill` routing evaluators.

### Collaboration

`collaboration` names the staff chat and the situations that open a case. The platform adds `system:collaboration:decide`, `system:collaboration:ask`, `system:collaboration:reply`, and `system:collaboration:resolve` only when this block is present. Agents with no `collaboration` block send to the member the way they do today.

```yaml
settings:
  - key: MANAGEMENT_THREAD_ID
    label: Management thread
    default: thd_placeholder_front_desk

collaboration:
  threadId: "{{ MANAGEMENT_THREAD_ID }}"
  fallback:
    prompt: >-
      You have checked the business information, package listings, and agent
      knowledge, and you still do not know what to do or say. Prepare a
      question for this situation. After staff answer, forward that feedback
      to the member.
    blocking: true
  scenarios:
    phone_call:
      prompt: >-
        The member has requested a phone call. Ask management to reject it
        or to offer a time they can take it. Do not ask the member for a
        time, and do not promise one, until staff have answered.
      blocking: true
    successful_conversion:
      prompt: >-
        A prospect has just converted. Give management a brief report of any
        goals, injuries, or limitations, and say that the member will be
        coming in.
      blocking: false
```

| Field | Meaning |
|-------|---------|
| `threadId` | The one staff thread. A workplace setting, rendered like any other Liquid template. A scenario sets `threadId` only when that situation uses a different chat |
| `fallback` | Used when no scenario fits. `prompt` is what the model is trying to finish. `blocking` defaults to `true` |
| `scenarios` | Map of situation keys. The key is the `scenario` passed to decide, ask, reply, and resolve |
| `blocking` | `true` holds the member channel until a human replies. `false` lets that channel continue. Both open a case |

`ask` opens a case of kind `CASE`. The brief is posted on that case, and both the member thread and the staff thread show it as a subthread. `blocking: true` does not message the member on that turn. `blocking: false` may. The case stays open either way, so a later staff reply still has a case to land on.

`decide` runs before a member message:

| Action | Effect |
|--------|--------|
| `answer` | A fact a tool returned this turn. Rejected when the scenario is blocking, and when no fact tool succeeded |
| `clarify` | One member question, and only when no scenario was selected |
| `ask` | Open a case for the scenario, or the fallback when `scenario` is omitted. A blocking ask ends the turn with no member message |
| `continue` | An open case for that scenario already covers this |

A tool result with `needsHuman: true` rejects `answer` for that turn. `resolve` closes the case after a staff reply. A blocking case needs a member sentence first. A non-blocking case may close on a thanks, because the member was already told when the brief was posted.

### Behavior

Everything about how the agent talks lives under `behavior`, each rule declared once:

```yaml
behavior:
  timezone: "{{ STUDIO_TIMEZONE }}"
  persona:
    name: "{{ STUDIO_MANAGER_NAME }}"
    voice: A mate on the front desk. Short, warm, plain.
  message:
    maxChars: 480
    maxQuestions: 1
    emojis: false
    signOffs: false
    bullets: strip
    dashes: comma
    plainPunctuation: true
  responses: { maxImmediate: 1, requireFinal: true }
  conversation: { exampleCopy: reject }
  timeGaps: { acknowledge: true, threshold: 7d }
  scheduling: { defaults: { timeWindow: business_hours } }
  timeWindows: { ... }
  timeWindowDefault: { responseMode: immediate }
```

`behavior.timezone` is the agent's clock and the timezone for any window that omits one. `behavior.persona` sets the name and voice the outbound text is rewritten in; a name that renders blank means the agent gives itself no name.

`behavior.message` holds the rules every outbound message follows. Each rule is stated once in the prompt and applied to the text before it is sent:

| Key | Default | Meaning |
|-----|---------|---------|
| `maxChars` | none | Longest message. Longer text is cut, keeping the question |
| `maxQuestions` | none | Most questions per message. A send that asks more is rejected and rewritten |
| `emojis` | `true` | `false` strips emojis |
| `signOffs` | `true` | `false` strips a trailing sign-off line |
| `bullets` | `keep` | `dash` turns bullet leaders into "- ", `strip` removes them |
| `dashes` | `keep` | `comma` turns em and en dashes into commas, `strip` removes them |
| `plainPunctuation` | `false` | Straight quotes, three-dot ellipsis, no space before punctuation |
| `spelling` | none | Locale tag stated to the model. The text is not rewritten. `en-AU` is Australian English; `en-GB`, `en-US`, `en-CA`, and `en-NZ` are named the same way. Any other tag, such as `fr-FR`, is "Write in fr-FR." |

`behavior.timeGaps.acknowledge` (`false` by default) mentions a long gap since the last message. `threshold` is that gap, for example `"3 days"`.

`behavior.scheduling.defaults.timeWindow` is the one default window for scheduled sends. A window's `behavior.scheduleFor`, `timeWindowDefault.scheduleFor` and a pattern's `defaultDelay.timeWindow` inherit it unless they name another window.

#### Older keys

Older agents spread these rules across other keys. They still work: new keys win, and the deploy output warns when an old and a new key disagree.

| Old key | Use instead |
|---------|-------------|
| `persona.name`, `persona.voice.style` | `behavior.persona.name`, `behavior.persona.voice` |
| `persona.voice.format.maxChars` | `behavior.message.maxChars` |
| `persona.voice.format.maxQuestionsPerMessage`, `behavior.conversation.oneQuestionPerMessage` | `behavior.message.maxQuestions` |
| `persona.voice.format.noEmojis` / `noSignOffs` | `emojis: false` / `signOffs: false` |
| `persona.voice.format.noBulletPoints` / `noHyphens` | `bullets: strip` / `dashes: strip` |
| `behavior.responses.humanize` | `bullets: dash`, `dashes: comma`, `plainPunctuation: true` |
| `behavior.responses.maxIntermediate` | `behavior.responses.maxImmediate` |
| `behavior.conversation.oneMessagePerTurn` | Stated whenever `responses.maxImmediate` is `1` |
| `behavior.acknowledgeTimeGaps`, `behavior.timeGapThreshold` | `behavior.timeGaps.acknowledge`, `.threshold` |
| `behavior.scheduling.defaults.requiresApproval` | `policies.messages.schedule.requiresApproval` |
| top-level `timeWindows`, `timeWindowDefault` | `behavior.timeWindows`, `behavior.timeWindowDefault` |

`behavior.responses` limits how the agent sends:

| Key | Default | Meaning |
|-----|---------|---------|
| `maxImmediate` / `maxScheduled` / `requireFinal` | | Budgets and whether a final message is required |
| `allowSilent` | `false` | The agent may call `system:message:skip` |
| `allowSchedule` | `false` | The agent may schedule a future send |
| `responseGate.enabled` | on when `allowSilent` is set | Treat a bare acknowledgement as a reason to skip |
| `responseGate.strictMode` | `false` | Block the send instead of recommending a skip |
| `responseGate.minAckConfidence` | `0.7` | Confidence required to call a message an acknowledgement (`0`–`1`) |

`behavior.conversation` declares which cross-turn rules this agent wants. Each rule is `off` (not stated, not checked), `prompt` (stated, never blocks), or `reject` (the send is rejected and the model rewrites it). No level ends the run. Every rule defaults to `prompt`.

| Key | What it asks for |
|-----|------------------|
| `repeatQuestions` | Do not re-ask something the customer already answered |
| `exampleCopy` | Do not send skill example wording verbatim |
| `namedDelayFollowUp` | A named delay or a promised check-in should produce a scheduled send |
| `fillerBan` | Skip rather than send filler. Stated only when `allowSilent` is set |
| `cancelPendingOnAck` | A bare acknowledgement does not cancel a pending follow-up |
| `onPolicyRejectExhausted` | `send` (default) releases the last rejected message; `skip` records a skip |

`behavior.responses.messageSplitting` is accepted and marked not implemented.

#### Follow-ups

`behavior.followUps` gives the agent turns it takes later, without a new message from the customer. Nothing is written in advance: on a follow-up turn the agent reads what has happened in the thread since and writes then, or decides nothing should be sent. Unset, the agent has no follow-ups.

```yaml
behavior:
  followUps:
    noReply:
      enabled: true
      afterStaffMessages: true
      audiences:
        new_enquiries:
          label: New enquiries
          when:
            - { path: state.crm.client.stage, op: in, value: [new, engaged] }
          after: [1d, 3d, 7d]
          closingMessage: true
    checkIns:
      enabled: true
      maxAhead: 30d
      maxSilentDefers: 3
policies:
  messages:
    followUp: { requiresApproval: true }
```

`noReply` follows up when the last message on a thread is ours and the customer has not answered.

| Key | Default | Meaning |
|-----|---------|---------|
| `enabled` | `false` | Turns no-reply follow-ups on |
| `afterStaffMessages` | `true` | A message a person on the team sent starts follow-ups too, not only the agent's own |
| `audiences.<name>.label` | the name | Shown on the agent settings page |
| `audiences.<name>.enabled` | `true` | `false` leaves this audience out |
| `audiences.<name>.when` | every thread | Conditions on `state.crm.<entity>.<field>` paths, the same shape tool gates use (`op`: `eq`, `in`, `empty`, `notEmpty`). Checked when a follow-up is set up and again when it is due |
| `audiences.<name>.after` | required | When each follow-up is due, counted from the unanswered message: `[1d, 3d, 7d]`. One to eight durations, each later than the one before |
| `audiences.<name>.closingMessage` | `false` | The last follow-up is a closing note that leaves the door open and asks nothing |

The first audience whose `when` holds is used. A reply from the customer ends the follow-ups; the next message to them starts again. One silence gets one run of follow-ups: after the last step nothing more is sent until the customer writes. A later step keeps its spacing from when the step before it ran, so a follow-up that waited for approval does not bunch up with the next. A follow-up waits while a draft on the thread is still waiting for approval. A thread with a scheduled message still to send (not a campaign send) gets no follow-up until it has gone: that message is the next thing the customer hears, and the follow-ups count from it.

`checkIns` lets the agent set its own times to come back with `system:checkin:set` (a purpose and a time) and clear them with `system:checkin:clear`. A check-in stores what to look at, never a message. The customer's reply does not cancel it, and the agent can move it by setting the same key again. Where `behavior.conversation.namedDelayFollowUp` is on, a check-in set on the turn counts as the later follow-up, in place of the scheduled message. The named-delay rule does not apply on a follow-up turn.

| Key | Default | Meaning |
|-----|---------|---------|
| `enabled` | `false` | Gives the agent the two check-in tools |
| `maxAhead` | `30d` | Furthest ahead a check-in may be set |
| `maxSilentDefers` | `3` | How many times in a row the agent may move a check-in on its own turn without sending anything. Past that the thread goes to the team |

A duration is a number and a unit: `36h`, `1d`, `3 days`, `2w`. `parseFollowUpDuration` returns its milliseconds.

`policies.messages.followUp.requiresApproval` decides whether a message written on a follow-up turn waits for approval. Unset, it follows `policies.messages.send.requiresApproval`.

Follow-up turns need `system:message:send`, and the agent may always skip on one. A scheduled message (`sendAt`) is still the tool for fixed words at a fixed time, such as a reminder of an appointment.

#### Options

`options` lists the config paths a workplace may change on the agent settings page. An entry is a path, or `{ path, min, max, maxItems }`:

```yaml
options:
  - behavior.followUps.noReply.enabled
  - behavior.followUps.checkIns.enabled
  - behavior.followUps.noReply.audiences.new_enquiries.enabled
  - { path: behavior.followUps.noReply.audiences.new_enquiries.after, min: 4, max: 336, maxItems: 4 }
  - policies.messages.followUp.requiresApproval
```

`min` and `max` bound a number. On an audience's `after` list they bound each step in hours, and `maxItems` is the most steps a workplace may set (six when omitted). A workplace can always add message approval; it can remove approval only when the path is listed.

### Settings

`settings` declares install-scoped values. A setting never prints itself: templates reference it with [Liquid](https://liquidjs.com/) by its exact key.

```yaml
settings:
  - key: STUDIO_MANAGER_NAME
    label: Agent name
  - key: STUDIO_TIMEZONE
    label: Studio timezone
    default: Australia/Sydney
prompts:
  system: |
    {% if STUDIO_MANAGER_NAME %}You are {{ STUDIO_MANAGER_NAME }}.{% else %}Do not give yourself a name.{% endif %}
    This club is {{ STUDIO_NAME | default: workplace.name }}.
```

| Field | Meaning |
|-------|---------|
| `key` | Resolved against the install's agent config and env. Templates use this exact name |
| `label` | Shown in the console and to the grader |
| `default` | Value used when the install leaves the setting blank |

Each declared key holds the install value after `default`; a blank value is `nil`, so `{% if %}` and `| default:` behave as expected. `workplace.name` is the workplace name. Skill and agent text can also read `state.*` paths (`{{ state.memory.scores.engagement_score }}`); unset renders empty, same as a missing setting. Files cannot be included.

Rendered fields: `prompts.system`, `behavior.persona.name`, `behavior.persona.voice`, `behavior.timezone`, each window's `timezone` and `behavior.prompt`, `timeWindowDefault.prompt`, `routing.guidance`, `collaboration.threadId`, `collaboration.fallback.prompt`, `collaboration.scenarios.*.prompt`, `collaboration.scenarios.*.threadId`, `skills[].description` and `tools[].description`. In skill files: `instructions`, `description`, `tools[].description` and `requires.reason`.

On deploy, a template that fails to parse or names an undeclared variable is an error, and a declared setting nothing references is a warning.

A skill file can declare its own `settings` rows (`key`, `label`, `default`) for values only that skill uses, such as a sales skill's win and loss criteria. They load with the agent's settings, so the install page and playground overrides set them the same way, and `default` fills a blank install value. Only that skill's text can reference them; the agent prompt and other skills cannot. Every skill can reference the agent's settings, so studio-wide values such as the studio name or timezone stay on the agent. When the agent and a skill declare the same key, the agent's row is used.

```yaml
# skills/sales.skill.yml
settings:
  - key: WIN_CRITERIA
    label: Win criteria
    default: They bought a trial pack or membership.
instructions: |
  You sell for {{ STUDIO_NAME }}. Mark the lead won when: {{ WIN_CRITERIA }}
```

Skill settings render only for an agent that uses Liquid setting references.

### Variables

`variables` are prompts the skill forwards onto the agent that loads it. The skill does not store the answers. A workplace-owned skill is filled on that agent's Variables page in the developer console. An app-owned skill is filled on the app install, once for every agent in the workplace that loads it.

`{{key}}` in `instructions` and `tools[].description` is replaced with the saved answer. A `bind` forces that answer onto the named tool argument when the tool runs. `inject: instructions` appends the answer when the instructions do not already contain `{{key}}`.

```yaml
variables:
  - key: calendars
    prompt: Which calendars should this clinic book into?
    description: Exact calendar names, one per line.
    required: true
    bind:
      tool: app:petbooqz:calendar_slots_availability_list
      input: calendars
  - key: reasonGuidance
    prompt: How should the appointment reason be written?
    description: For example, all capitals, or a code such as CHECKUP.
    inject: instructions
instructions: |
  Search only these calendars: {{calendars}}
  Write the reason like this: {{reasonGuidance}}
```

`guidance`, `emptyGuidance` and `role: persona_name` on a setting row are deprecated. An agent that still uses them and has no Liquid setting references keeps the older behavior, where every setting prints under "Workplace settings". Mixing them with Liquid references is a deploy error.

### Routing

With `routing.enabled`, a router model step runs once per turn, before the main model. It reads the skill descriptions, Liquid `guidance` (with live `state.*` values injected), and the recent messages. It returns `{ skills, reason }` limited to the declared skill handles. The harness loads those skills before the main model runs, and `system:skill:load` is not offered.

```yaml
routing:
  enabled: true
  fallback: [sales]
  guidance: >-
    Determine the customer from membership status:
    {{ state.crm.member.membership_status | default: "empty" }}.
    Use that plus this conversation to pick skills.
```

`routing.guidance` renders at router time so `{{ state.crm… }}` is the current person, not a value baked at deploy. A leftover `signals:` list is ignored.

| Field | Meaning |
|-------|---------|
| `enabled` | Turn on the router step |
| `guidance` | How to pick skills. Router prompt only. Liquid can inject `state.*` |
| `fallback` | Skills loaded when the router returns nothing or fails. Must be declared in `skills` |
| `model` | Router model. Defaults to `runtime.model` |

`guidance` never reaches the main prompt. Write the routing judgement into `guidance` and each `skills[].description`.

### Validation

```ts
import { validateAgentYAMLV3, AgentYAMLV3Schema } from 'skedyul/schemas/agent-schema-v3'

const result = validateAgentYAMLV3(yamlObject)
```

`validateAgentYAMLV3` also checks `routing`: `fallback` may only name declared skills. `validateAgentRouting(agent)` is that same check for callers that already have a parsed agent.

### CLI

```bash
skedyul agents deploy --file ./agents/booking.yaml --workplace <subdomain>
skedyul agents publish --version <id> --workplace <subdomain>
skedyul chat --agent booking --workplace <subdomain>
```

See [CLI reference](./cli.md#agents-skedyul-agents).

### Accepted but not implemented

These keys still parse so existing YAML validates. Each is marked `Not implemented` on the schema: setting them changes nothing.

| Key | Use instead |
|-----|-------------|
| `events.emits`, `events.waits`, `events.cancels`, `events.cancelCondition` | Thread events and workflow bindings. `events.subscribes` and `events.condition` register the agent's event subscriptions |
| `memory` | No replacement |
| `prompts.recovery`, `prompts.followUp` | `prompts.system` |
| `behavior.responses.messageSplitting` | `behavior.responses.maxImmediate` |
| `sandbox.enabled` | The caller (playground, scenario replay, CLI) chooses sandbox mode |
| `skills[].instructions` | The skill file |
| `skills[].enabled` | Remove the skill from `skills` |

---

## Skills

Skills bundle instructions and tool definitions. Agents load skills dynamically via `system:skill:load`.

Reference a workplace skill by its handle. Reference a skill provided by an installed app with `@app-handle/skills/skill-handle`. The app handle is the integration's handle (`acme`), and the skill handle is the handle declared in that app's `provision.skills`.

```yaml
skills:
  - skill: booking
    description: Workplace booking flow
    alwaysLoad: true
  - skill: "@acme/skills/booking"
    description: Load when the caller wants an appointment
```

`alwaysLoad: true` pre-seeds that skill before the first model step. Omit it and the agent loads the skill with `system:skill:load`.

`system:skill:load` takes that same reference as `name`.

### Skill YAML v2

```yaml
# skills/scheduling.yaml
$schema: https://skedyul.com/schemas/skill/v2
handle: scheduling
name: Appointment Scheduling
description: Find availability and book appointments

instructions: |
  When scheduling:
  1. Confirm the patient's preferred dates
  2. Check availability before offering times
  3. Confirm all details before booking

tools:
  - tool: list_availability
    description: List open appointment slots
    fields:
      - name
      - starts_at
    requiresApproval: false
  - tool: create_appointment
    description: Book a confirmed appointment
    requiresApproval: true
    constraints:
      maxCallsPerRun: 1
      idempotent: false

state:
  crm:
    patient:
      track:
        - appointment_time
      see:
        - name
        - phone
  scratchpad:
    own:
      - plan

examples:
  - input: "I need an appointment next Tuesday"
    output: "I can check Tuesday availability. Morning or afternoon?"
```

`state` is the parent for durable skill state. `state.crm` is the person record (filter/sort). `state.memory` is harness-owned thread bags (previous values; the model cannot forge the keys). `state.scratchpad` is model working notes. Verbs: `track` = pull + push, required every turn; `own` = pull + push; `see` = pull only; `set` = push only. Top-level `fields` is a deprecated alias of `state.crm`. `ownedFields` / `requiredWrites` remain as further aliases of `own`/`set` and `track`.

### Skill tool definition (v2)

| Field | Description |
|-------|-------------|
| `tool` | Tool name |
| `description` | Override description for the agent |
| `arguments` | Named JSON Schema properties the model fills. For `system:math:evaluate` this is the input schema (type, description, default, minimum, maximum). |
| `constants` | Numbers or booleans the model never sees. Merged into `math.evaluate` scope; a colliding argument name loses to the constant. |
| `fields` | CRM list field handles to hydrate (for example `name`, `kind`). Omit to hydrate every field. |
| `overrides` | Default input overrides. For `system:math:evaluate`: `expression` (mathjs formula), `assign` (full state path → `$value` or a mathjs expression using `value` and constants). Deprecated: `applyOn` plus short field names. |
| `sandbox.mock` | Mock response for sandbox testing |
| `requiresApproval` | When true, a thread run halts before this tool executes until a person approves or rejects it. Playground and other sandbox runs do not halt: they run the tool and label the call Auto approved. |
| `constraints` | `maxCallsPerRun`, `idempotent`, `restricted`, `tags` |
| `needs` | Memory ids that must already be filled before this tool runs |
| `requires` | `path` predicates on a state path (`state.crm…` / `state.memory…`), or legacy `crm` / `entities`, plus a `reason`. A failed condition rejects the call with `reason` |

```yaml
state:
  crm:
    member:
      track: [intent_score]
      own: [is_qualified]
  memory:
    scores:
      ttl: 14d
      track: [engagement_score, transparency_score, readiness_score, intent_score]
tools:
  - tool: app:acme:package:list
    requires:
      path:
        - { path: state.crm.member.is_qualified, op: eq, value: true }
      reason: Not qualified yet. Keep discovering; do not name packs or prices.
  - tool: system:math:evaluate
    description: Compute intent_score (Q) from this turn's pillar scores.
    arguments:
      readiness_score:
        type: number
        minimum: 0
        maximum: 1
      transparency_score:
        type: number
        minimum: 0
        maximum: 1
      engagement_score:
        type: number
        minimum: 0
        maximum: 1
      clearance:
        type: boolean
        default: true
    constants:
      transparency_weight: 0.6
      engagement_weight: 0.4
      qualified_threshold: 0.70
    overrides:
      expression: >-
        round(min(max((clearance == false ? 0 : 1) * readiness_score
        * (transparency_weight * transparency_score + engagement_weight * engagement_score),
        0), 1), 2)
      assign:
        state.memory.scores.intent_score: $value
        state.crm.member.intent_score: $value
        state.crm.member.is_qualified: "$value >= qualified_threshold"
```

`system:math:evaluate` runs `math.evaluate` in the harness (no LLM). The model fills `arguments` (short names); `constants` are merged into scope and win on name collisions. `overrides.expression` is the formula. `assign` keys are full state paths: memory paths write on evaluate success; CRM paths merge into this turn's one entity update. Dual-write is listing both destinations. Omitting a pillar argument holds the previous memory value (0 on the first turn). Deprecated: short-key `assign` plus `overrides.applyOn`.

`op` is `eq`, `in` (array `value`), `empty`, or `notEmpty`. `{ entity, field }` still means `state.crm.<entity>.<field>`.

### Memory

A skill can declare memory the harness must have before a later tool or a customer reply. Each entry is a row in thread `AgentMemory` (key `memory:<id>`) with `expiresAt` taken from `ttl`. The model cannot write these keys. This is separate from the scratchpad and from the agent's rolling summary.

Two fillers:

- **CRM.** When `entity` and `match` are set and the install has a live CRM map, one instance whose match field equals the caller (and whose map match field, the remote id, is set) fills the entry. The provider tool does not run.
- **Tool.** Otherwise the named `tool` must succeed. A successful call writes the entry and, when `entity` is mapped, upserts that instance on the remote id.

`needs` on a tool lists only its immediate memory ids. `reply.needs` gates `system:message:send`. A skill that books without texting the customer omits `reply`.

```yaml
memory:
  - id: client
    entity: client
    match: phone
    tool: app:acme:clients_search
    ttl: 2h
  - id: calendars
    tool: app:acme:calendars_list
    ttl: 30m
  - id: slot
    tool: app:acme:calendar_slots_availability_list
    ttl: 10m
  - id: reservation
    tool: app:acme:calendar_slots_reserve
    ttl: 15m

tools:
  - tool: app:acme:clients_search
  - tool: app:acme:calendars_list
    needs: [client]
  - tool: app:acme:calendar_slots_availability_list
    needs: [client, calendars]
  - tool: app:acme:calendar_slots_reserve
    needs: [client, slot]
  - tool: app:acme:calendar_slots_confirm
    needs: [client, reservation]

reply:
  needs: [client]
```

`ttl` is `10m`, `2h`, or `1d`. A phone in the latest user message that differs from the phone stored on the entry expires it. `ownedFields` and `requiredWrites` stay a separate decision: those are fields the model must set. Reading or mirroring a client record is `entity` plus `match` on the memory entry.

### Reply contract

A turn has one reply, and the platform owns it. `system:message:send`, `system:message:skip`, and `system:scratchpad:*` are turn tools: the platform registers them on every customer-facing turn with its own descriptions. Do not list them in a skill's `tools`; a listed copy is ignored and validation warns (`skillTurnToolWarnings`). Write reply wording in `instructions`.

A skill shapes the reply with conditions. Every loaded skill's conditions must pass before the send goes out:

| Key | Condition |
|-----|-----------|
| `requiredWrites` | These fields were written this turn |
| `reply.needs` | These memory ids are filled |
| `reply.requires` | These `crm` conditions hold on the turn-start record; otherwise the send is rejected with `reason` |

```yaml
reply:
  requires:
    crm:
      - { entity: member, field: offer_made, op: notEmpty }
    reason: No offer has been made yet. Keep qualifying instead of sending next steps.
```

`reply.requires` uses the same predicate shape as tool `requires`, and its `entity` must be in `entityPolicies`. A rejected send is guidance: the model rewrites or does the missing work, and the run continues.

### Sections

A skill that covers several stages of a conversation carries every stage's rules on every turn. `sections` lets it load only the stage the saved record is in. Each section is a file in the skill folder and a `when` in `skill.yml`. Everything in `instructions.md` is always loaded.

```
skills/sales/
  skill.yml
  instructions.md          # always loaded
  sections/
    discovery.md           # loaded while its `when` holds
    closing.md
```

```yaml
sections:
  - handle: discovery
    title: Discovery
    when:
      none:
        - { path: state.crm.member.is_qualified, op: eq, value: true }
  - handle: closing
    title: Closing
    when:
      all:
        - { path: state.crm.member.membership_status, op: in, value: [prospect, inactive_member] }
      any:
        - { path: state.crm.member.is_qualified, op: eq, value: true }
        - { path: state.crm.member.offer_made, op: notEmpty }
```

| Key | Purpose |
|-----|---------|
| `handle` | Lowercase letters, digits, `-` and `_`. The file is `sections/<handle>.md` |
| `title` | What the model is told the part is called. Defaults to the handle. Name it the way the rest of the skill refers to it ("Closing (section 8)") |
| `when` | A list of state-path predicates that must all hold, or `{ all, any, none }`: every `all` predicate holds, at least one `any` predicate holds, and not one `none` predicate holds. Same predicate shape as tool `requires.path` |

How a turn uses them:

- When the skill loads, the sections whose `when` holds on the current record, memory and scratchpad go into the prompt after `instructions.md`, in declared order. A note names the parts that were left out.
- When a `system:math:evaluate` result or a record write during the turn makes another section's `when` hold, that section's text comes back in that tool result under `skillPartsNowLoaded`. An evaluate result counts before the write that stores it: fields it assigns to `state.crm.*` are read as already set. A section already loaded stays for the rest of the turn.
- More than one section can be loaded at once, and a state that matches none loads `instructions.md` alone. Keep rules that any state can need in `instructions.md`, and write `when` so that a state which can reach a part within one turn loads it.
- The run records which sections it loaded, in load order, next to the skills it ran with.

In the stored skill the text of each section sits inside `instructions`, between `<!-- section:<handle> -->` and `<!-- /section:<handle> -->`, so a reader that does not know about sections still gets the whole skill. The markers can also be written straight into `instructions.md` in place of the files. Do that when the app may still be deployed to a platform version from before sections: it ignores the markers and the `sections` key and loads the whole skill, where it would not read `sections/` files at all. Section text with no entry in `sections`, or an entry with no text, fails the compile. Sections are rendered with the same templates as the rest of the instructions, from the state at the start of the turn.

### Tool approval

Set `requiresApproval: true` on a skill tool to halt that call inside a thread. A stored agent tool reference with the same flag is honored when the flag is present. `policies.tools.externalRequiresApproval: true` does the same for every MCP tool on the agent, and `policies.tools.systemRequiresApproval: true` does it for system tools. Omitted flags do not halt existing agents.

The run waits on the same agent execution until someone approves or rejects, or until the approval timeout. A timeout is a rejection. Approve runs the tool and continues that run. Reject does not run it; the model sees the denial and can reply or choose another tool. Several gated calls in one step wait together, then one continuation covers all of them. Message send and schedule stay on the message approval path and are not halted here.

Sandbox runs, including the agent playground, auto-approve. The tool still runs, and the thread shows Auto approved with no buttons.

### Helpers

```ts
import { defineSkill, validateSkillYAML, formatSkillInstructions } from 'skedyul'
import type { SkillYAML } from 'skedyul/skills/types'
```

---

## Workflow YAML v2

Event-driven workflows with steps, conditions, and Liquid templating.

```yaml
# workflows/send-reminder.yaml
$schema: https://skedyul.com/schemas/workflow/v1
handle: send_reminder
name: Send Appointment Reminder
description: Sends a reminder 24h before an appointment

inputs:
  appointmentId:
    type: string
    required: true

events:
  subscriptions:
    - event: thread.message.created
      conditions:
        channel: sms

steps:
  fetch_appointment:
    service: crm
    cmd: get
    inputs:
      model: appointment
      id: "{{ inputs.appointmentId }}"

  send_sms:
    service: messaging
    cmd: send
    needs: [fetch_appointment]
    inputs:
      to: "{{ steps.fetch_appointment.output.patient_phone }}"
      body: "Reminder: appointment tomorrow at {{ steps.fetch_appointment.output.time }}"

runtime:
  durable: true
  timeout: 5m
```

### Step fields

| Field | Description |
|-------|-------------|
| `service` / `cmd` | Service and command to invoke |
| `needs` | Step dependencies (DAG) |
| `inputs` | Literal values or Liquid templates |
| `condition` | Skip step if condition is false |
| `retry` | `attempts`, `backoff` (`linear` / `exponential`) |
| `timeout` | Step timeout (e.g. `30s`, `5m`) |

### CLI

```bash
skedyul workflows deploy --file ./workflows/send-reminder.yaml --workplace <subdomain>
skedyul workflows validate --file ./workflows/send-reminder.yaml
skedyul workflows run send_reminder --input appointmentId=abc --workplace <subdomain> --wait
```

### Provision workflows (UI automation)

Separate from YAML v2 — defined in `provision.ts` via `defineWorkflow()` for page-action automation templates:

```ts
defineWorkflow({
  handle: 'provision_number',
  label: 'Provision Number',
  path: './workflows/provision-number.yaml',
  actions: [/* ... */],
})
```

---

## Compiler

Compile YAML to intermediate representation (IR) for validation and deployment:

```ts
import { compileAgent, compileWorkflow } from 'skedyul'

const agentResult = compileAgent(agentYaml, { skillResolver })
const workflowResult = compileWorkflow(workflowYaml)
```

IR includes resolved skills, tools, policies, required permissions, estimated tokens, and workflow step ordering with cycle detection.

---

## Context system

Unified agent context for sandbox and production:

```ts
import {
  buildAgentContext,
  formatContextForPrompt,
  getContextByHandle,
  getContextByModel,
} from 'skedyul'
```

Context includes CRM data, sender info, thread participants, subscriptions, and associations. Use `skedyul chat --mock-context` for local testing.

---

## Thread events & triggers

### Thread events

```ts
import {
  ThreadEventTypeSchema,
  ThreadEventSchema,
  EventsConfigSchema,
} from 'skedyul'
```

Event types include `thread.message.*`, `thread.attachment.received`, `thread.participant.*`, `thread.context.changed`, `thread.workflow.*`, and `custom.*`.

### Triggers (workflow bindings)

```ts
import {
  resolveInputMappings,
  evaluateTemplate,
  evaluateCondition,
  matchesTrigger,
} from 'skedyul'
```

Triggers map event payloads to workflow inputs using Liquid templates and conditions.

### App events (integration catalog)

Declare events your app emits via `event.create`:

```ts
export default defineConfig({
  events: [
    { name: 'customer.sync', description: 'Customer data synced from external system' },
  ],
})
```

Emit from tools or test via CLI:

```bash
skedyul event create customer.sync '{"customers":[]}' --workplace <subdomain>
```

### Signals (install-time subscriptions)

In `provision.ts`, signals subscribe workplaces to workflows on install:

```ts
// provision.ts
signals: [
  {
    handle: 'new_booking',
    label: 'New Booking',
    workflowHandle: 'send_confirmation',
  },
]
```

---

## Scheduling & time windows

Workflow-safe scheduling functions (usable in Temporal workflows):

```ts
import {
  calculateWaitTime,
  isTimeInWindowSlot,
  isTimeInWindowPolicy,
} from 'skedyul/scheduling'
```

### `calculateWaitTime` relative `from`

Relative mode accepts an optional `from` (ISO datetime or `Date`) as the base for the delay instead of wall-clock `now`. Use this to chain cadence messages so each step is relative to the previous message’s `scheduledAt`:

```ts
const msg4 = calculateWaitTime(
  {
    mode: 'relative',
    amount: 32,
    unit: 'hours',
    windows: [{ days: ['monday' /* … */], startTime: 12, endTime: 20, timezone: 'Australia/Melbourne' }],
  },
  workflowStart,
)

const msg5 = calculateWaitTime(
  {
    mode: 'relative',
    amount: 28,
    unit: 'hours',
    from: msg4.scheduledAt, // gap after msg4, not after workflow start
    windows: [{ days: ['monday' /* … */], startTime: 14, endTime: 20, timezone: 'Australia/Melbourne' }],
  },
  workflowStart,
)
```

`waitTime` is always milliseconds from wall-clock `now` until `scheduledAt` (for Temporal sleeps). Without `from`, relative delays use `now` as the base (cumulative-from-start cadences).

In workflow YAML, `skedyul/threads` `message.send` schedule input supports the same field:

```yaml
schedule:
  mode: relative
  unit: hours
  amount: 28
  from: "{{ steps.cadence-message-4.outputs.response.scheduledAt }}"
  windows:
    - days: [monday, tuesday, wednesday, thursday, friday, saturday, sunday]
      startTime: 14
      endTime: 20
      timezone: Australia/Melbourne
```

Agent v3 `behavior.timeWindows` define named policies referenced in `behavior.scheduling`. A window without `timezone` uses `behavior.timezone`. Re-exported Zod schemas: `TimeWindowBehaviorSchema`, `TimeWindowPoliciesSchema`.

---

## Memory (SDK)

SDK-side memory service for testing and tooling:

```ts
import { MemoryService, InMemoryStore, createInMemoryService } from 'skedyul'
```

Agent YAML `memory` blocks are schema-valid but **not yet implemented** at runtime.

---

## Testing agents locally

```bash
# Interactive chat with SSE
skedyul chat --agent booking --workplace <subdomain>

# Sandbox mode (mocked tool responses from skill definitions)
skedyul chat --agent booking --workplace <subdomain> --sandbox

# Custom mock context
skedyul chat --agent booking --workplace <subdomain> --mock-context ./fixtures/context.json
```

---

## Related docs

- [CLI reference](./cli.md) — deploy, publish, versions, A/B, rollback
- [Configuration](./configuration.md) — `agents`, `events`, `signals` in config
- [Tools](./tools.md) — tool handlers agents invoke
- [Core API](./core-api.md) — `ai.generateObject`, `event.create`
