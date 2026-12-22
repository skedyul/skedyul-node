/**
 * Config module - re-exports all config types and utilities.
 *
 * NAMING CONVENTIONS:
 * - All type literals use lowercase (e.g., 'string', 'internal', 'one_to_many')
 * - Use `handle` for unique identifiers (snake_case)
 * - Use `label` for display names (human-readable)
 * - Use `description` for optional explanatory text
 * - All definition types extend BaseDefinition
 */

// Re-export all types from types/
export * from './types'

// Re-export app config types
export type {
  ProvisionConfig,
  PaymentProviderDefinition,
  BuildConfig,
  CorsOptions,
  SkedyulConfig,
  SerializableSkedyulConfig,
  QueueScope,
  QueueConfig,
  SerializableQueueConfig,
  QueueRegistry,
  SequencerScope,
  SerializableSequencerConfig,
  SequencerRegistry,
} from './app-config'
export { defineConfig } from './app-config'

// Re-export define helpers for modular config files
export {
  defineModel,
  defineEntity,
  defineReport,
  defineChannel,
  defineConsent,
  definePage,
  defineWorkflow,
  defineAgent,
  defineEnv,
  defineNavigation,
  defineSetupStep,
  defineBatchOperation,
} from './define'

// Re-export schema loader utilities (for CRM migrations)
export {
  SCHEMA_FILE_EXTENSIONS,
  loadSchema,
  saveSchema,
  serializeSchemaToJson,
  serializeSchemaToTypeScript,
  transformToBackendSchema,
  transformFromBackendSchema,
  type LoadSchemaOptions,
  type LoadSchemaResult,
  type SerializeSchemaOptions,
  type BackendModelDefinition,
  type BackendFieldDefinition,
  type BackendRelationshipDefinition,
  type BackendDesiredSchema,
} from './schema-loader'

// Re-export resolver utilities for build-time config export
export { loadAndResolveConfig, serializeResolvedConfig, type ResolvedConfig } from './resolver'

// Re-export helper utilities
export { getAllEnvKeys, getRequiredInstallEnvKeys } from './utils'
export {
  DEFAULT_INSTALL_PHASE,
  resolveInstallPhase,
  isPreInstallEnvVar,
  isPostInstallEnvVar,
  filterEnvSchemaByInstallPhase,
  splitProvisionEnvSchema,
  type InstallPhase,
} from './env-phase'
