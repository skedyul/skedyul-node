import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PAYMENT_UPSERT_MAX_ITEMS, payment } from '../src'
import type { PaymentInput, PaymentUpsertResult } from '../src'

// Typed so the test stops compiling if the reported shape changes.
const paid: PaymentInput = {
  externalId: 'ch_1',
  status: 'paid',
  amount: 7600,
  currency: 'AUD',
  occurredAt: '2026-12-06T16:07:58Z',
  payer: { entity: 'member', match: 'm_1' },
}

test('payment.upsertMany posts the items to the core API and returns the counts', async () => {
  const original = globalThis.fetch
  const previous = { url: process.env.SKEDYUL_API_URL, token: process.env.SKEDYUL_API_TOKEN }
  process.env.SKEDYUL_API_URL = 'https://platform.test'
  process.env.SKEDYUL_API_TOKEN = 'sk_wkp_test'
  const calls: Array<{ url: string; body: unknown }> = []
  const answer: PaymentUpsertResult = { created: 1, updated: 0, linked: 1, unlinked: 0, errors: [] }
  globalThis.fetch = (async (url: unknown, init?: { body?: unknown }) => {
    calls.push({ url: String(url), body: JSON.parse(String(init?.body ?? '{}')) })
    return new Response(JSON.stringify({ success: true, data: answer, errors: [] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }) as typeof fetch
  try {
    const result = await payment.upsertMany([paid])
    assert.deepEqual(result, answer)
    assert.equal(calls.length, 1)
    assert.match(calls[0]!.url, /\/api\/core$/)
    assert.deepEqual(calls[0]!.body, { method: 'payment.upsertMany', params: { items: [paid] } })
  } finally {
    globalThis.fetch = original
    process.env.SKEDYUL_API_URL = previous.url
    process.env.SKEDYUL_API_TOKEN = previous.token
  }
})

test('the call limit matches the platform', () => {
  assert.equal(PAYMENT_UPSERT_MAX_ITEMS, 500)
})
