import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PAYMENT_CREATE_MAX_ITEMS, payment } from '../src'
import type {
  PaymentInput,
  PaymentCreateResult,
  PaymentProviderDefinition,
  ProvisionConfig,
} from '../src'

// Typed so the test stops compiling if the reported shape changes.
const paid: PaymentInput = {
  provider: 'cardco',
  identifier: 'm_1',
  name: 'Maya Tran',
  externalId: 'ch_1',
  status: 'paid',
  amount: 7600,
  currency: 'AUD',
  occurredAt: '2026-12-06T16:07:58Z',
}

test('payment.create posts the items to the core API and returns the counts', async () => {
  const original = globalThis.fetch
  const previous = { url: process.env.SKEDYUL_API_URL, token: process.env.SKEDYUL_API_TOKEN }
  process.env.SKEDYUL_API_URL = 'https://platform.test'
  process.env.SKEDYUL_API_TOKEN = 'sk_wkp_test'
  const calls: Array<{ url: string; body: unknown }> = []
  const answer: PaymentCreateResult = { created: 1, updated: 0, payersCreated: 1, errors: [] }
  globalThis.fetch = (async (url: unknown, init?: { body?: unknown }) => {
    calls.push({ url: String(url), body: JSON.parse(String(init?.body ?? '{}')) })
    return new Response(JSON.stringify({ success: true, data: answer, errors: [] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }) as typeof fetch
  try {
    const result = await payment.create([paid])
    assert.deepEqual(result, answer)
    assert.equal(calls.length, 1)
    assert.match(calls[0]!.url, /\/api\/core$/)
    assert.deepEqual(calls[0]!.body, { method: 'payment.create', params: { items: [paid] } })
  } finally {
    globalThis.fetch = original
    process.env.SKEDYUL_API_URL = previous.url
    process.env.SKEDYUL_API_TOKEN = previous.token
  }
})

test('the call limit matches the platform', () => {
  assert.equal(PAYMENT_CREATE_MAX_ITEMS, 500)
})

test('a provision config declares payment providers', () => {
  // Typed so the test stops compiling if the declared shape changes.
  const provider: PaymentProviderDefinition = {
    handle: 'cardco',
    name: 'CardCo',
    identifierLabel: 'CardCo customer ID',
    importOperation: 'import_payments',
  }
  const provision: ProvisionConfig = { paymentProviders: [provider, { handle: 'cash', name: 'Cash' }] }
  assert.equal(provision.paymentProviders?.length, 2)
  assert.equal(provision.paymentProviders?.[0]?.importOperation, 'import_payments')
})

test('batch operations are serialized with the queues they touch', async () => {
  const { serializeConfig } = await import('../src/server/config-serializer')
  const config = serializeConfig({
    name: 'app',
    batchOperations: {
      import_payments: {
        handle: 'import_payments',
        label: 'Import payments',
        entity: 'member',
        queueTouchPoints: [{ queue: 'provider_api', estimatedCalls: 1 }],
        iterate: async () => ({ items: [], pagination: { hasMore: false } }),
      },
    },
  } as never)
  assert.deepEqual(config.batchOperations, [
    {
      handle: 'import_payments',
      label: 'Import payments',
      entity: 'member',
      queueTouchPoints: [{ queue: 'provider_api', estimatedCalls: 1 }],
    },
  ])
  // No operations: the key is left out, as before.
  assert.equal('batchOperations' in serializeConfig({ name: 'app' } as never), false)
})
