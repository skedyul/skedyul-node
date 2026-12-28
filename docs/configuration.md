# Configuration

The `skedyul.config.ts` file defines your app's structure, including tools, webhooks, models, channels, and environment variables. This configuration is used during deployment to provision resources in the Skedyul platform.

## Basic Structure

```ts
// skedyul.config.ts
import { defineConfig } from 'skedyul'
import pkg from './package.json'

export default defineConfig({
  name: 'My Integration',
  version: pkg.version,
  description: 'Description of what this app does',
  computeLayer: 'serverless',

  // Tool and webhook registries
  tools: import('./src/registries'),
  webhooks: import('./src/registries'),

  // Provision configuration (aggregates all modular configs)
  provision: import('./provision'),
})
```

---

## SkedyulConfig

The top-level configuration interface:

```ts
interface SkedyulConfig {
  // Identity
  name: string
  version?: string
  description?: string

  // Runtime
  computeLayer?: 'dedicated' | 'serverless'
  defaultPort?: number
  maxRequests?: number | null
  ttlExtendSeconds?: number
  cors?: CorsOptions
  coreApi?: CoreApiConfig

  // Registries (object or dynamic import)
  tools?: ToolRegistry | Promise<{ toolRegistry: ToolRegistry }>
  webhooks?: WebhookRegistry | Promise<{ webhookRegistry: WebhookRegistry }>

  // Lifecycle hooks
  hooks?: ServerHooks

  // Declarative config
  provision?: ProvisionConfig | Promise<{ default: ProvisionConfig }>
  agents?: AgentDefinition[]
  events?: AppEventDefinition[]

  // Build & rate limits
  build?: { external?: string[] }
  queues?: QueueRegistry
  sequencers?: SequencerRegistry
}
```

### Compute Layers

| Layer | Description | Use Case |
|-------|-------------|----------|
| `dedicated` | Long-running HTTP server (Docker/ECS) | High-traffic apps, persistent connections |
| `serverless` | AWS Lambda handler | Low-traffic apps, cost optimization |

---

## Project Structure

The recommended project structure uses modular, file-based configuration:

```
my-app/
├── skedyul.config.ts          # App metadata + imports
├── provision.ts               # Aggregates all modular configs
├── env.ts                     # Environment variables
├── crm/
│   ├── index.ts               # Re-exports models + relationships
│   ├── relationships.ts       # Model relationships
│   └── models/
│       ├── index.ts
│       └── my-model.ts
├── channels/
│   ├── index.ts
│   └── my-channel.ts
├── pages/
│   ├── index.ts
│   ├── navigation.ts          # Root navigation
│   └── settings/
│       └── page.ts
└── src/
    └── registries.ts          # Tools and webhooks
```

---

## Provision Config

Aggregates all modular config files for the app:

```ts
// provision.ts
import type { ProvisionConfig } from 'skedyul'

import env from './env'
import { models, relationships } from './crm'
import * as channels from './channels'
import * as pages from './pages'
import navigation from './pages/navigation'

const config: ProvisionConfig = {
  env,
  navigation,
  models: Object.values(models),
  channels: Object.values(channels),
  pages: Object.values(pages),
  relationships,
  signals,   // Optional: install-time event subscriptions
}

export default config
```

### Entities (CRM map contracts)

Declare external payload shapes that workplaces map to CRM at install time.
Entities are **not** shared models — the app does not write CRM through them.
Optional entity field `definition` is a global FieldDefinition handle (for
example `calendar/recurrence`, `calendar/series_id`, or `phone`) that install
apply attaches when it creates or retargets the mapped workplace field. Core
looks this up by handle; do not mint a private definition.
Workflows apply maps with an app-handle Liquid filter:

```liquid
{{ inputs.data | acme: "format", "member" }}
{{ "model_handle" | acme: "config", "member" }}
{{ "model_handle" | acme: "present", "member" }}
{{ "model_handle_plural" | acme: "config", "member" }}
{{ "model_label" | acme: "config", "member" }}
```

| Op | Left-hand side | Returns |
| --- | --- | --- |
| `format` | Entity/envelope payload | CRM upsert fields (pass-through when map unset) |
| `config` | Config key (see below) | Mapped value, or `null` when unset |
| `present` | Config key | `true` when that config value is non-blank, else `false` |

Common `config` keys:

| Key | Returns |
| --- | --- |
| `model_handle` | Target CRM model handle |
| `model_handle_plural` | Target CRM model plural handle (for instance URLs) |
| `model_label` | Target CRM model display name |
| `match_id` / `match_field_handle` | Match field handle |
| `match_fields` | Array of match field handles |
| `relationship.<handle>` | Mapped relationship target field handle |

Use `present` (or assign `config` then compare) in step `if` conditions. liquidjs cannot parse a comparison glued onto multi-arg filter args:

```yaml
# Valid — config-only gate
if: "{{ 'model_handle' | acme: 'present', 'member' }}"

# Valid — config + other inputs
if: "{% assign member_match_id = 'match_id' | acme: 'config', 'member' %}{{ member_match_id != blank and inputs.data.member.external_id != blank }}"

# Invalid liquidjs — do not write this. Use `present` or assign-then-compare.
if: "{{ 'match_id' | acme: 'config', 'member' != blank }}"
```

Step `if` is a **condition**, evaluated once (not pre-rendered as an output template). Top-level `and` / `or` between filter calls are combined by the runner after each atom is evaluated:

```yaml
if: "{{ 'model_handle' | acme: 'present', 'member' and 'match_id' | acme: 'present', 'member' and steps.build-payload.outputs.response.data != blank }}"
```

You can also chain the built-in `is_present` filter on any value:

```liquid
{{ "match_id" | acme: "config", "member" | is_present }}
```

`present` and `config` resolve from the **current workflow run's app-install scope**, not from a string left-hand side (`'model_handle'`). Event-triggered parents get that scope from the install that emitted the event. A child started with `type: workflow` + `run: "@acme/sync-child"` (or `run: handle`) **inherits the parent's install** onto the child run — including nested grandchildren — so the same filters work in child step `if`s, step inputs, and `liquid.render` templates even when the child has no `context.event`.

If inherit is missing, the engine also accepts `inputs.data.appInstallationId` or `inputs.appInstallationId`. It does not invent an install for a manual/test parent. A namespaced CRM filter with no install scope **fails the step** (it does not skip-as-false). Leftover unparseable Liquid in an `if` also fails the step. `| config', 'entity' != blank` stays invalid.

Parent and child must agree on map presence: map exists → both `present` true; no map → both `present` false.

```ts
// provision/entities/member.ts
import { defineEntity } from 'skedyul'

export default defineEntity({
  handle: 'member',
  label: 'Member',
  fields: [
    { handle: 'external_id', label: 'External ID', isUnique: true, required: true },
    { handle: 'first_name', label: 'First Name' },
    { handle: 'email', label: 'Email', definition: 'email' },
  ],
  contextFields: [
    {
      handle: 'membership_status',
      label: 'Membership Status',
      options: ['prospect', 'trial_member', 'member', 'inactive_member'],
    },
  ],
})
```

Optional `tools` binds a short MCP tool name to a platform situation. Core
looks up the mapped entity for the page model and invokes only declared keys.
Omit a key to skip that situation. Values are the app tool handle (not
`app:{handle}:…`).

| Situation | When | Input schema |
| --- | --- | --- |
| `calendarWindowPull` | CRM LIST calendar view, before reading instances | `CalendarWindowPullInput` |

This is the same pattern as channel `capabilities.messaging.send` +
`MessageSendInput`: the app names the tool; the platform builds a typed
payload. See [Tools](./tools.md#platform-calendar-window-pull).

```ts
defineEntity({
  handle: 'calendar_event',
  label: 'Calendar Event',
  fields: [/* ... */],
  tools: { calendarWindowPull: 'pull_meetings_window' },
})
```

```ts
// provision/index.ts
entities: [member, membership, booking, event],
```

### Setup steps (`provision.setup`)

Optional install checklist. When declared, the platform seeds `AppInstallSetupStep`
rows on each installation and exposes them via the `setup.*` Core API and the
app's Setup page (an `InstallSetupPanel` block).

`kind: 'crm'` steps are completed in **Settings → CRM → Sources**, not on app
pages: the checklist links there, the workplace maps the step's `entities` and
turns on its live updates (`workflowHandles`), and the step reads its status
back (READY once every entity is mapped and its workflow triggers are wired).
Apps don't declare CRM mapping cards on their own pages.

```ts
// provision/setup.ts
import { defineSetupStep } from 'skedyul'

export default [
  defineSetupStep({
    handle: 'request_access',
    label: 'Request Access',
    kind: 'app',
    capabilities: ['access.requested'],
  }),
  defineSetupStep({
    handle: 'setup_members',
    label: 'Set up Members',
    kind: 'crm',
    requires: ['request_access'],
    entities: ['member'],
    // Live updates for this step, turned on in CRM Sources
    workflowHandles: ['sync-member-from-webhook'],
    listenToCrm: true,
    capabilities: ['crm.member', 'realtime.member'],
  }),
]
```

| Field | Description |
|-------|-------------|
| `handle` | Stable step id (unique per app) |
| `label` / `description?` | UI copy |
| `kind` | `app` \| `crm` \| `realtime` \| `env` |
| `requires?` | Prerequisite step handles |
| `entities?` | CRM entity handles (CRM steps), mapped in CRM Sources |
| `workflowHandles?` | Bundled workflows the step's live updates use |
| `envKeys?` | Env keys this step depends on |
| `listenToCrm?` | Receive `install.setup.crm_changed` + `hooks.setup.revalidate` |
| `listenToEnv?` | Receive `install.setup.env_changed` + `hooks.setup.revalidate` |
| `capabilities?` | Keys unlocked when step status is `READY` |

Apps without `provision.setup` keep the existing env / OAuth / default page path.

### Signals

Signals subscribe workplaces to workflows when the app is installed:

```ts
signals: [
  {
    handle: 'booking_confirmed',
    label: 'Booking Confirmed',
    workflowHandle: 'send_confirmation',
  },
]
```

#### Contact signal `dataBlocks` and CRM instance links

Workflows that call `contact.signal.create` may include `metadata.dataBlocks` for rich UI
(profile / dateTime cards). To deep-link into CRM instances **only while** that entity’s
App CRM map targets a model, emit `link.entityHandle` + `link.recordId` (and optionally
`modelHandle` / `modelHandlePlural` / `modelLabel` from `| acme: "config"`):

```yaml
metadata:
  appInstallationId: "{{ inputs.data.appInstallationId }}"
  dataBlocks:
    - type: profile
      title: Details
      fields:
        - label: Class
          value: "{{ inputs.data.booking.class_name }}"
          link:
            entityHandle: class
            recordId: "{{ steps.upsert-class.outputs.response.results[0].instanceId }}"
            modelHandle: "{{ 'model_handle' | acme: 'config', 'class' }}"
            modelHandlePlural: "{{ 'model_handle_plural' | acme: 'config', 'class' }}"
```

UI behavior:

- Links with `entityHandle` navigate only when the workplace’s current App CRM map for that
  entity has a `targetModelHandle` (re-checked on open — unmapping removes links without
  rewriting old signals).
- Include `metadata.appInstallationId` (from the app event envelope) so the UI can load the
  map overview for that install.
- Agent/tool `dataBlocks` that omit `entityHandle` and already set full CRM `modelHandle` /
  `recordId` continue to link as before.

---

## App events catalog

Declare events your app emits via `event.create` (for UI documentation and CLI testing):

```ts
export default defineConfig({
  // ...
  events: [
    {
      name: 'customer.sync',
      description: 'Customer records synced from external system',
    },
    {
      name: 'order.created',
      description: 'New order placed',
    },
  ],
})
```

Emit from tools:

```ts
import { event } from 'skedyul'

await event.create('customer.sync', { customers: [...] })
```

Test via CLI: `skedyul event create customer.sync '{}' --workplace <subdomain>`

---

## Lifecycle hooks

Define hooks inline in config (used by `server.create()`):

```ts
export default defineConfig({
  // ...
  hooks: {
    install: installHandler,
    provision: provisionHandler,
    uninstall: uninstallHandler,
    oauth_callback: oauthCallbackHandler,
    refresh_token: refreshTokenHandler,
  },
})
```

See [Lifecycle hooks](./lifecycle-hooks.md).

---

## Build configuration

Control how `skedyul build` bundles your integration:

```ts
export default defineConfig({
  // ...
  build: {
    external: ['twilio', 'stripe'],  // Exclude from bundle
  },
})
```

---

## Rate-limit queues

Define queues for `queuedFetch` — see [Rate-limit queues](./rate-limit-queues.md):

```ts
export default defineConfig({
  // ...
  queues: {
    stripeApi: {
      scope: 'provision',
      maxConcurrent: 5,
      minTime: 100,
      maxRetries: 3,
    },
  },
})
```

---

## Sequencers

Optional timestamp-aware ordering and short-lived locks — see [Sequencer](./sequencer.md):

```ts
export default defineConfig({
  // ...
  sequencers: {
    memberSync: {
      scope: 'install',
      enabled: true,
      lockTtlMs: 60_000,
    },
  },
})
```

---

## Environment Variables

Define environment variables using `defineEnv`:

```ts
// env.ts
import { defineEnv } from 'skedyul'

export default defineEnv({
  EXTERNAL_API_KEY: {
    label: 'API Key',
    scope: 'provision',      // 'provision' or 'install'
    required: true,
    visibility: 'encrypted', // 'visible' or 'encrypted'
    description: 'Your API key from the external service',
    placeholder: 'sk_live_xxxxx',
  },
  BASE_URL: {
    label: 'API Base URL',
    scope: 'provision',
    required: false,
    visibility: 'visible',
    placeholder: 'https://api.example.com',
  },
})
```

### Environment Variable Definition

```ts
interface EnvVariableDefinition {
  label: string                   // Display label
  scope: 'provision' | 'install'  // When collected
  required?: boolean              // Is this required?
  visibility: 'visible' | 'encrypted'
  placeholder?: string            // Input placeholder
  description?: string            // Help text
}
```

### Scopes

| Scope | When Collected | Use Case |
|-------|----------------|----------|
| `provision` | App version deployment | Shared API keys, service configs |
| `install` | User installation | Per-user credentials, workspace IDs |

### Visibility Options

| Visibility | Behavior |
|------------|----------|
| `visible` | Shown in plain text, stored unencrypted |
| `encrypted` | Hidden during input, stored encrypted |

---

## Models

Define models using `defineModel` in separate files:

```ts
// crm/models/compliance-record.ts
import { defineModel } from 'skedyul'

export default defineModel({
  handle: 'compliance_record',
  label: 'Compliance Record',
  labelPlural: 'Compliance Records',
  labelTemplate: '{{ status }} - {{ created_at }}',
  description: 'Tracks compliance status',
  scope: 'internal',           // models are app-owned

  fields: [
    {
      handle: 'status',
      label: 'Status',
      type: 'string',
      required: true,
      owner: 'app',
      definition: {
        limitChoices: 1,
        options: [
          { label: 'Pending', value: 'pending', color: 'yellow' },
          { label: 'Approved', value: 'approved', color: 'green' },
          { label: 'Rejected', value: 'rejected', color: 'red' },
        ],
      },
    },
    {
      handle: 'document_url',
      label: 'Document URL',
      type: 'string',
      required: false,
      owner: 'app',
      section: 'documents', // optional UI field section (find-or-create)
    },
    {
      handle: 'reviewed_at',
      label: 'Reviewed At',
      type: 'date_time',
      required: false,
      owner: 'app',
    },
  ],
})
```

Optional field `section` is a workplace-scoped handle that groups fields in CRM visualization UIs (model node, list chips, Add Field). See [CRM schema — Field sections](./crm-schema.md#field-sections-visualization).

Field options take `label` and `value`, plus optional `color` and `icon`. `icon` is a Lucide icon name in PascalCase (e.g. `Dumbbell`), and UIs fall back to the color dot when it is unset. See [CRM schema — Field options](./crm-schema.md#field-options).

### Model Scopes

| Scope | Description | Use Case |
|-------|-------------|----------|
| `internal` | App-owned data **shared across installs** of this app version. Rows live in the app-owner workplace. | Phone numbers, email domains, provider app credentials |

Records that belong to the workplace's own CRM (contacts, appointments, a connected calendar and its sync token) are **not** models. Declare them as entities; the workplace maps them in Settings → CRM → Sources. `instance.list/create/update('<entity>')` resolves the mapped workplace model.

### Field Types

| Type | Description |
|------|-------------|
| `string` | Short text |
| `long_string` | Long text / textarea |
| `number` | Numeric value |
| `boolean` | True/false |
| `date` | Date only |
| `date_time` | Date and time |

### Field Owner

| Owner | Description |
|-------|-------------|
| `app` | App controls this field |
| `workplace` | User provides this data |

### Models Index

```ts
// crm/models/index.ts
export { default as complianceRecord } from './compliance-record'
export { default as phoneNumber } from './phone-number'
```

---

## Relationships

Define relationships between models:

```ts
// crm/relationships.ts
import type { RelationshipDefinition } from 'skedyul'

const relationships: RelationshipDefinition[] = [
  {
    source: {
      model: 'phone_number',
      field: 'compliance_record',
      label: 'Compliance Record',
      cardinality: 'many_to_one',
      onDelete: 'restrict',
    },
    target: {
      model: 'compliance_record',
      field: 'phone_numbers',
      label: 'Phone Numbers',
      cardinality: 'one_to_many',
      onDelete: 'none',
    },
  },
]

export default relationships
```

### Cardinality Values

| Cardinality | Description |
|-------------|-------------|
| `one_to_one` | Single reference on both sides |
| `one_to_many` | Single to multiple |
| `many_to_one` | Multiple to single |
| `many_to_many` | Multiple on both sides |

### On-delete values

| `onDelete` | Description |
|------------|-------------|
| `none` | No action (default) |
| `cascade` | Delete related records |
| `restrict` | Block deletion while references exist |
| `set_null` | Clear the relation field on related records |

### CRM Index

```ts
// crm/index.ts
export * as models from './models'
export { default as relationships } from './relationships'
```

---

## Consent

Declare consent dimensions with `defineConsent` and pass them on `provision.consent`. A workplace binds each dimension to installed channels. Unbound dimensions do nothing. `purpose` defaults to `marketing`.

```ts
import { defineConfig, defineConsent } from 'skedyul'

const consent = defineConsent({
  dimensions: [
    { handle: 'email', label: 'Email', identifierKind: 'email', purpose: 'marketing' },
    { handle: 'sms', label: 'SMS', identifierKind: 'phone', purpose: 'marketing' },
  ],
})

export default defineConfig({
  name: 'Acme',
  provision: { consent },
})
```

Report a change with `consent.apply`. `status: null` does not write. `opt_out` on a marketing dimension denies marketing only, so service messages on that channel still send. See [Core API](./core-api.md#consent).

Channel fields map the address used to find the subscription. Opt-in is not a channel field.

## Channels

Define communication channels using `defineChannel`:

```ts
// channels/phone.ts
import { defineChannel } from 'skedyul'

export default defineChannel({
  handle: 'phone',
  label: 'Phone',
  icon: 'Phone',

  fields: [
    {
      handle: 'phone',
      label: 'Phone Number',
      identifier: true,
      definitionHandle: 'phone',
      visibility: {
        data: true,
        list: true,
        filters: true,
      },
    },
  ],

  capabilities: {
    messaging: {
      label: 'SMS',
      icon: 'MessageSquare',
      receive: 'receive_sms',
      send: 'send_sms',
      // Prefer { send, get_status } when the provider supports externalChunkId status polling
      send_batch: {
        send: 'send_sms_batch',
        get_status: 'get_sms_bulk_status',
      },
      // Legacy: send_batch: 'send_sms_batch' (string = send tool only)
    },
    voice: {
      label: 'Voice',
      icon: 'PhoneCall',
      receive: 'receive_call',
      send: 'make_call',
    },
  },
})
```

`capabilities.messaging.send_batch` may be:

| Shape | Meaning |
|-------|---------|
| `string` | Tool handle for bulk send only |
| `{ send, get_status }` | Bulk send tool + status-poll tool (`MessageBulkStatus*` schemas). Send must return `externalChunkId`; status tool accepts that id and returns per-recipient rows. |

`capabilities.messaging.initiation` says who may start a conversation:

| Value | Meaning |
|-------|---------|
| `business` (default) | The workplace can start a thread with anyone it has an identifier for (phone, email). |
| `contact` | The person must message the channel first. New threads only offer people with an existing subscription on that channel, threads to unknown identifiers are refused, and bulk sends (`send_batch`, cohorts) are disabled. Use it for channels whose identifiers only exist after an inbound message, such as Page- or account-scoped messaging IDs. |

```ts
capabilities: {
  messaging: {
    label: 'Instagram',
    receive: 'receive_instagram',
    send: 'send_instagram',
    initiation: 'contact',
  },
},
```

#### Messaging windows and provider templates

Some providers only allow free-form messages for a while after the contact last wrote (WhatsApp, Messenger and Instagram allow 24 hours). Declare it with `capabilities.messaging.window`:

```ts
messaging: {
  label: 'WhatsApp',
  send: 'send_whatsapp',
  window: { hours: 24 },
  templates: { create: 'create_whatsapp_template', delete: 'delete_whatsapp_template' },
},
```

When the window is closed:

| Channel declares | Platform behaviour |
|------------------|--------------------|
| `window` only | The message is not sent. Its status is "window closed". |
| `window` + `templates` | The platform calls `templates.create` (`MessageTemplateCreateInput`) with the message text, waits for approval, then calls `send` with `message.template` set (`MessageSendTemplate`). Templates the platform created are deleted with `templates.delete` once no unsent message uses them. |

Report review results from the provider's webhook with `communicationChannel.updateTemplateStatus({ templateId, status, reason? })`. A send tool that hits the window can return `{ status: 'failed', failureCode: 'window_closed' }`.

The platform invokes exactly `capabilities.messaging.send`. It does not derive a tool name from the channel handle. 1:1 sends include `subscription.identifierValue`. Group sends include `group.identifierValue` (optional `name`) on `MessageSendInput`. A channel with no `capabilities.messaging.send` is not delivered externally.

When `get_status` returns `{ complete: true, mock: true, messages: [] }`, the platform treats all recipients as sent (provider skipped real delivery).

#### Bulk `externalChunkId`

Skedyul uses **`externalChunkId`** as the universal async batch identifier between `send_batch` and `get_status`:

1. **`send_batch` tool** — return `externalChunkId` on accept (map from your provider's id, e.g. Twilio JSON `operationId`).
2. **`get_status` tool** — accept `{ channel, externalChunkId }`; return `{ externalChunkId, status, complete, messages[] }`.
3. **Platform** — polls `get_status` until `complete` or idle timeout; reconciles `messages[]` to recipient rows by `address`.

Do not expose provider-specific field names (like `operationId`) in tool output — always normalize to `externalChunkId`.

### Ask Skedyul

A channel can opt in to **Ask Skedyul**: team members message Skedyul's
assistant through it (a Slack DM to the app, a WhatsApp chat with Skedyul's
number) instead of the channel carrying customer conversations.

```ts
capabilities: {
  messaging: { label: 'Slack', receive: 'receive_slack', send: 'send_slack' },
  askSkedyul: {
    label: 'Slack',
    conversations: ['direct'],      // 'direct' (no group) and/or 'group'
    addressing: 'installation',     // or 'shared'
    matchMemberBy: ['email'],       // 'email' and/or 'phone', in order
    groupReplies: 'mentioned',      // groups: reply only when mentioned (default)
    send: 'send_slack',
  },
}
```

| Field | Meaning |
|-------|---------|
| `conversations` | Which inbound messages go to Ask Skedyul. `direct` = `receiveMessage` without `group`; `group` = with `group`. Others keep the `messaging` path. |
| `addressing` | `installation`: the channel belongs to one workplace. `shared`: the same channel identifier is installed in many workplaces; the platform picks the workplace per conversation (saved link, then the sender's identity, then a link code). |
| `matchMemberBy` | Identity hints the platform matches to a workplace member. Each must arrive on `receiveMessage({ identity })`. |
| `groupReplies` | Group conversations only. `mentioned` (default): reply only when `receiveMessage({ mentioned: true })`. `all`: reply to every member message. Every message is stored either way. |
| `send` | Tool for Ask Skedyul's replies. Same input as `messaging.send` (`MessageSendInput`). |

The webhook keeps calling `communicationChannel.receiveMessage`, adding
`identity: { email?, phone? }`, and `mentioned: true` when a group message
mentions the app. See [Core API](./core-api.md#communicationchannelreceivemessage).

### Communication settings (`management`)

Every channel appears in the workplace's **Settings → Communication** with
the platform's own pages: messaging rules (from `capabilities`), rename,
routing and archive. `management` adds what is specific to the app's
channel: account setup, compliance, the channel's own tabs and the flow for
adding one. It is plain data. Your tools do the work; the platform renders
the state they write and calls them from the buttons you declare.

```ts
management: {
  noun: { one: 'number', many: 'numbers' },
  features: [{ key: 'voice', label: 'Voice', icon: 'Phone', attribute: 'voiceEnabled' }],
  setup: {
    sections: [
      {
        kind: 'requirements',
        handle: 'compliance',
        title: 'Regulatory compliance',
        items: [
          {
            handle: 'business',
            title: 'Business details',
            actions: { not_started: { handle: 'add', label: 'Add details', tool: 'submit_business' } },
          },
        ],
      },
    ],
  },
  tabs: [
    {
      handle: 'forwarding',
      label: 'Call forwarding',
      icon: 'PhoneForwarded',
      sections: [
        {
          kind: 'form',
          handle: 'forwarding',
          title: 'Forward calls',
          fields: [{ kind: 'text', key: 'to', label: 'Forward to' }],
          submit: { handle: 'save', label: 'Save', tool: 'save_forwarding' },
        },
      ],
    },
  ],
  add: {
    title: 'Add a number',
    requires: { sections: ['compliance'], message: 'Finish compliance first.' },
    steps: [/* purchase, form, … sections, each with a `next` action */],
    done: { title: 'Number added', body: 'Messages to it now arrive in Threads.' },
  },
}
```

| Key | Meaning |
|-----|---------|
| `noun` | What one channel is called (number, Page, workspace). |
| `order` | Sort order among channel kinds. Lower comes first. |
| `sync` | `{ tool }` the platform runs when Communication settings opens, so state you keep in your own models or at the provider is reported (through `channelSetup.*`) before it is shown. Report everything; it gets no input. |
| `archiveNote` | Extra line in the archive confirmation. |
| `features` | Chips on the channel. `attribute` names a channel attribute; a falsy value strikes the chip through. |
| `badges` | Badges on the channel row, from a channel attribute's value. |
| `setup` | Sections for the kind of channel: account connection, compliance, domains. |
| `tabs` | Extra tabs on a channel's page, after the platform's own. |
| `add` | The add flow: optional `requires` (setup sections that must be complete), `steps`, and a `done` message. Leave `steps` empty when channels appear on their own once setup is done. |

**Section kinds** (`kind`):

| Kind | Shows | State comes from |
|------|-------|------------------|
| `requirements` | An ordered checklist (e.g. compliance) with an action per state (`not_started`, `in_review`, `approved`, `rejected`) | One requirement row per item |
| `connection` | An account connection with `connect` / `disconnect` and the permissions it needs | One connection row per `connection` handle |
| `resources` | A list of synced things (numbers, Pages, Slack channels) with status badges and row actions | Resource rows for the `resource` handle; `scope: 'channel'` limits them to the viewed channel |
| `details` | Key facts, badges and meters | The channel's (or a `source` connection's) attributes |
| `form` | A form over the channel's settings; `submit.tool` saves it | The channel's settings |
| `purchase` | Search (`searchTool`) and pick something priced | The search tool's result |
| `domains` | The status of workplace domains for one `provision.domains` purpose | Platform domains |

**Actions** run an app `tool` (or follow an `href`) with the context they were
clicked in, then the page re-reads its state. An action with a `form` first
opens a dialog and passes its values to the tool by field key; on a
`requirements` item the fields start from the item's saved `data`, so a
rejected submission can be fixed and resubmitted:

```ts
{
  handle: 'submit',
  label: 'Submit documents',
  tool: 'submit_compliance_document',
  form: {
    title: 'Business registration',
    fields: [
      { kind: 'text', key: 'business_name', label: 'Business name', required: true },
      { kind: 'text', key: 'business_email', label: 'Email', inputType: 'email' },
      { kind: 'file', key: 'file', label: 'Register excerpt', accept: 'application/pdf', required: true },
    ],
  },
}
```

Form fields (in `form` sections, add-flow steps and action forms) are
`text` (with `inputType` `email` / `tel` / `url`, or `multiline`), `toggle`,
`select`, `radio` and `file`. A `file` field uploads the file and gives the
tool its file id, which it reads with `file.get`. `required` blocks
submitting while the field is empty. `confirm` asks first; `when` /
`disabledWhen` show or disable them by the row's status. A purchase
section's `select` may have no tool, in which case it only selects the
result and the step's `next` runs the tool.

Apps that send from a workplace domain declare why under `provision.domains`:

```ts
provision: {
  domains: [{ handle: 'sending', label: 'Sending email', description: 'Email is sent from this domain.' }],
}
```

### Channels Index

```ts
// channels/index.ts
export { default as phone } from './phone'
```

---

## Pages

Define pages using Next.js-style file-based routing:

```ts
// pages/settings/page.ts
import { definePage } from 'skedyul'

export default definePage({
  handle: 'settings',
  label: 'Settings',
  type: 'instance',           // 'instance' or 'list'
  path: '/settings',
  default: true,              // Is this the default page?
  navigation: true,           // Show in navigation?

  context: {
    config: {
      model: 'app_config',
      mode: 'first',
    },
  },

  blocks: [
    {
      type: 'card',
      header: {
        title: 'App Settings',
        description: 'Configure your app settings.',
      },
      form: {
        id: 'settings-form',
        fields: [
          {
            component: 'input',
            id: 'api_url',
            row: 0,
            col: 0,
            label: 'API URL',
            value: '{{ config.api_url }}',
            placeholder: 'https://api.example.com',
          },
          {
            component: 'select',
            id: 'mode',
            row: 1,
            col: 0,
            label: 'Mode',
            value: '{{ config.mode }}',
            options: [
              { label: 'Production', value: 'production' },
              { label: 'Sandbox', value: 'sandbox' },
            ],
          },
        ],
        layout: {
          type: 'form',
          rows: [
            { columns: [{ field: 'api_url', colSpan: 12 }] },
            { columns: [{ field: 'mode', colSpan: 12 }] },
          ],
        },
        actions: [
          {
            handle: 'save_settings',
            label: 'Save',
            handler: 'update_settings',
            variant: 'primary',
          },
        ],
      },
    },
  ],
})
```

### Page Types

| Type | Description |
|------|-------------|
| `instance` | Single record view |
| `list` | List of records |

### Block Types

| Type | Description |
|------|-------------|
| `card` | Card with optional header and form |
| `list` | List of CRM instances |

### Form Components

| Component | Description |
|-----------|-------------|
| `input` | Text input |
| `select` | Dropdown select |
| `fieldsetting` | Field with modal form button |
| `list` | Iterable list |
| `alert` | Alert/info message |

### Pages Index

```ts
// pages/index.ts
export { default as settings } from './settings/page'
export { default as phoneNumbers } from './phone-numbers/page'
```

---

## Reports

`provision.reports` holds the reports a workplace gets when it installs the app. There are two shapes, both made with `defineReport`.

A **per-record report** has a `subject` entity and prints one record, such as a lab result.

A **query report** has `kind: 'query'` and is a number or a series for the whole workplace, such as bookings per week. It appears on the workplace's Reports page and can be a dashboard tile. Nothing is stored on install: the platform reads the definition from the installed app version each time, so shipping a new version changes the report everywhere.

```ts
import { defineReport } from 'skedyul'

export default defineReport({
  kind: 'query',
  handle: 'bookings_per_week',
  label: 'Bookings per week',
  description: 'Bookings held, by the week of the class.',
  info: 'Bookings by the week the class is held, not the week it was booked. Cancelled and waitlisted bookings are left out.',
  metric: { handle: 'bookings', label: 'Bookings', unit: 'count', period: 'week', combine: 'sum' },
  args: [
    { kind: 'range', value: 'preset:3m' },
    { kind: 'grain', value: 'week' },
  ],
  sections: [
    {
      handle: 'series',
      kind: 'chart',
      sql: `
        SELECT date_trunc('week', b.{{@booking.start_time}} AT TIME ZONE 'UTC') AS period,
               count(*) AS bookings
        FROM {{@booking}} b
        WHERE b.{{@booking.status}} <> 'CANCELLED'
          AND (b.{{@booking.start_time}} AT TIME ZONE 'UTC')::date >= '{{range_from}}'::date AND (b.{{@booking.start_time}} AT TIME ZONE 'UTC')::date < '{{range_to}}'::date
        GROUP BY 1 ORDER BY 1`,
    },
  ],
})
```

`label` is the report's name and its title wherever it is shown. `description` is one line on what the report is, shown under the name. `info` says what the report counts and how: what is in, what is left out, and what makes it read high or low. It is the information tooltip beside the name on a dashboard tile and on the Reports page, and is cut at 600 characters. A report with no `info` shows its `description` there.

A report whose chart is over time should declare both a `range` and a `grain` argument, so a person can change the dates and the period on the report and on its tile.

The SQL names your entities and fields, never a table. Each workplace maps them to its own models, so the same report runs everywhere the app is installed.

| In the SQL | Becomes |
| --- | --- |
| `{{@booking}}` | The workplace's table for the `booking` entity, without deleted rows. Give it an alias. |
| `{{@booking.start_time}}` | The column mapped to that entity field. A relationship handle gives the related record's id. `id`, `created_at` and `updated_at` always exist. |
| `{{range_from}}`, `{{range_to}}` | The dates of the `range` argument. Keep the two-sided test on one line, as above, so "All time" can drop it. |
| `date_trunc('week', …)` | The unit follows the `grain` argument. Use one `date_trunc` per query. |
| `AT TIME ZONE '…'` | The workplace's time zone, whatever zone you write. |

Sections:

| `kind` | Rows | Shown as |
| --- | --- | --- |
| `chart` | A period or category column and one or more measures | A chart, with the rows under it |
| `number` | One row. `value` names the column holding the figure; `details` lists other columns to show beside it | A single figure |
| `table` | Any | A table |

A `chart` section can state its own figure too: give it `value`, and `read: 'latest'` to take the row of the chart's last period (the default, `read: 'row'`, takes the first row). `chart: { mark: 'bar' | 'line' | 'area' }` picks the mark instead of leaving it to the shape of the rows. `chart: { stack: true }` stacks the series of a chart whose rows are a period, a series label and a number.

A `money` figure is written in dollars (`$1,204.50`) and a `percent` ends in `%`, on the figure, in the chart's axis and in its tooltip. A chart is in the metric's unit when it states its figure with `value` or is the report's only chart.

A section's figure takes its unit and label from `metric`. Give the section its own `unit` and `label` when it measures something else, such as a weeks figure in a report whose chart is a percent.

When a chart's category or series column is an option field selected under its own handle (`m.{{@member.lost_reason}} AS lost_reason`), the chart shows the workplace's option labels and colours.

`source: 'crm'` lists the report under CRM on the Reports page instead of under your app. Use it for a report about the workplace's own records.

`{{#…}}` names a table of the platform's own. Only the reports the platform ships can read those. An app report that uses it is not loaded.

### Variables

A report can let a person set something of its own, beside the dates. Each is an argument with a `key`, and `{{<key>}}` in a section's SQL becomes its value. What is picked is kept on the dashboard tile.

| `kind` | The person | `{{<key>}}` becomes |
| --- | --- | --- |
| `choice` | Picks one of `options` | The picked option's `sql` |
| `toggle` | Turns it on or off | `on` or `off` |
| `number` | Types a whole number from `min` to `max` | Its digits |

A half-width tile shows them all in its header. A narrower one keeps the first `choice` there and puts the rest behind a filter button. There is no free text argument, so nothing a person types reaches the query as text.

A `choice` argument lets a person pick between options the report declares. Each option carries the SQL it stands for, and `{{<key>}}` in a section's SQL becomes the picked option's `sql`. Only a declared option can be picked.

A category bar chart is drawn largest first. `chart: { order: 'as_returned' }` keeps the order of your rows, which is what a "bottom performers" list needs.

```ts
defineReport({
  kind: 'query',
  handle: 'class_attendance',
  label: 'Class attendance',
  metric: { handle: 'attendance', label: 'Attended', unit: 'count', combine: 'value' },
  args: [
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
      chart: { order: 'as_returned' },
      sql: `
        SELECT c.{{@class.name}} AS class, count(b.id) AS attended
        FROM {{@class}} c LEFT JOIN {{@booking}} b ON b.{{@booking.class}} = c.id
        GROUP BY 1 ORDER BY {{show}} LIMIT 5`,
    },
  ],
})
```

A `toggle` and a `number`:

```ts
args: [
  {
    kind: 'toggle',
    key: 'exclude_sundays',
    label: 'Exclude Sundays',
    value: false,                        // starts off
    on: '7',                             // the SQL while it is on
    off: '8',
    hideWeekdays: [7],                   // Sunday; Monday is 1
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
// WHERE extract(isodow FROM b.{{@booking.start_time}}) < {{exclude_sundays}}
//   AND current_date - m.{{@member.last_visit}}::date > {{quiet_days}}
```

`hideWeekdays` names the weekdays the toggle's SQL leaves out while it is on. A chart by day then skips them. Without it they are drawn as days with nothing in them.

A platform from before `toggle` and `number` leaves the argument out, so the report's query fails there. Release the platform first.

An option's `sql`, and a toggle's `on` and `off`, is a short fragment: letters, digits, `_`, spaces, `, . " ( )` and the operators `= < > ! + - * /`, 200 characters at most. Single quotes, `;`, comments and `{{` are refused, and a report with a variable that breaks these rules is not loaded. A `key` is lowercase letters, digits and `_`, and cannot be a name the platform uses (`range`, `range_from`, `range_to`, `grain`, `time_column`, `record`, `highlight`, `test_report_id`).

`metric` says what the report measures: a stable `handle`, a `unit` (`count`, `money`, `percent`, `number`), the `period` when it is a series, and `combine` (`sum` to add periods up over a date range, `value` to read the `number` section). Keep `metric.handle` stable across versions: it is what identifies the same measurement in every installation.

A workplace that has not mapped an entity or field the SQL names sees the report as not set up, and the query does not run.

## Payment providers

`provision.paymentProviders` lists the payment providers the app reports payments from. Each one is added to an installation when the app is installed, so it shows under Settings › Payments before the first payment arrives.

```ts
const config: ProvisionConfig = {
  paymentProviders: [
    {
      handle: 'cardco',                  // the `provider` you pass to payment.create
      name: 'CardCo',
      identifierLabel: 'CardCo customer ID',
      importOperation: 'import_payments',
      recurringCategories: ['membership'],
    },
  ],
}
```

- `handle` is a lower-case handle (letters, digits, `_`, `-`). An entry with an invalid handle or no name is ignored.
- `identifierLabel` is what the provider's id for a payer is called. People see it.
- `importOperation` is the handle of a batch operation of this app that imports past payments. The workplace starts it from the provider's page. `iterate` returns one small page of payments per call, in the `payment.create` item shape, and writes nothing: the platform records them, shows progress and survives restarts. Do not wait or retry in the app. On a provider rate limit, throw `RateLimitExceededError` with the wait the provider asks for; the platform waits and calls again. Declare the queues each call touches with `queueTouchPoints` on the operation, and the platform takes those locks before it calls.
- `recurringCategories` lists the values you send as a payment's `category` that are a regular charge, such as a membership. The platform reads them for recurring revenue, and has none for a provider that names no category.

A provider that is removed from the config stays on existing installations, with its payments.

## Navigation

Define base navigation using `defineNavigation`:

```ts
// pages/navigation.ts
import { defineNavigation } from 'skedyul'

export default defineNavigation({
  sidebar: {
    sections: [
      {
        items: [
          { label: 'Settings', href: '/settings', icon: 'Settings' },
          { label: 'Phone Numbers', href: '/phone-numbers', icon: 'Phone' },
        ],
      },
    ],
  },
})
```

### Page-Level Navigation Override

Individual pages can override navigation:

```ts
// pages/phone-numbers/[phone_id]/overview/navigation.ts
import type { NavigationConfig } from 'skedyul'

const navigation: NavigationConfig = {
  sidebar: {
    sections: [
      {
        title: '{{ phone_number.phone }}',
        items: [
          { label: 'Overview', href: '/phone-numbers/{{ path_params.phone_id }}/overview', icon: 'Phone' },
          { label: 'Messaging', href: '/phone-numbers/{{ path_params.phone_id }}/messaging', icon: 'MessageSquare' },
        ],
      },
    ],
  },
  breadcrumb: {
    items: [
      { label: 'Phone Numbers', href: '/phone-numbers' },
      { label: '{{ phone_number.phone }}' },
    ],
  },
}

export default navigation
```

---

## Agents (provision)

Define simple multi-tenant agents in your app config using `defineAgent`:

```ts
// agents/booking.ts
import { defineAgent } from 'skedyul'

export default defineAgent({
  handle: 'booking_assistant',
  label: 'Booking Assistant',
  description: 'Helps users schedule and manage appointments',
  system: `You are an appointment scheduling assistant.
Help users find available times and book appointments.
Always confirm the date, time, and service before booking.`,
  tools: ['list_availability', 'create_appointment', 'cancel_appointment'],
  parentAgent: 'composer',  // Optional: bind as sub-agent to Composer
})
```

Add to `skedyul.config.ts`:

```ts
import bookingAssistant from './agents/booking'

export default defineConfig({
  // ...
  agents: [bookingAssistant],
})
```

For skills-based Agent YAML v3 (workplace-deployed agents), see [Agents, skills & workflows](./agents.md). Staff collaboration is declared on that agent YAML under `collaboration`, not in `defineConfig`.

---

## Complete Example

```ts
// skedyul.config.ts
import { defineConfig } from 'skedyul'
import pkg from './package.json'

export default defineConfig({
  name: 'Phone',
  version: pkg.version,
  description: 'SMS and voice communication via Twilio',
  computeLayer: 'serverless',

  tools: import('./src/registries'),
  webhooks: import('./src/registries'),

  provision: import('./provision'),
})
```

```ts
// provision.ts
import type { ProvisionConfig } from 'skedyul'

import env from './env'
import { models, relationships } from './crm'
import * as channels from './channels'
import * as pages from './pages'
import * as workflows from './workflows'
import navigation from './pages/navigation'

const config: ProvisionConfig = {
  env,
  navigation,
  models: Object.values(models),
  channels: Object.values(channels),
  pages: Object.values(pages),
  workflows: Object.values(workflows),
  relationships,
}

export default config
```

```ts
// env.ts
import { defineEnv } from 'skedyul'

export default defineEnv({
  TWILIO_ACCOUNT_SID: {
    label: 'Twilio Account SID',
    scope: 'provision',
    required: true,
    visibility: 'encrypted',
    placeholder: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  },
  TWILIO_AUTH_TOKEN: {
    label: 'Twilio Auth Token',
    scope: 'provision',
    required: true,
    visibility: 'encrypted',
  },
})
```

---

## Validation

Use the CLI to validate your configuration:

```bash
skedyul dev validate
```

This checks:
- Required fields are present
- Handle formats are valid (lowercase, alphanumeric, underscores)
- Field types are valid
- References (tool names, page handles) exist
- No duplicate handles

---

## Best Practices

### 1. Use Descriptive Handles

```ts
// Good
handle: 'appointment_reminder'
handle: 'client_contact'

// Bad
handle: 'ar'
handle: 'cc1'
```

### 2. Use snake_case for Type Literals

```ts
// Good
cardinality: 'many_to_one'
type: 'date_time'

// Bad
cardinality: 'MANY_TO_ONE'
type: 'DATE_TIME'
```

### 3. Provide Help Text

```ts
defineEnv({
  API_KEY: {
    label: 'API Key',
    scope: 'install',
    required: true,
    visibility: 'encrypted',
    description: 'Find this in Settings > API Keys in your dashboard',
    placeholder: 'sk_live_xxxxxxxx',
  },
})
```

### 4. Use entities for the workplace's CRM data

Declare contacts, appointments and the like with `defineEntity` (plus
`crmMapDefaults`), not as models. The workplace maps them in Settings → CRM →
Sources.

### 5. Organize Files by Domain

```
crm/
├── models/
│   ├── client.ts
│   ├── patient.ts
│   └── appointment.ts
└── relationships.ts

channels/
└── phone.ts

pages/
├── clients/
│   └── page.ts
└── appointments/
    └── page.ts
```
