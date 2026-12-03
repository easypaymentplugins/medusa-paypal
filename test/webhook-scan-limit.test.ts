import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { Modules } from "@medusajs/framework/utils"

vi.mock("../src/modules/paypal/utils/core-workflow", () => ({
  runCoreWorkflow: vi.fn(),
}))

import { processPayPalWebhookEvent } from "../src/modules/paypal/webhook-processor"

/**
 * When a webhook arrives without a custom_id (cart id), the processor falls
 * back to scanning recent PayPal payment sessions for a matching
 * order_id/capture_id. Exhausting the scan window without a match must THROW a
 * retryable error (keeping the event on the retry schedule and ultimately the
 * observable dead-letter queue) instead of silently processing the event
 * without a cart — that would drop a money-state change. Lookup infrastructure
 * failures must propagate for the same reason.
 */

const PAGE_SIZE = 200
const MAX_PAGES = 5

function nonMatchingPage(skip: number, length = PAGE_SIZE) {
  return Array.from({ length }, (_, i) => ({
    id: `ps_${skip + i}`,
    provider_id: "pp_paypal_paypal",
    payment_collection_id: `paycol_${skip + i}`,
    status: "authorized",
    data: { paypal: { order_id: "SOME_OTHER_ORDER" } },
    created_at: "2026-01-01T00:00:00.000Z",
  }))
}

function makeContainer(
  listPaymentSessions: ReturnType<typeof vi.fn>,
  listPaymentCollections = vi.fn(async () => [] as any[])
) {
  const paymentModule = {
    listPaymentSessions,
    listPaymentCollections,
    updatePaymentSession: vi.fn(async () => {}),
  }
  const container = {
    resolve: (key: unknown) => {
      if (key === Modules.PAYMENT) return paymentModule
      if (key === "query") return { graph: vi.fn(async () => ({ data: [] })) }
      throw new Error(`unexpected container key: ${String(key)}`)
    },
  }
  return { container: container as any, paymentModule }
}

/** PAYMENT.CAPTURE.COMPLETED without a custom_id → triggers the fallback scan. */
const inputWithoutCartId = {
  eventType: "PAYMENT.CAPTURE.COMPLETED",
  payload: {
    resource: {
      id: "CAP_MISSING",
      status: "COMPLETED",
      supplementary_data: { related_ids: { order_id: "ORDER_MISSING" } },
    },
  },
}

describe("processPayPalWebhookEvent — cartId fallback scan limit", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("throws a retryable error when the scan limit is reached without a match", async () => {
    const listPaymentSessions = vi.fn(async (_filter, opts: any) =>
      nonMatchingPage(opts?.skip ?? 0)
    )
    const { container } = makeContainer(listPaymentSessions)

    await expect(
      processPayPalWebhookEvent(container, inputWithoutCartId)
    ).rejects.toThrow(/scan limit reached .* will retry/)

    // Exactly the scan window was read — then it gave up loudly.
    expect(listPaymentSessions).toHaveBeenCalledTimes(MAX_PAGES)
    expect(listPaymentSessions).toHaveBeenLastCalledWith(
      expect.objectContaining({ provider_id: expect.any(Array) }),
      expect.objectContaining({
        take: PAGE_SIZE,
        skip: (MAX_PAGES - 1) * PAGE_SIZE,
      })
    )
  })

  it("does not throw when the scan ends before the limit without a match", async () => {
    // A single short page: the store simply has no matching session — that is
    // the permanent "cart cannot be resolved" case, not a truncated scan.
    const listPaymentSessions = vi.fn(async () => nonMatchingPage(0, 10))
    const { container } = makeContainer(listPaymentSessions)

    const result = await processPayPalWebhookEvent(
      container,
      inputWithoutCartId
    )

    expect(listPaymentSessions).toHaveBeenCalledTimes(1)
    expect(result.sessionUpdated).toBe(false)
    expect(result.cartCompleted).toBe(false)
    expect(result.cartId).toBeNull()
  })

  it("rethrows a session-lookup failure so the event is retried", async () => {
    const listPaymentSessions = vi.fn(async () => {
      throw new Error("db connection lost")
    })
    const { container } = makeContainer(listPaymentSessions)

    await expect(
      processPayPalWebhookEvent(container, inputWithoutCartId)
    ).rejects.toThrow(/db connection lost/)
  })
})
