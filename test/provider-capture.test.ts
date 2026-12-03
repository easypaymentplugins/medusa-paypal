import { describe, it, expect, vi, beforeEach } from "vitest"

/**
 * capturePayment is driven by what PayPal already holds for the order, not by
 * whether the session carries a `capture_id`. Regression coverage for the
 * partial-capture bug: after a first partial capture the session always has a
 * capture_id, and the old short-circuit on it returned "success" for every
 * later capture without ever calling PayPal — Medusa booked the money, PayPal
 * never took it.
 */

vi.mock("../src/modules/paypal/utils/credential-resolver", () => {
  class PayPalCredentialResolver {
    static requestedAmount: number | null = null
    /** Sum of the OTHER capture rows Medusa booked on the payment (null = unknown). */
    static bookedTotal: number | null = null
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
      return PayPalCredentialResolver.requestedAmount
    }
    async getBookedCaptureTotal() {
      return PayPalCredentialResolver.bookedTotal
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
import {
  paypalFetch,
  paypalFetchWithRetry,
} from "../src/modules/paypal/utils/paypal-fetch"
import { PayPalPaymentProvider } from "../src/modules/paypal/payment-provider/service"
import { PayPalAdvancedCardProvider } from "../src/modules/paypal/payment-provider/card-service"

const fetchMock = vi.mocked(paypalFetch)
const fetchRetryMock = vi.mocked(paypalFetchWithRetry)
const resolverStatics = PayPalCredentialResolver as unknown as {
  requestedAmount: number | null
  bookedTotal: number | null
}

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

type Capture = { id: string; status: string; amount: { value: string } }

function liveOrder(opts: {
  intent?: "AUTHORIZE" | "CAPTURE"
  total?: string
  captures?: Capture[]
  authorizationId?: string | null
}) {
  const {
    intent = "AUTHORIZE",
    total = "50.00",
    captures = [],
    authorizationId = "AUTH1",
  } = opts
  return {
    id: "ORDER1",
    intent,
    status: "COMPLETED",
    purchase_units: [
      {
        amount: { currency_code: "EUR", value: total },
        payments: {
          ...(authorizationId
            ? { authorizations: [{ id: authorizationId, status: "CREATED" }] }
            : {}),
          captures,
        },
      },
    ],
  }
}

function makeProvider(kind: "wallet" | "card" = "wallet") {
  const cradle = { __pg_connection__: { raw: async () => {} } }
  return kind === "wallet"
    ? new PayPalPaymentProvider(cradle, {})
    : new PayPalAdvancedCardProvider(cradle, {})
}

function captureInput(paypal: Record<string, unknown>, key = "capt_1") {
  return {
    data: { amount: 50, currency_code: "EUR", paypal },
    context: { idempotency_key: key },
  } as any
}

const firstPartial: Capture = {
  id: "CAP1",
  status: "COMPLETED",
  amount: { value: "20.00" },
}

describe("capturePayment — partial captures against an authorization", () => {
  beforeEach(() => {
    fetchMock.mockReset()
    fetchRetryMock.mockReset()
    resolverStatics.requestedAmount = null
    resolverStatics.bookedTotal = null
  })

  it.each(["wallet", "card"] as const)(
    "[%s] captures the remaining amount even though the session already has a capture_id",
    async (kind) => {
      resolverStatics.requestedAmount = 30
      fetchRetryMock.mockResolvedValueOnce(
        jsonResponse(liveOrder({ captures: [firstPartial] }))
      )
      fetchRetryMock.mockResolvedValueOnce(
        jsonResponse(
          {
            id: "CAP2",
            status: "COMPLETED",
            amount: { currency_code: "EUR", value: "30.00" },
            final_capture: true,
          },
          201
        )
      )

      const out = await makeProvider(kind).capturePayment(
        captureInput(
          {
            order_id: "ORDER1",
            authorization_id: "AUTH1",
            capture_id: "CAP1",
            capture: firstPartial,
            captures: [{ id: "CAP1", status: "COMPLETED" }],
          },
          "capt_2"
        )
      )

      // Call 0 is the order-details lookup; call 1 is the real PayPal capture
      // for exactly the remaining 30.00, and it closes the authorization.
      expect(fetchRetryMock).toHaveBeenCalledTimes(2)
      const [url, init] = fetchRetryMock.mock.calls[1]
      expect(String(url)).toBe(
        "https://api.test/v2/payments/authorizations/AUTH1/capture"
      )
      expect(JSON.parse(String(init?.body))).toEqual({
        amount: { currency_code: "EUR", value: "30.00" },
        final_capture: true,
      })
      expect(
        (init?.headers as Record<string, string>)["PayPal-Request-Id"]
      ).toBe("capt_2-capture-ORDER1-30")

      const paypal = (out.data as any).paypal
      expect(paypal.capture_id).toBe("CAP2")
      expect(paypal.captures.map((c: any) => c.id).sort()).toEqual([
        "CAP1",
        "CAP2",
      ])
      expect((out.data as any).captured_at).toBeTruthy()
    }
  )

  it("does not close the authorization when a further partial remains", async () => {
    resolverStatics.requestedAmount = 20
    fetchRetryMock.mockResolvedValueOnce(
      jsonResponse(liveOrder({ captures: [] }))
    )
    fetchRetryMock.mockResolvedValueOnce(
      jsonResponse(
        { id: "CAP1", status: "COMPLETED", amount: { value: "20.00" } },
        201
      )
    )

    await makeProvider().capturePayment(
      captureInput({ order_id: "ORDER1", authorization_id: "AUTH1" })
    )

    const body = JSON.parse(String(fetchRetryMock.mock.calls[1][1]?.body))
    expect(body).toEqual({
      amount: { currency_code: "EUR", value: "20.00" },
      final_capture: false,
    })
  })

  it("is idempotent once PayPal holds the full amount as COMPLETED captures", async () => {
    resolverStatics.requestedAmount = 30
    fetchRetryMock.mockResolvedValueOnce(
      jsonResponse(
        liveOrder({
          captures: [
            firstPartial,
            { id: "CAP2", status: "COMPLETED", amount: { value: "30.00" } },
          ],
        })
      )
    )

    const out = await makeProvider().capturePayment(
      captureInput({ order_id: "ORDER1", authorization_id: "AUTH1" })
    )

    // Only the order-details lookup — no capture POST.
    expect(fetchRetryMock).toHaveBeenCalledTimes(1)
    expect((out.data as any).paypal.capture_id).toBe("CAP2")
    expect((out.data as any).captured_at).toBeTruthy()
  })

  it("refuses to book a PENDING capture that fills the remainder", async () => {
    resolverStatics.requestedAmount = 30
    fetchRetryMock.mockResolvedValueOnce(
      jsonResponse(
        liveOrder({
          captures: [
            firstPartial,
            { id: "CAP2", status: "PENDING", amount: { value: "30.00" } },
          ],
        })
      )
    )

    await expect(
      makeProvider().capturePayment(
        captureInput({ order_id: "ORDER1", authorization_id: "AUTH1" })
      )
    ).rejects.toThrow(/has COMPLETED/)
    expect(fetchRetryMock).toHaveBeenCalledTimes(1)
  })

  it("refuses (does not clamp) a request above what remains capturable", async () => {
    // 20 already captured of 50, admin asks for 40.
    resolverStatics.requestedAmount = 40
    fetchRetryMock.mockResolvedValueOnce(
      jsonResponse(liveOrder({ captures: [firstPartial] }))
    )

    await expect(
      makeProvider().capturePayment(
        captureInput({ order_id: "ORDER1", authorization_id: "AUTH1" })
      )
    ).rejects.toThrow(/can only capture 30\.00 EUR more/)
    expect(fetchRetryMock).toHaveBeenCalledTimes(1)
  })

  it("still refuses a partial capture against a CAPTURE-intent order", async () => {
    resolverStatics.requestedAmount = 20
    fetchRetryMock.mockResolvedValueOnce(
      jsonResponse(liveOrder({ intent: "CAPTURE", authorizationId: null }))
    )

    await expect(
      makeProvider().capturePayment(captureInput({ order_id: "ORDER1" }))
    ).rejects.toThrow(/partial capture .* is not supported/)
    expect(fetchRetryMock).toHaveBeenCalledTimes(1)
  })

  it("second partial capture proceeds when Medusa's ledger already books the first one", async () => {
    // Normal flow: PayPal 20 captured, Medusa has the 20 row → nothing
    // unbooked → capture the requested 30.
    resolverStatics.requestedAmount = 30
    resolverStatics.bookedTotal = 20
    fetchRetryMock.mockResolvedValueOnce(
      jsonResponse(liveOrder({ captures: [firstPartial] }))
    )
    fetchRetryMock.mockResolvedValueOnce(
      jsonResponse(
        { id: "CAP2", status: "COMPLETED", amount: { value: "30.00" } },
        201
      )
    )

    const out = await makeProvider().capturePayment(
      captureInput({ order_id: "ORDER1", authorization_id: "AUTH1" }, "capt_2")
    )
    expect(fetchRetryMock).toHaveBeenCalledTimes(2)
    expect((out.data as any).paypal.capture_id).toBe("CAP2")
  })

  it("does not charge twice when retrying a capture Medusa failed to record", async () => {
    // PayPal took 20, Medusa's write failed and the row was deleted; the admin
    // retries 20 with a fresh capture row. The 20 PayPal holds is unbooked in
    // Medusa → it IS this capture.
    resolverStatics.requestedAmount = 20
    resolverStatics.bookedTotal = 0
    fetchRetryMock.mockResolvedValueOnce(
      jsonResponse(liveOrder({ captures: [firstPartial] }))
    )

    const out = await makeProvider().capturePayment(
      captureInput(
        { order_id: "ORDER1", authorization_id: "AUTH1" },
        "capt_retry"
      )
    )
    expect(fetchRetryMock).toHaveBeenCalledTimes(1)
    expect((out.data as any).paypal.capture_id).toBe("CAP1")
    expect((out.data as any).captured_at).toBeTruthy()
  })

  it("still captures when the unbooked amount does not cover the request", async () => {
    // PayPal holds 20 Medusa never booked, but the admin asks for 30: the 20
    // can't be this capture, so capture the 30 (30 remains capturable).
    resolverStatics.requestedAmount = 30
    resolverStatics.bookedTotal = 0
    fetchRetryMock.mockResolvedValueOnce(
      jsonResponse(liveOrder({ captures: [firstPartial] }))
    )
    fetchRetryMock.mockResolvedValueOnce(
      jsonResponse(
        { id: "CAP2", status: "COMPLETED", amount: { value: "30.00" } },
        201
      )
    )

    await makeProvider().capturePayment(
      captureInput({ order_id: "ORDER1", authorization_id: "AUTH1" })
    )
    expect(fetchRetryMock).toHaveBeenCalledTimes(2)
    expect(JSON.parse(String(fetchRetryMock.mock.calls[1][1]?.body))).toEqual({
      amount: { currency_code: "EUR", value: "30.00" },
      final_capture: true,
    })
  })

  it("refuses to book an unbooked capture that is still PENDING on retry", async () => {
    resolverStatics.requestedAmount = 20
    resolverStatics.bookedTotal = 0
    fetchRetryMock.mockResolvedValueOnce(
      jsonResponse(
        liveOrder({
          captures: [
            { id: "CAP1", status: "PENDING", amount: { value: "20.00" } },
          ],
        })
      )
    )

    await expect(
      makeProvider().capturePayment(
        captureInput({ order_id: "ORDER1", authorization_id: "AUTH1" })
      )
    ).rejects.toThrow(/has COMPLETED/)
    expect(fetchRetryMock).toHaveBeenCalledTimes(1)
  })

  it("only short-circuits on stored data when PayPal is unreachable AND the stored capture covers the session", async () => {
    resolverStatics.requestedAmount = 50
    // Order lookup fails.
    fetchRetryMock.mockResolvedValueOnce(
      jsonResponse({ name: "SERVER_ERROR" }, 503)
    )

    const out = await makeProvider().capturePayment(
      captureInput({
        order_id: "ORDER1",
        capture_id: "CAPX",
        capture: {
          id: "CAPX",
          status: "COMPLETED",
          amount: { value: "50.00" },
        },
      })
    )
    // Only the (failed) order-details lookup — no capture POST.
    expect(fetchRetryMock).toHaveBeenCalledTimes(1)
    expect((out.data as any).paypal.capture_id).toBe("CAPX")

    // Same outage, but the stored capture is only a partial: fall through to a
    // real capture attempt (PayPal's request id / limits keep it safe).
    fetchRetryMock.mockResolvedValueOnce(
      jsonResponse({ name: "SERVER_ERROR" }, 503)
    )
    fetchRetryMock.mockResolvedValueOnce(
      jsonResponse(
        { id: "CAP2", status: "COMPLETED", amount: { value: "30.00" } },
        201
      )
    )
    resolverStatics.requestedAmount = 30
    await makeProvider().capturePayment(
      captureInput({
        order_id: "ORDER1",
        authorization_id: "AUTH1",
        capture_id: "CAP1",
        capture: firstPartial,
      })
    )
    // Two lookups above (one per capturePayment call) plus the capture POST.
    expect(fetchRetryMock).toHaveBeenCalledTimes(3)
  })
})
