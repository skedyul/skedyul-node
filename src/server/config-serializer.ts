/**
 * Config serialization utilities for the /config endpoint.
 */

import type { SkedyulConfig, SerializableSkedyulConfig, ProvisionConfig } from '../config/app-config'
import type { BatchOperationRegistry, ToolRegistry, WebhookRegistry } from '../types'
import { normalizeToolUi, type QueueTouchPoint } from '../types/tool'
import type { BatchOperationMetadata } from '../config/app-config'

/**
 * Serializes a SkedyulConfig into a SerializableSkedyulConfig.
 * Used by both serverless and dedicated servers for the /config endpoint.
 * 
 * Note: provision and agents are included if they are direct objects (not promises).
 * Promise-based configs from skedyul.config.ts are resolved at build time, not runtime.
 */
export function serializeConfig(config: SkedyulConfig): SerializableSkedyulConfig {
  const registry = config.tools as ToolRegistry | undefined
  const webhookRegistry = config.webhooks as WebhookRegistry | undefined
  const batchOperations = serializeBatchOperations(config.batchOperations)
  
  return {
    name: config.name,
    version: config.version,
    description: config.description,
    computeLayer: config.computeLayer,
    tools: registry
      ? Object.entries(registry).map(([key, tool]) => ({
          name: tool.name || key,
          description: tool.description,
          ui: normalizeToolUi(tool.ui),
          // Read timeout/retries from top-level first, then fallback to config
          timeout: (tool.timeout ?? tool.config?.timeout) as number | undefined,
          retries: (tool.retries ?? tool.config?.retries) as number | undefined,
          queueTouchPoints: (tool.queueTouchPoints ??
            tool.config?.queueTouchPoints) as import('../types/tool').QueueTouchPoint[] | undefined,
          rateLimitHandoff: (tool.rateLimitHandoff ??
            tool.config?.rateLimitHandoff) as
            | import('../types/tool').RateLimitHandoff
            | undefined,
        }))
      : [],
    webhooks: webhookRegistry
      ? Object.values(webhookRegistry).map((w) => ({
          name: w.name,
          description: w.description,
          methods: w.methods ?? ['POST'],
          type: w.type ?? 'WEBHOOK',
        }))
      : [],
    provision: isProvisionConfig(config.provision) ? config.provision : undefined,
    agents: config.agents,
    events: config.events,
    queues: config.queues,
    ...(batchOperations.length > 0 ? { batchOperations } : {}),
  }
}

/**
 * What the platform needs to know about each batch operation before it calls
 * one: its name and the queues it touches, so the platform can take those
 * locks first. The handlers stay in the app.
 */
function serializeBatchOperations(value: unknown): BatchOperationMetadata[] {
  if (!value || typeof value !== 'object' || value instanceof Promise) return []
  return Object.entries(value as BatchOperationRegistry).flatMap(([key, operation]) => {
    if (!operation || typeof operation !== 'object') return []
    const definition = operation as unknown as Record<string, unknown>
    const touchPoints = definition.queueTouchPoints
    return [
      {
        handle: typeof definition.handle === 'string' ? definition.handle : key,
        label: typeof definition.label === 'string' ? definition.label : key,
        ...(typeof definition.description === 'string'
          ? { description: definition.description }
          : {}),
        ...(typeof definition.entity === 'string' ? { entity: definition.entity } : {}),
        ...(Array.isArray(touchPoints) && touchPoints.length > 0
          ? { queueTouchPoints: touchPoints as QueueTouchPoint[] }
          : {}),
      },
    ]
  })
}

/**
 * Type guard to check if provision is a direct ProvisionConfig (not a promise)
 */
function isProvisionConfig(value: unknown): value is ProvisionConfig {
  return value !== undefined && value !== null && !(value instanceof Promise)
}
