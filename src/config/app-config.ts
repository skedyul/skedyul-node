/**
 * App configuration types.
 *
 * This module defines the main configuration interfaces for Skedyul apps.
 */

import type { ToolRegistry, WebhookRegistry, ToolMetadata, WebhookMetadata, BatchOperationRegistry } from '../types'
import type { ServerHooks } from '../types/handlers'
import type { CoreApiConfig } from '../core/types'
import type {
  EnvSchema,
  ComputeLayer,
  ModelDefinition,
  EntityDefinition,
  AppReportDefinition,
  AppQueryReportDefinition,
  RelationshipDefinition,
  ChannelDefinition,
  DomainPurposeDefinition,
  ConsentConfig,
  WorkflowDefinition,
  PageDefinition,
  NavigationConfig,
  AgentDefinition,
  SignalDefinition,
  SetupStepDefinition,
} from './types'
import type { AppEventDefinition } from './types/app-event'
import type { QueueRegistry, SerializableQueueConfig } from './queue-config'
import type { SequencerRegistry, SerializableSequencerConfig } from './sequencer-config'
export type {
  QueueScope,
  QueueConfig,
  SerializableQueueConfig,
  QueueRegistry,
} from './queue-config'
export type {
  SequencerScope,
  SerializableSequencerConfig,
  SequencerRegistry,
} from './sequencer-config'

/**
 * Provision configuration - auto-synced when app version is deployed.
 * This is configured by developers and shared across all installations.
 */
/**
 * A payment provider this app reports payments from. Declared providers exist
 * for an installation from the moment the app is installed.
 */
export interface PaymentProviderDefinition {
  /** Lower-case handle, the one `payment.create` names as `provider`. */
  handle: string
  /** Shown to people in place of the handle. */
  name: string
  /** What the provider's id for a payer is called. Shown to people. */
  identifierLabel?: string
  /**
   * Handle of this app's batch operation that imports past payments. Its
   * `iterate` returns one small page of payments, in the `payment.create` item
   * shape, and writes nothing: the platform records them, shows progress and
   * waits out rate limits.
   */
  importOperation?: string
  /**
   * The payment `category` values that are a regular charge, such as a
   * membership. Recurring revenue is counted from these. Without any, the
   * provider's payments count as one-off.
   */
  recurringCategories?: string[]
}

export interface ProvisionConfig {
  /** Global environment variables (developer-level, shared across all installs) */
  env?: EnvSchema
  /** INTERNAL model definitions for data shared across installs */
  models?: ModelDefinition[]
  /**
   * App entity contracts for install-time CRM maps (not shared or internal models).
   * Workplaces map these to CRM; workflows apply maps via app-handle Liquid filters.
   * Runtime `instance.*('<entity>')` resolves the mapped workplace model.
   */
  entities?: EntityDefinition[]
  /**
   * Reports shipped with the app. Each one names entities. Variants stay
   * inside the report. Workplaces do not rebuild the layout.
   */
  reports?: Array<AppReportDefinition | AppQueryReportDefinition>
  /**
   * Payment providers this app reports payments from. Each is added to an
   * installation when the app is installed.
   */
  paymentProviders?: PaymentProviderDefinition[]
  /** Relationship definitions between INTERNAL models */
  relationships?: RelationshipDefinition[]
  /** Communication channel definitions */
  channels?: ChannelDefinition[]
  /**
   * Why the app needs workplace domains (e.g. to send email from one).
   * Channel `domains` sections refer to these handles.
   */
  domains?: DomainPurposeDefinition[]
  /**
   * Consent dimensions this app can apply to installed channels.
   * Workplaces choose the channel bindings. Unbound dimensions do nothing.
   */
  consent?: ConsentConfig
  /** Workflow definitions */
  workflows?: WorkflowDefinition[]
  /** Base navigation configuration for all pages (can be overridden per page) */
  navigation?: NavigationConfig
  /** Page definitions for app UI */
  pages?: PageDefinition[]
  /** App signal definitions (event bus subscriptions created on install) */
  signals?: SignalDefinition[]
  /**
   * Install setup checklist steps (opt-in).
   * Seeded as AppInstallSetupStep rows; exposed via setup.* Core API.
   */
  setup?: SetupStepDefinition[]
  /**
   * Skills this app provides. Prompts in `variables` are filled on the install.
   */
  skills?: Array<{
    handle: string
    name: string
    description?: string
    instructions: string
    tools?: unknown[]
    examples?: unknown[]
    variables?: Array<{
      key: string
      prompt: string
      description?: string
      required?: boolean
      bind?: { tool: string; input: string }
      inject?: 'instructions'
    }>
  }>
}

/**
 * Build configuration - controls how the integration is bundled.
 */
export interface BuildConfig {
  /** External dependencies to exclude from bundling (e.g., ['twilio', 'stripe']) */
  external?: string[]
}

/**
 * CORS configuration options.
 */
export interface CorsOptions {
  allowOrigin?: string
  allowMethods?: string
  allowHeaders?: string
}

/**
 * Main Skedyul app configuration.
 * This is the unified config type used for both declarative config (skedyul.config.ts)
 * and runtime server creation (server.create()).
 */
export interface SkedyulConfig {
  // ─────────────────────────────────────────────────────────────────────────────
  // Identity
  // ─────────────────────────────────────────────────────────────────────────────
  /** App name */
  name: string
  /** App version (semver) */
  version?: string
  /** App description */
  description?: string

  // ─────────────────────────────────────────────────────────────────────────────
  // Runtime Configuration
  // ─────────────────────────────────────────────────────────────────────────────
  /** Compute layer: 'serverless' (Lambda) or 'dedicated' (ECS/Docker) */
  computeLayer?: ComputeLayer
  /** Default port for dedicated mode HTTP server */
  defaultPort?: number
  /** Maximum requests before shutdown (serverless mode) */
  maxRequests?: number | null
  /** TTL extension in seconds */
  ttlExtendSeconds?: number
  /** CORS configuration */
  cors?: CorsOptions
  /** Core API configuration */
  coreApi?: CoreApiConfig

  // ─────────────────────────────────────────────────────────────────────────────
  // Registries
  // ─────────────────────────────────────────────────────────────────────────────
  /** Tool registry - direct object or dynamic import */
  tools?: ToolRegistry | Promise<{ toolRegistry: ToolRegistry }>
  /** Webhook registry - direct object or dynamic import */
  webhooks?: WebhookRegistry | Promise<{ webhookRegistry: WebhookRegistry }>
  /** Batch operation registry - direct object or dynamic import */
  batchOperations?: BatchOperationRegistry | Promise<{ batchOperationRegistry: BatchOperationRegistry }>

  // ─────────────────────────────────────────────────────────────────────────────
  // Lifecycle Hooks
  // ─────────────────────────────────────────────────────────────────────────────
  /** Lifecycle hooks for install, provision, uninstall, oauth_callback, and refresh_token */
  hooks?: ServerHooks

  // ─────────────────────────────────────────────────────────────────────────────
  // Declarative Configuration (for platform provisioning)
  // ─────────────────────────────────────────────────────────────────────────────
  /** Provision configuration - direct object or dynamic import */
  provision?: ProvisionConfig | Promise<{ default: ProvisionConfig }>
  /** Agent definitions - multi-tenant agents with tool bindings */
  agents?: AgentDefinition[]

  /** App events emitted via event.create (catalog for UI + docs) */
  events?: AppEventDefinition[]

  // ─────────────────────────────────────────────────────────────────────────────
  // Build Configuration
  // ─────────────────────────────────────────────────────────────────────────────
  /** Build configuration for the integration */
  build?: BuildConfig

  /** Rate-limit queue definitions for queuedFetch */
  queues?: QueueRegistry

  /** Sequencer definitions for timestamp-aware ordering and short-lived locks */
  sequencers?: SequencerRegistry
}

/**
 * Serializable config (for database storage).
 * This is the resolved form of SkedyulConfig without functions or promises.
 */
export interface SerializableSkedyulConfig {
  name: string
  version?: string
  description?: string
  computeLayer?: ComputeLayer
  /** Tool metadata (serialized from ToolRegistry) */
  tools?: ToolMetadata[]
  /** Webhook metadata (serialized from WebhookRegistry) */
  webhooks?: WebhookMetadata[]
  /** Provision config (fully resolved) */
  provision?: ProvisionConfig
  /** Agent definitions (stored as-is) */
  agents?: AgentDefinition[]
  /** App event catalog */
  events?: AppEventDefinition[]
  /** Rate-limit queue definitions */
  queues?: Record<string, SerializableQueueConfig>
  /** Sequencer definitions */
  sequencers?: Record<string, SerializableSequencerConfig>
  /** Batch operation metadata (serialized from the registry; handlers stay in the app) */
  batchOperations?: BatchOperationMetadata[]
}

/** A batch operation as the platform sees it before calling it. */
export interface BatchOperationMetadata {
  handle: string
  label: string
  description?: string
  entity?: string
  /** Queues each call touches. The platform takes these locks before it calls. */
  queueTouchPoints?: import('../types/tool').QueueTouchPoint[]
}

/**
 * Define a Skedyul app configuration with full type safety.
 */
export function defineConfig(config: SkedyulConfig): SkedyulConfig {
  return config
}
