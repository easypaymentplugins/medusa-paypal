import { describe, it, expect, vi, beforeEach } from "vitest"

/**
 * refundPayment resolves the refund amount through resolveRefundAmount, which
 * must refuse a missing/zero/invalid amount instead of falling through to an
 * EMPTY PayPal payload — an empty refund body means "refund the FULL remaining
 * capture", so a buggy amount coercion would silently turn a partial refund
 * into a full one.
 */

vi.mock("../src/modules/paypal/utils/credential-resolver", () => {
  class PayPalCredentialResolver {
    async getAccessToken() {
      return {
        accessToken: "tok",
        base: "https://api.test",
        environment: "sandbox",
      }
    }
    async getSettings() {
      return {
        apiDetails: { currency_code: "EUR" },
        advancedCardSettings: {},
        paypalSettings: {},
        additionalSettings: {},
      }
    }
    async getRequestedCaptureAmount() {
      return null
    }
    async getBookedCaptureTotal() {
      return null
    }
    async recordAuditEvent() {}
    async recordMetric() {}
  }
  return { PayPalCredentialResolver }
})

vi.mock("../src/modules/paypal/utils/paypal-fetch", () => ({
  paypalFetch: vi.fn(),
  paypalFetchWithRetry: vi.fn(),
}))

import {
  paypalFetch,
  paypalFetchWithRetry,
} from "../src/modules/paypal/utils/paypal-fetch"
import { PayPalPaymentProvider } from "../src/modules/paypal/payment-provider/service"
import { PayPalAdvancedCardProvider } from "../src/modules/paypal/payment-provider/card-service"

const fetchMock = vi.mocked(paypalFetch)
const fetchRetryMock = vi.mocked(paypalFetchWithRetry)

function jsonResponse(body: unknown, status = 200) {
  const text = JSON.stringify(body)
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => text,
    json: async () => JSON.parse(text),
    headers: { get: () => null },
  } as unknown as Response
}

function makeProvider(kind: "wallet" | "card" = "wallet") {
  const cradle = { __pg_connection__: { raw: async () => {} } }
  return kind === "wallet"
    ? new PayPalPaymentProvider(cradle, {})
    : new PayPalAdvancedCardProvider(cradle, {})
}

function refundInput(
  amount: unknown,
  paypal: Record<string, unknown> = { capture_id: "CAP1" }
) {
  return {
    amount,
    data: { amount: 50, currency_code: "EUR", paypal },
    context: { idempotency_key: "ref_1" },
  } as any
}

const completedRefund = {
  id: "REF1",
  status: "COMPLETED",
  amount: { value: "20.00" },
}

describe("refundPayment — refund amount validation (resolveRefundAmount)", () => {
  beforeEach(() => {
    fetchMock.mockReset()
    fetchRetryMock.mockReset()
  })

  it.each(["wallet", "card"] as const)(
    "[%s] rejects a refund without an amount and never calls PayPal",
    async (kind) => {
      await expect(
        makeProvider(kind).refundPayment(refundInput(undefined))
      ).rejects.toThrow(/Refund amount is required/)
      await expect(
        makeProvider(kind).refundPayment(refundInput(null))
      ).rejects.toThrow(/Refund amount is required/)

      expect(fetchRetryMock).not.toHaveBeenCalled()
      expect(fetchMock).not.toHaveBeenCalled()
    }
  )

  it.each(["wallet", "card"] as const)(
    "[%s] rejects a zero or negative amount and never calls PayPal",
    async (kind) => {
      await expect(
        makeProvider(kind).refundPayment(refundInput(0))
      ).rejects.toThrow(/Invalid refund amount/)
      await expect(
        makeProvider(kind).refundPayment(refundInput(-5))
      ).rejects.toThrow(/Invalid refund amount/)

      expect(fetchRetryMock).not.toHaveBeenCalled()
      expect(fetchMock).not.toHaveBeenCalled()
    }
  )

  it.each(["wallet", "card"] as const)(
    "[%s] sends an explicit amount body for a valid partial refund (never an empty body)",
    async (kind) => {
      fetchRetryMock.mockResolvedValueOnce(jsonResponse(completedRefund, 201))

      const out = await makeProvider(kind).refundPayment(refundInput(20))

      expect(fetchRetryMock).toHaveBeenCalledTimes(1)
      const [url, init] = fetchRetryMock.mock.calls[0]
      expect(String(url)).toBe(
        "https://api.test/v2/payments/captures/CAP1/refund"
      )
      const body = JSON.parse(String(init?.body))
      expect(body.amount).toEqual({ currency_code: "EUR", value: "20.00" })
      expect(
        (init?.headers as Record<string, string>)["PayPal-Request-Id"]
      ).toBe("ref_1-refund-CAP1-20")

      const paypal = (out.data as any).paypal
      expect(paypal.refund_id).toBe("REF1")
      expect((out.data as any).refunded_at).toBeTruthy()
    }
  )

  it("[card] passes a session refund_reason through as note_to_payer, truncated to 255", async () => {
    fetchRetryMock.mockResolvedValueOnce(jsonResponse(completedRefund, 201))
    const longReason = "x".repeat(300)

    await makeProvider("card").refundPayment(
      refundInput(20, { capture_id: "CAP1", refund_reason: longReason })
    )

    const body = JSON.parse(String(fetchRetryMock.mock.calls[0][1]?.body))
    expect(body.note_to_payer).toBe("x".repeat(255))
    expect(body.note_to_payer).toHaveLength(255)
    // The explicit amount is still present alongside the note.
    expect(body.amount).toEqual({ currency_code: "EUR", value: "20.00" })
  })

  it("[card] omits note_to_payer when the session has no refund reason", async () => {
    fetchRetryMock.mockResolvedValueOnce(jsonResponse(completedRefund, 201))

    await makeProvider("card").refundPayment(refundInput(20))

    const body = JSON.parse(String(fetchRetryMock.mock.calls[0][1]?.body))
    expect(body).not.toHaveProperty("note_to_payer")
  })
})
