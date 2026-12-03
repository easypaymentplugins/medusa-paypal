import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import PayPalModuleService from "../src/modules/paypal/service"
import { getPayPalConfig } from "../src/modules/paypal/types/config"

/**
 * Seller status is read with the SELLER's own credentials. Onboarding is
 * `integration_type: FIRST_PARTY`, and PayPal answers this call with 401 when
 * it comes with the partner's token ("If it's a first party integration this
 * request shouldn't come with the partner scope"). The app access token is
 * re-used rather than re-minted.
 */

const PAYPAL_STATUS_URL =
  "https://api-m.sandbox.paypal.com/v1/customer/partners/PARTNER1/merchant-integrations/SELLER1"

const SELLER_STATUS = {
  merchant_id: "SELLER1",
  payments_receivable: true,
  primary_email: "seller@example.com",
  primary_email_confirmed: false,
  products: [
    { name: "PPCP_STANDARD", vetting_status: "SUBSCRIBED" },
    { name: "PPCP_CUSTOM", vetting_status: "IN_REVIEW" },
  ],
  capabilities: [{ name: "PAY_WITH_PAYPAL", status: "ACTIVE" }],
}

function connectedRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "conn_1",
    environment: "sandbox",
    seller_merchant_id: "SELLER1",
    seller_email: null,
    app_access_token: "cached-app-token",
    app_access_token_expires_at: new Date(Date.now() + 3600_000).toISOString(),
    metadata: {
      credentials: {
        sandbox: {
          client_id: "client-1",
          client_secret: "secret-1",
          seller_merchant_id: "SELLER1",
        },
        live: {
          client_id: "live-client",
          client_secret: "live-secret",
          seller_merchant_id: "LIVESELLER1",
        },
      },
    },
    ...overrides,
  }
}

/** The service without Medusa's container: only what these paths touch. */
function makeService(row: Record<string, any> | null) {
  const svc: any = Object.create(PayPalModuleService.prototype)
  svc.cfg = getPayPalConfig()
  svc.getCurrentRow = vi.fn(async () => row)
  svc.updatePayPalConnections = vi.fn(async (data: any) => data)
  svc.createPayPalConnections = vi.fn(async (data: any) => data)
  svc.ensureWebhookRegistration = vi.fn(async () => "")
  svc.recordAuditEvent = vi.fn(async () => null)
  svc.ensureSettingsDefaults = vi.fn(async () => ({
    onboarding: { partner_merchant_id_sandbox: "PARTNER1" },
    apiDetails: {},
  }))
  return svc
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })
}

describe("seller status lookup", () => {
  const realFetch = global.fetch
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    delete process.env.PAYPAL_PARTNER_SERVICE_URL
    fetchMock = vi.fn()
    global.fetch = fetchMock as any
    vi.spyOn(console, "warn").mockImplementation(() => {})
    vi.spyOn(console, "info").mockImplementation(() => {})
  })

  afterEach(() => {
    global.fetch = realFetch
    vi.restoreAllMocks()
  })

  it("asks PayPal directly with the seller's cached app access token", async () => {
    fetchMock.mockImplementation(async () => jsonResponse(SELLER_STATUS))
    const svc = makeService(connectedRow())

    const status = await svc.getMerchantStatus("sandbox", { refresh: true })

    // One call, to PayPal — nothing goes through the partner service, and no
    // /v1/oauth2/token call is made because the cached token is re-used.
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toBe(PAYPAL_STATUS_URL)
    expect(init.method).toBe("GET")
    const headers = new Headers(init.headers)
    expect(headers.get("Authorization")).toBe("Bearer cached-app-token")
    expect(headers.get("PayPal-Partner-Attribution-Id")).toBe("MBJ_Medusa_SI")

    expect(status.available).toBe(true)
    expect(status).not.toHaveProperty("source")
    expect(status.paypal_payments.enabled).toBe(true)
    expect(status.card_payments.enabled).toBe(false)
    expect(status.notices.map((n: any) => n.code)).toEqual([
      "email_not_confirmed",
      "card_payments_not_enabled",
    ])
  })

  it("never calls the partner service for the status", async () => {
    fetchMock.mockImplementation(async () => jsonResponse(SELLER_STATUS))
    const svc = makeService(connectedRow())

    await svc.getMerchantStatus("sandbox", { refresh: true })

    const hosts = fetchMock.mock.calls.map(
      (call) => new URL(String(call[0])).hostname
    )
    expect(hosts).toEqual(["api-m.sandbox.paypal.com"])
  })

  it("caches the result and re-reads it on refresh", async () => {
    fetchMock.mockImplementation(async () => jsonResponse(SELLER_STATUS))
    const svc = makeService(connectedRow())

    await svc.getMerchantStatus("sandbox", { refresh: true })
    await svc.getMerchantStatus("sandbox")
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await svc.getMerchantStatus("sandbox", { refresh: true })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("reports the lookup as unavailable instead of throwing", async () => {
    fetchMock.mockImplementation(async () =>
      jsonResponse({ name: "AUTHORIZATION_ERROR" }, 401)
    )
    const svc = makeService(connectedRow())

    const status = await svc.getMerchantStatus("sandbox", { refresh: true })

    expect(status.available).toBe(false)
    expect(status.reason).toBe("lookup_failed")
    expect(status.notices).toEqual([])
  })

  it("does not read the status of the environment that is not active", async () => {
    // The cached app token belongs to the active (sandbox) environment; using
    // it against live would be the wrong account's credentials.
    const svc = makeService(connectedRow())

    const status = await svc.getMerchantStatus("live", { refresh: true })

    expect(status.available).toBe(false)
    expect(status.reason).toBe("inactive_environment")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("does not call out when the seller is not connected or has no merchant id", async () => {
    expect((await makeService(null).getMerchantStatus("sandbox")).reason).toBe(
      "not_connected"
    )

    const noMerchant = connectedRow({ seller_merchant_id: null })
    delete (noMerchant.metadata as any).credentials.sandbox.seller_merchant_id
    expect(
      (await makeService(noMerchant).getMerchantStatus("sandbox")).reason
    ).toBe("merchant_id_unknown")

    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe("app access token re-use on credential saves", () => {
  beforeEach(() => {
    vi.spyOn(console, "info").mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("keeps the cached token when the same credentials are saved again", async () => {
    const svc = makeService(connectedRow())

    await svc.saveSellerCredentials({
      clientId: "client-1",
      clientSecret: "secret-1",
      sellerEmail: "seller@example.com",
    })

    const update = svc.updatePayPalConnections.mock.calls[0][0]
    expect(update.seller_email).toBe("seller@example.com")
    expect("app_access_token" in update).toBe(false)
    expect("app_access_token_expires_at" in update).toBe(false)
  })

  it("drops the cached token when the credentials change", async () => {
    const svc = makeService(connectedRow())

    await svc.saveSellerCredentials({
      clientId: "client-2",
      clientSecret: "secret-2",
    })

    const update = svc.updatePayPalConnections.mock.calls[0][0]
    expect(update.app_access_token).toBeNull()
    expect(update.app_access_token_expires_at).toBeNull()
  })
})
