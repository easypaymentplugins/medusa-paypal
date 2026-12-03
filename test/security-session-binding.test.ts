import { beforeEach, describe, expect, it, vi } from "vitest"

/**
 * Session data sent by the client must never decide a payment.
 *
 * `POST /store/payment-collections/:id/payment-sessions` accepts any `data`
 * object and Medusa passes it to `initiatePayment` (and also stores it next to
 * whatever the provider returns). A client that planted
 * `paypal.capture.status: "COMPLETED"` used to complete its cart as paid with
 * no PayPal order behind it.
 */

type Binding = {
  cartId: string | null
  amount: number | null
  currencyCode: string | null
} | null

vi.mock("../src/modules/paypal/utils/credential-resolver", () => {
  class PayPalCredentialResolver {
    static binding: Binding = null
    async getAccessToken() {
      return { accessToken: "tok", base: "https://api.test" }
    }
    async getSettings() {
      return {
        apiDetails: { currency_code: "EUR" },
        advancedCardSettings: { disabledCards: ["amex"] },
        paypalSettings: {},
        additionalSettings: {},
      }
    }
    async getSessionBinding() {
      return PayPalCredentialResolver.binding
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

import { PayPalCredentialResolver } from "../src/modules/paypal/utils/credential-resolver"
import { paypalFetchWithRetry } from "../src/modules/paypal/utils/paypal-fetch"
import { PayPalPaymentProvider } from "../src/modules/paypal/payment-provider/service"
import { PayPalAdvancedCardProvider } from "../src/modules/paypal/payment-provider/card-service"

const fetchRetryMock = vi.mocked(paypalFetchWithRetry)
const statics = PayPalCredentialResolver as unknown as { binding: Binding }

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

function capturedOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: "ORDER1",
    status: "COMPLETED",
    intent: "CAPTURE",
    purchase_units: [
      {
        custom_id: "cart_1",
        amount: { currency_code: "EUR", value: "50.00" },
        payments: {
          captures: [
            {
              id: "CAP1",
              status: "COMPLETED",
              amount: { currency_code: "EUR", value: "50.00" },
            },
          ],
        },
        ...overrides,
      },
    ],
  }
}

const cradle = { __pg_connection__: {} }
const providers = [
  ["wallet", () => new PayPalPaymentProvider(cradle, {})],
  ["card", () => new PayPalAdvancedCardProvider(cradle, {})],
] as const

const authorizeInput = (data: Record<string, unknown>) =>
  ({ data, context: { idempotency_key: "payses_1" } }) as any

beforeEach(() => {
  fetchRetryMock.mockReset()
  statics.binding = { cartId: "cart_1", amount: 50, currencyCode: "EUR" }
})

describe.each(providers)("%s provider", (_name, make) => {
  it("initiatePayment overwrites every client-supplied key", async () => {
    const provider = make()
    const result = await provider.initiatePayment({
      amount: 50,
      currency_code: "eur",
      data: {
        session_id: "payses_1",
        paypal: { capture: { status: "COMPLETED" } },
        order_id: "ORDER1",
        captured_at: "2026-12-01T00:00:00Z",
      },
    } as any)

    // Medusa stores { ...input.data, ...result.data }: each client key must be
    // overwritten here, not just left out.
    const stored = {
      session_id: "payses_1",
      paypal: { capture: { status: "COMPLETED" } },
      order_id: "ORDER1",
      captured_at: "2026-12-01T00:00:00Z",
      ...result.data,
    }
    expect(stored.paypal).toBeNull()
    expect(stored.order_id).toBeNull()
    expect(stored.captured_at).toBeNull()
    expect(stored.session_id).toBe("payses_1")
    expect(stored).toMatchObject({ amount: 50, currency_code: "EUR" })
  })

  it("never authorizes from a stored COMPLETED capture without a PayPal order", async () => {
    const provider = make()
    await expect(
      provider.authorizePayment(
        authorizeInput({
          amount: 50,
          currency_code: "EUR",
          paypal: { capture: { status: "COMPLETED" } },
          captured_at: "2026-12-01T00:00:00Z",
        })
      )
    ).rejects.toThrow()
    expect(fetchRetryMock).not.toHaveBeenCalled()
  })

  it("fails closed when the PayPal lookup fails, even with captured_at stored", async () => {
    fetchRetryMock.mockResolvedValue(jsonResponse({ name: "ERR" }, 503))
    const provider = make()
    await expect(
      provider.authorizePayment(
        authorizeInput({
          amount: 50,
          currency_code: "EUR",
          paypal: { order_id: "ORDER1", capture_id: "CAP1" },
          captured_at: "2026-12-01T00:00:00Z",
        })
      )
    ).rejects.toThrow(/try again/)
  })

  it("rejects a real PayPal order created for another cart", async () => {
    fetchRetryMock.mockResolvedValue(
      jsonResponse(capturedOrder({ custom_id: "cart_other" }))
    )
    const provider = make()
    await expect(
      provider.authorizePayment(
        authorizeInput({
          amount: 50,
          currency_code: "EUR",
          paypal: { order_id: "ORDER1" },
        })
      )
    ).rejects.toThrow(/different cart/)
  })

  it("rejects an order whose amount differs from the session", async () => {
    fetchRetryMock.mockResolvedValue(
      jsonResponse(
        capturedOrder({ amount: { currency_code: "EUR", value: "1.00" } })
      )
    )
    const provider = make()
    await expect(
      provider.authorizePayment(
        authorizeInput({
          amount: 50,
          currency_code: "EUR",
          paypal: { order_id: "ORDER1" },
        })
      )
    ).rejects.toThrow(/amount/)
  })

  it("rejects when the session's cart can't be resolved", async () => {
    statics.binding = null
    fetchRetryMock.mockResolvedValue(jsonResponse(capturedOrder()))
    const provider = make()
    await expect(
      provider.authorizePayment(
        authorizeInput({
          amount: 50,
          currency_code: "EUR",
          paypal: { order_id: "ORDER1" },
        })
      )
    ).rejects.toThrow(/could not be resolved/)
  })

  it("books a matching, COMPLETED order as captured", async () => {
    fetchRetryMock.mockResolvedValue(jsonResponse(capturedOrder()))
    const provider = make()
    const result = await provider.authorizePayment(
      authorizeInput({
        amount: 50,
        currency_code: "EUR",
        paypal: { order_id: "ORDER1" },
      })
    )
    expect(result.status).toBe("captured")
  })
})
