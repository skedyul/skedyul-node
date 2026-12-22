# Core API Client

The Skedyul SDK includes a client for interacting with platform resources. This client is automatically configured in tool and webhook handlers, or can be configured manually for standalone use.

## Configuration

### Automatic (Recommended)

In tool and webhook handlers, the SDK is automatically configured with the appropriate token:

```ts
import { communicationChannel } from 'skedyul'

const handler: ToolHandler<Input, Output> = async (input, context) => {
  // SDK is pre-configured - just use it
  const channels = await communicationChannel.list()
  // ...
}
```

### Manual Configuration

For standalone scripts or custom scenarios:

```ts
import { configure, communicationChannel } from 'skedyul'

// Configure once at startup
configure({
  baseUrl: 'https://app.skedyul.com',
  apiToken: 'sk_app_xxxxx',
})

// Then use the client
const channels = await communicationChannel.list()
```

### Request-Scoped Configuration

For multi-tenant scenarios or temporary token overrides:

```ts
import { runWithConfig, communicationChannel } from 'skedyul'

const result = await runWithConfig(
  { baseUrl: 'https://app.skedyul.com', apiToken: scopedToken },
  async () => {
    return await communicationChannel.list()
  }
)
```

---

## workplace

Manage workplaces where your app is installed.

### workplace.list()

List workplaces with optional filters.

```ts
import { workplace } from 'skedyul'

// List all workplaces
const workplaces = await workplace.list()

// With filters
const workplaces = await workplace.list({
  filter: { name: 'Demo Clinic' },
  limit: 10,
})
```

**Parameters:**
| Name | Type | Description |
|------|------|-------------|
| `filter` | `Record<string, unknown>` | Filter conditions |
| `limit` | `number` | Maximum results to return |

**Returns:** `Promise<Workplace[]>`

### workplace.get()

Get a single workplace by ID.

```ts
const wp = await workplace.get('wkp_abc123')
console.log(wp.name)
```

**Parameters:**
| Name | Type | Description |
|------|------|-------------|
| `id` | `string` | Workplace ID |

**Returns:** `Promise<Workplace>`

---

## communicationChannel

Manage communication channels (phone numbers, email addresses, etc.).

### communicationChannel.create()

Create a new communication channel.

**Requires:** `sk_wkp_*` token

```ts
import { communicationChannel } from 'skedyul'

const channel = await communicationChannel.create('phone', {
  name: 'Sales Line',
  identifierValue: '+61400000000',
})

console.log(`Created channel: ${channel.id}`)
```

**Parameters:**
| Name | Type | Description |
|------|------|-------------|
| `handle` | `string` | Channel handle from provision config |
| `params.name` | `string` | Friendly name |
| `params.identifierValue` | `string` | Unique identifier (phone, email) |

**Returns:** `Promise<ChannelCreateResult>`

### communicationChannel.list()

List channels with optional filters.

```ts
// List all channels
const channels = await communicationChannel.list()

// Find by phone number
const channels = await communicationChannel.list({
  filter: { identifierValue: '+1234567890' },
  limit: 1,
})
```

**Parameters:**
| Name | Type | Description |
|------|------|-------------|
| `filter` | `Record<string, unknown>` | Filter conditions |
| `limit` | `number` | Maximum results |

**Returns:** `Promise<CommunicationChannel[]>`

### communicationChannel.get()

Get a single channel by ID.

```ts
const channel = await communicationChannel.get('ch_abc123')
```

**Returns:** `Promise<CommunicationChannel | null>`

### communicationChannel.update()

Update a channel's properties.

```ts
const channel = await communicationChannel.update('ch_abc123', {
  name: 'New Name',
})
```

**Parameters:**
| Name | Type | Description |
|------|------|-------------|
| `channelId` | `string` | Channel ID |
| `params.name` | `string` | New name |

**Returns:** `Promise<CommunicationChannel>`

### communicationChannel.remove()

Delete a channel and its associated resources.

```ts
const { success } = await communicationChannel.remove('ch_abc123')
```

**Cascades:**
- EnvVariables scoped to this channel
- AppFields scoped to this channel
- AppResourceInstances scoped to this channel
- CommunicationChannelSubscriptions

**Returns:** `Promise<{ success: boolean }>`

### communicationChannel.receiveMessage()

Record an inbound message on a channel. Typically called from webhook handlers.

```ts
const result = await communicationChannel.receiveMessage({
  communicationChannelId: 'ch_abc123',
  from: '+1234567890',
  message: {
    message: 'Hello!',
    title: 'SMS from John',  // Optional
  },
  contact: {
    id: 'contact_xyz',       // Optional: link to existing contact
  },
  remoteId: 'twilio-sid-123', // Optional: external message ID
})

console.log(`Message ID: ${result.messageId}`)
```

**Parameters:**
| Name | Type | Description |
|------|------|-------------|
| `communicationChannelId` | `string` | Channel ID |
| `from` | `string` | Sender identifier |
| `message.message` | `string` | Message content |
| `message.title` | `string` | Optional title |
| `message.contentRaw` | `string` | Optional raw content |
| `message.attachments` | `array` | Optional file attachments (stashed until inbox creates the message) |
| `contact` | `object` | Optional sender profile (`displayName`, `avatarUrl`). The sender address is `from`. |
| `to` | `string` | Optional receiver identifier. Defaults to the channel identifier. |
| `group` | `object` | Optional group route. `identifierValue` opens or continues that group thread. `name` sets the title. `internal: true` marks a staff room. |
| `referral` | `object` | Optional click-to-message ad (`sourceId`, `adId`, `url`) stored on the message. |
| `threadExternalId` | `string` | Optional provider thread id (Slack `thread_ts`). |
| `identity` | `object` | Optional sender identity hints (`email`, `phone` in E.164). Used by channels with `capabilities.askSkedyul` to match the sender to a workplace member. |
| `mentioned` | `boolean` | Optional. The message mentions the app (Slack @mention). With `askSkedyul.groupReplies: 'mentioned'`, Ask Skedyul replies in a group only when this is true. |
| `remoteId` | `string` | Optional external message ID |
| `expectedAttachmentCount` | `number` | Optional. Number of files that will be linked via `attachFilesToMessage` after this call. When set, `thread.message.received` is held until that many attachments land (or a 15s timeout) so workflows see the files. |

**Returns:** `Promise<{ messageId: string }>`

Typical email/MMS flow when files are downloaded after capture:

```ts
const { messageId } = await communicationChannel.receiveMessage({
  communicationChannelId: channel.id,
  from: inbound.from,
  message: { message: inbound.text },
  expectedAttachmentCount: inbound.attachments.length,
})
// upload files, then:
await communicationChannel.attachFilesToMessage({ messageId, attachments })
```

### communicationChannel.attachFilesToMessage()

Link previously uploaded files to a message from `receiveMessage`. Safe before or after the inbox processor creates the ThreadMessage.

```ts
const { messageId } = await communicationChannel.receiveMessage({ ... })

const uploaded = await file.upload({
  content: buffer,
  name: 'voice-memo.mp3',
  mimeType: 'audio/mpeg',
  path: `phone/messages/${messageId}/attachments`,
})

await communicationChannel.attachFilesToMessage({
  messageId,
  attachments: [{
    fileId: uploaded.id,
    name: 'voice-memo.mp3',
    mimeType: 'audio/mpeg',
    size: buffer.length,
  }],
})
```

**Parameters:**
| Name | Type | Description |
|------|------|-------------|
| `messageId` | `string` | Pre-generated id from `receiveMessage` |
| `attachments` | `array` | `{ fileId, name?, mimeType?, size? }` |

**Returns:** `Promise<{ success: boolean; attachmentCount: number }>`

Emits `thread.attachment.received` per new attachment once the ThreadMessage exists (or when the inbox processor links pending files). If `thread.message.received` is still `PENDING` for this message, its `attachments` payload is patched so dispatch sees the files. If receive held that event (`expectedAttachmentCount`), this call completes the emit when the count is met.

---

## channelSetup

Writes the state **Settings → Communication** shows for the sections a
channel declares in `management` (see
[Configuration](./configuration.md#communication-settings-management)).
Every call is scoped to one installation: a workplace token already names
it; with an app token (e.g. in a webhook) pass `appInstallationId`.

```ts
import { channelSetup } from 'skedyul'

// A `requirements` item, e.g. after the provider reviews a document
await channelSetup.setRequirement({
  section: 'compliance',
  item: 'business',
  state: 'rejected',            // not_started | in_review | approved | rejected
  reason: 'The ABN does not match the business name.',
})

// A `connection` section's account
await channelSetup.setConnection({
  connection: 'meta',
  state: 'connected',           // not_connected | connected | expiring | expired
  accountName: 'Acme Pty Ltd',
  grantedPermissions: ['pages_show_list', 'pages_messaging'],
})

// What a `resources` section lists. `replace: true` removes anything not in `items`.
await channelSetup.syncResources({
  resource: 'number',
  replace: true,
  items: numbers.map((n) => ({
    id: n.sid,
    title: n.phoneNumber,
    status: n.active ? 'active' : 'pending',   // keys of the section's `statuses`
    communicationChannelId: n.channelId,       // for `scope: 'channel'` sections
    data: { region: n.region },                // values for `columns`
  })),
})
await channelSetup.removeResource({ resource: 'number', id: 'PN123' })

// One of your channels: problems, the line under its identifier, and
// attributes (merged) that `details` sections, badges and features read
await channelSetup.setChannelStatus({
  communicationChannelId,
  status: 'needs_attention',    // active | needs_setup | needs_attention
  statusReason: 'Compliance was rejected.',
  attributes: { voiceEnabled: true },
})
```

| Method | Writes |
|--------|--------|
| `setRequirement` | One item of a `requirements` section (upsert by `section` + `item`). |
| `setConnection` | A `connection` section's account (upsert by `connection`). |
| `syncResources` | The rows of a `resources` section (upsert by `resource` + `id`). |
| `removeResource` | Removes one row. |
| `setChannelStatus` | Health, status reason, identifier hint and attributes of one of the installation's channels. |

## instance

CRUD operations for app-defined model instances.

### instance.list()

List instances of a model.

```ts
import { instance } from 'skedyul'

// List all instances
const { data, pagination } = await instance.list('compliance_record')

// With filters and pagination
const { data, pagination } = await instance.list('compliance_record', {
  filter: { status: 'pending' },
  page: 1,
  limit: 10,
})

// Cross-installation search (with sk_app_* token)
const { data } = await instance.list('phone_number', {
  filter: { phone: '+1234567890' },
})
```

**Parameters:**
| Name | Type | Description |
|------|------|-------------|
| `modelHandle` | `string` | Model handle from provision config |
| `args.filter` | `Record<string, unknown>` | Filter conditions |
| `args.page` | `number` | Page number (1-indexed) |
| `args.limit` | `number` | Results per page |

**Returns:** `Promise<InstanceListResult>`

```ts
interface InstanceListResult {
  data: InstanceData[]
  pagination: {
    page: number
    total: number
    hasMore: boolean
    limit: number
  }
}

interface InstanceData {
  id: string
  _meta: { modelId: string; label?: string }
  [fieldHandle: string]: unknown
}
```

### instance.get()

Get a single instance by ID.

```ts
const record = await instance.get('compliance_record', 'ins_abc123')
console.log(record?.status)
```

**Returns:** `Promise<InstanceData | null>`

### instance.create()

Create a new instance.

```ts
const record = await instance.create('compliance_record', {
  status: 'pending',
  document_url: 'https://example.com/doc.pdf',
})

console.log(`Created: ${record.id}`)
```

**Parameters:**
| Name | Type | Description |
|------|------|-------------|
| `modelHandle` | `string` | Model handle |
| `data` | `Record<string, unknown>` | Field values |

**Returns:** `Promise<InstanceData>`

### instance.update()

Update an existing instance.

```ts
const updated = await instance.update('compliance_record', 'ins_abc123', {
  status: 'approved',
  approved_at: new Date().toISOString(),
})
```

**Returns:** `Promise<InstanceData>`

### instance.delete()

Delete an instance.

```ts
const { deleted } = await instance.delete('compliance_record', 'ins_abc123')
```

**Returns:** `Promise<{ deleted: boolean }>`

### Batch operations

```ts
// Create multiple records
const { data } = await instance.createMany('contact', [
  { name: 'Alice', email: 'alice@example.com' },
  { name: 'Bob', email: 'bob@example.com' },
])

// Update multiple records
await instance.updateMany('contact', [
  { id: 'ins_1', data: { status: 'active' } },
  { id: 'ins_2', data: { status: 'active' } },
])

// Delete multiple records
await instance.deleteMany('contact', ['ins_1', 'ins_2'])

// Upsert by match field
await instance.upsertMany('contact', records, { matchField: 'email' })
```

### createInstanceClient()

Create a standalone client with explicit config (same methods as global `instance`):

```ts
import { createInstanceClient } from 'skedyul'

const client = createInstanceClient({ baseUrl, apiToken })
await client.list('member')
```

---

## payment

Report payments your provider has taken. The platform records them; it does not charge, refund or pay out. Needs a workplace token (`sk_wkp_*`).

### payment.create()

```ts
import { payment } from 'skedyul'

const result = await payment.create([
  {
    provider: 'stripe',                // your handle for the provider
    providerName: 'Stripe',            // optional; how people read it
    identifier: 'cus_123',             // the provider's id for who paid
    name: 'Maya Tran',                 // optional; used when the payer is new
    externalId: 'ch_123',              // the provider's id; sending it again updates the payment
    status: 'paid',                    // pending | paid | failed | refunded | partially_refunded
    amount: 7600,                      // whole minor units: $76.00
    amountRefunded: 0,
    currency: 'AUD',
    occurredAt: '2026-12-06T16:07:58Z',
    category: 'subscription_payment',  // your provider's own word, not interpreted
    description: 'Weekly membership',
    metadata: { invoiceId: 'inv_9' },
  },
])
// { created: 1, updated: 0, payersCreated: 1, errors: [] }
```

It works the way a channel reports a message: the channel is the provider, the sender's address is the identifier.

- **The provider.** `provider` is a handle you choose. The first payment that names it creates the provider for your installation; declaring it is optional. A provider listed in [`provision.paymentProviders`](./configuration.md#payment-providers) exists from install, with its name, and can offer an import of past payments.
- **Who paid.** `identifier` is the provider's own id for the payer. The first payment for an identifier creates a payer, with a contact named from `name` (or the identifier). Later payments with the same identifier belong to the same payer. A payment always has a payer, so skip a transaction your provider gives no payer id for.
- **Idempotent.** A payment is identified by its provider and `externalId`. Report a refund or a late failure by sending the same `externalId` again with the new `status` and `amountRefunded`.
- **Amounts are whole minor units.** A failed payment carries the amount that was attempted. `amountRefunded` may not exceed `amount`.
- At most 500 payments a call (`PAYMENT_CREATE_MAX_ITEMS`). Items that are refused come back in `errors` by position; the rest are saved.

What the workplace gets: each payer's lifetime value, payment count, first and last payment and last status, kept up to date from the payments, and the Reports page gains lifetime value and revenue reports. No CRM model is involved.

To keep payments current, run a sync tool on a schedule with [`cron.subscribe`](#cron): keep a timestamp cursor, pull one window per call, and return `hasMore` until you are caught up. Re-pull the last few days each run so refunds and late failures arrive.

## token

Token exchange operations.

### token.exchange()

Exchange an app or provision token for an installation-scoped **`InstanceClient`**:

**Requires:** `sk_app_*` or `sk_prv_*` token

```ts
import { token, instance } from 'skedyul'

// Find the installation first
const { data: instances } = await instance.list('phone_number', {
  filter: { phone: '+1234567890' },
})

const appInstallationId = instances[0]._meta.appInstallationId

// Returns a scoped InstanceClient (sk_wkp_* internally)
const scopedInstance = await token.exchange(appInstallationId)

// Use scoped client for all CRM operations
await scopedInstance.update('phone_number', instances[0].id, { status: 'active' })
```

### token.exchangeRaw()

Returns the raw token when you need manual `runWithConfig`:

```ts
const { token: scopedToken, appInstallationId } = await token.exchangeRaw(installId)

await runWithConfig(
  { apiToken: scopedToken, baseUrl: process.env.SKEDYUL_API_URL! },
  async () => {
    await communicationChannel.receiveMessage({ ... })
  }
)
```

**Parameters:**
| Name | Type | Description |
|------|------|-------------|
| `appInstallationId` | `string` | Installation ID |

**Returns:** `Promise<InstanceClient>` (exchange) or `Promise<{ token, appInstallationId }>` (exchangeRaw)

The scoped token is a short-lived JWT (~1 hour) for the installation.

---

## file

File upload and download operations.

### file.get()

Get file metadata.

```ts
const info = await file.get('fl_abc123')
```

**Returns:** `Promise<FileInfo>`

### file.getUrl()

Get a temporary download URL for a file.

```ts
import { file } from 'skedyul'

const { url, expiresAt } = await file.getUrl('fl_abc123')

// Use the URL (expires in 1 hour)
const response = await fetch(url)
```

**Returns:** `Promise<FileUrlResponse>`

```ts
interface FileUrlResponse {
  url: string        // Presigned download URL
  expiresAt: string  // ISO timestamp
}
```

### file.upload()

Upload a file and create a File record. Files are stored **privately** under:

`workplaces/{subdomain}/files/{timestamp}-{name}`

```ts
// Upload from Buffer
const buffer = await downloadFromExternalUrl(url)
const { id } = await file.upload({
  content: buffer,
  name: 'document.pdf',
  mimeType: 'application/pdf',
})
```

**Parameters:**
| Name | Type | Description |
|------|------|-------------|
| `content` | `Buffer \| string` | File content (Buffer or base64) |
| `name` | `string` | Original filename |
| `mimeType` | `string` | MIME type |
| `path` | `string` | Optional; accepted for compatibility but ignored for the S3 key |

**Returns:** `Promise<FileUploadResult>`

```ts
interface FileUploadResult {
  id: string         // File ID (fl_xxx)
  url: string | null // Public URL (null for private)
}
```

Use `file.getUrl(id)` for a temporary download URL.
---

## webhook

Manage webhook registrations.

### webhook.create()

Create a webhook registration for a handler.

```ts
import { webhook } from 'skedyul'

const { url, id } = await webhook.create('receive_sms', {
  channelId: channel.id,
  phoneNumber: '+1234567890',
})

// Configure external service with this URL
await twilioClient.incomingPhoneNumbers(sid).update({
  smsUrl: url,
})
```

**Parameters:**
| Name | Type | Description |
|------|------|-------------|
| `name` | `string` | Handler name from webhook registry |
| `context` | `Record<string, unknown>` | Custom data for handler |
| `options.expiresIn` | `number` | Expiration in seconds |
| `options.expiresAt` | `string` | Expiration time (ISO), e.g. a provider subscription's expiry |
| `options.autoRenew` | `boolean` | Renew before expiry through the webhook's `renew` handler ([Expiring subscriptions](./webhooks.md#expiring-subscriptions)) |

**Returns:** `Promise<WebhookCreateResult>`

```ts
interface WebhookCreateResult {
  id: string           // Registration ID (whreg_xxx)
  url: string          // Full public URL
  expiresAt: string | null
}
```

### webhook.update()

Change a registration's expiry, renewal or context. The URL stays the same.

```ts
await webhook.update('whreg_abc123', {
  expiresAt: channel.expiration, // null removes the expiry
  autoRenew: true,
})
```

**Returns:** `Promise<{ id: string; url: string; expiresAt: string | null; autoRenew: boolean }>`

### webhook.list()

List webhook registrations.

```ts
const { webhooks } = await webhook.list()

// Filter by handler name
const { webhooks } = await webhook.list({ name: 'receive_sms' })
```

**Returns:** `Promise<{ webhooks: WebhookListItem[] }>`

### webhook.delete()

Delete a webhook registration by ID.

```ts
const { deleted } = await webhook.delete('whkr_abc123')
```

**Returns:** `Promise<{ deleted: boolean }>`

### webhook.deleteByName()

Delete registrations by handler name.

```ts
// Delete all receive_sms webhooks
const { count } = await webhook.deleteByName('receive_sms')

// Delete with filter
const { count } = await webhook.deleteByName('receive_sms', {
  filter: { channelId: 'ch_xxx' },
})
```

**Returns:** `Promise<{ count: number }>`

---

## cron

Run one of your app's tools on a schedule. Needs a workplace token
(`sk_wkp_*`), so call it from install, setup or a runtime tool.

### cron.subscribe()

```ts
import { cron } from 'skedyul'

const { id } = await cron.subscribe({
  toolName: 'calendar_sync',     // a tool your app declares
  schedule: '*/15 * * * *',      // cron expression
  timezone: 'Australia/Sydney',  // defaults to UTC
  inputs: { mode: 'incremental' },
  cursorKey: 'calendar_sync',    // optional; subscriptions with the same key share a cursor
  label: 'Catch-up sync',
})
```

- **Idempotent.** There is one subscription per installation, `toolName` and
  `cursorKey`. Calling it again updates the schedule, time zone, inputs and
  label and re-enables it, so it is safe to call from hooks that run more than
  once.
- **Runs.** A platform scheduler starts each run. If the previous run is still
  going, the new one is skipped. The tool gets `context.trigger === 'cron'`
  and `context.cron` (subscription id, scheduled time, last cursor). See
  [tools.md](./tools.md#trigger-specific-context).
- **Cursor.** Return `{ cursor, hasMore }` from the tool. The platform saves
  `cursor` and calls again while `hasMore` is true (up to 20 calls per run).
- **Lifecycle.** The schedule stops when you unsubscribe, when the
  subscription is disabled, or when the installation is removed.

### cron.unsubscribe()

```ts
await cron.unsubscribe(subscriptionId)
```

### cron.list()

```ts
const { subscriptions } = await cron.list({ toolName: 'calendar_sync' })
```

---

## event

Emit app events to the event bus.

### event.create()

```ts
import { event } from 'skedyul'

const result = await event.create('customer.sync', {
  customers: [{ id: '1', name: 'Jane' }],
}, {
  trigger: 'tool',
  correlationId: 'run_abc',
  app: 'my-app',
  context: { source: 'nightly_sync' },
})
```

Events must be declared in `skedyul.config.ts` under `events` to appear in the catalog.

---

## ai

Generate structured output from an LLM.

### ai.generateObject()

```ts
import { ai, z } from 'skedyul'

const schema = z.object({
  summary: z.string(),
  sentiment: z.enum(['positive', 'neutral', 'negative']),
})

const { object } = await ai.generateObject({
  model: 'gpt-4o',
  schema,
  prompt: 'Summarize this message: ...',
  // Optional multimodal input
  files: [{ fileId: 'fl_abc', mimeType: 'application/pdf' }],
  messages: [{ role: 'user', content: 'Analyze the attached document' }],
})
```

---

## call

Voice call lifecycle (real-time transcription).

### call.start()

```ts
import { call } from 'skedyul'

const { callId } = await call.start({
  communicationChannelId: 'ch_abc',
  from: '+61400000000',
  to: '+61411111111',
})
```

### call.appendTranscript()

```ts
await call.appendTranscript({
  callId,
  speaker: 'agent',
  text: 'How can I help you today?',
})
```

### call.end()

```ts
await call.end({ callId, reason: 'completed' })
```

### call.summarize()

```ts
const { summary } = await call.summarize({ callId })
```

---

## report

Generate and manage reports.

### report.generate()

```ts
import { report } from 'skedyul'

const { url, reportId } = await report.generate({
  definitionHandle: 'monthly_summary',
  parameters: { month: '2026-01' },
})
```

### report.define()

Register a report definition.

### report.list() / report.get()

List and retrieve report definitions and generated reports.

---

## consent

Apply an app consent report to the channels a workplace bound for that dimension. Requires a workplace token (`sk_wkp_`).

### consent.apply()

```ts
import { consent } from 'skedyul'

const { applied } = await consent.apply({
  dimension: 'sms',
  identifier: '+61400000000',
  status: 'opt_out',
})
```

| Name | Type | Description |
|------|------|-------------|
| `dimension` | `string` | Handle from `defineConsent` |
| `identifier` | `string` | Email or phone stored on the subscription |
| `status` | `'opt_in' \| 'opt_out' \| null` | `null` writes nothing |
| `purpose` | `'marketing' \| 'communication'` | Optional. Defaults from the dimension, which defaults to `marketing` |

`opt_out` on a marketing dimension denies marketing only. Service messages on that channel still send. Unbound dimensions return `{ applied: 0 }`.

---

## setup

Install-scoped setup checklist (requires a workplace token `sk_wkp_`). Steps are
seeded from `provision.setup`.

### setup.list()

```ts
import { setup } from 'skedyul'

const { steps, capabilities } = await setup.list()
// capabilities is a map of capability → boolean from READY steps
```

### setup.get(handle)

```ts
const step = await setup.get('crm_members')
```

### setup.complete(handle, metadata?)

Mark a step `READY` (clears invalidation).

```ts
await setup.complete('request_access')
```

### setup.skip(handle, metadata?)

Mark a step `SKIPPED`.

### setup.invalidate(handle, reason?, metadata?)

Mark a step `INVALIDATED` after CRM/env breakage.

```ts
await setup.invalidate('crm_members', 'Required entity map incomplete')
```

### setup.reconcile()

Refresh inferred setup step statuses for the current installation. This marks
eligible steps `READY` when the app has created access records, an active studio,
or configured CRM maps for all entities required by a CRM step.

```ts
const { completed } = await setup.reconcile()
```

### setup.capabilities()

```ts
const caps = await setup.capabilities()
if (caps['realtime.member']) {
  // live updates unlocked
}
```

---

## Error Handling

All client methods throw errors on failure:

```ts
try {
  const channel = await communicationChannel.get('ch_invalid')
} catch (error) {
  console.error('Failed to get channel:', error.message)
}
```

Common error scenarios:
- **Missing configuration**: `"Skedyul client not configured: missing apiToken"`
- **Not found**: `"Channel not found"`
- **Permission denied**: `"Unauthorized"` (wrong token scope)
- **Validation error**: Field-specific error messages
