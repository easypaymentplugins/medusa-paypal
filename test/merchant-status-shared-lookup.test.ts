import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import PayPalModuleService from "../src/modules/paypal/service"
import { getPayPalConfig } from "../src/modules/paypal/types/config"

/**
 * The admin asks for the seller's status from several places at the same
 * moment (the Connection page mounts the warnings while onboarding is still
 * reading the seller's email). One onboarding used to produce five identical
 * PayPal calls; they now share one.
 */

const SELLER_STATUS = {
  merchant_id: "SELLER9",
  payments_receivable: true,
  primary_email: "seller@example.com",
  primary_email_confirmed: true,
  products: [
    { name: "PPCP_STANDARD", vetting_status: "SUBSCRIBED" },
    { name: "PPCP_CUSTOM", vetting_status: "SUBSCRIBED" },
  ],
  capabilities: [
    { name: "PAY_WITH_PAYPAL", status: "ACTIVE" },
    { name: "CUSTOM_CARD_PROCESSING", status: "ACTIVE" },
  ],
}

function makeService() {
  const row = {
    id: "conn_9",
    environment: "sandbox",
    seller_merchant_id: "SELLER9",
    app_access_token: "cached-app-token",
    app_access_token_expires_at: new Date(Date.now() + 3600_000).toISOString(),
    metadata: {
      credentials: {
        sandbox: {
          client_id: "client-9",
          client_secret: "secret-9",
          seller_merchant_id: "SELLER9",
        },
      },
    },
  }
  const svc: any = Object.create(PayPalModuleService.prototype)
  svc.cfg = getPayPalConfig()
  svc.getCurrentRow = vi.fn(async () => row)
  svc.updatePayPalConnections = vi.fn(async (data: any) => data)
  svc.ensureWebhookRegistration = vi.fn(async () => "")
  svc.recordAuditEvent = vi.fn(async () => null)
  svc.ensureSettingsDefaults = vi.fn(async () => ({
    onboarding: { partner_merchant_id_sandbox: "PARTNER1" },
    apiDetails: {},
  }))
  return svc
}

describe("shared seller status lookup", () => {
  const realFetch = global.fetch
  let fetchMock: ReturnType<typeof vi.fn>
  let release: () => void

  beforeEach(() => {
    delete process.env.PAYPAL_PARTNER_SERVICE_URL
    // Hold PayPal's answer until the test lets it go, so several callers are
    // provably waiting on the same request.
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    fetchMock = vi.fn(async () => {
      await gate
      return new Response(JSON.stringify(SELLER_STATUS), { status: 200 })
    })
    global.fetch = fetchMock as any
    vi.spyOn(console, "info").mockImplementation(() => {})
    vi.spyOn(console, "warn").mockImplementation(() => {})
  })

  afterEach(() => {
    global.fetch = realFetch
    vi.restoreAllMocks()
  })

  it("makes one call for requests that arrive together", async () => {
    const svc = makeService()

    const first = svc.getMerchantStatus("sandbox", { refresh: true })
    const second = svc.getMerchantStatus("sandbox")
    const third = svc.getMerchantStatus("sandbox")
    // The onboarding exchange reads the same answer for the seller's email.
    const details = svc.fetchMerchantIntegrationDetails("sandbox", "SELLER9")

    await new Promise((resolve) => setTimeout(resolve, 10))
    release()
    const [a, b, c, d] = await Promise.all([first, second, third, details])

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(a.available && b.available && c.available).toBe(true)
    expect(a.checked_at).toBe(b.checked_at)
    expect(d.primary_email).toBe("seller@example.com")
  })

  it("keeps the answer when the same credentials are saved again", async () => {
    const svc = makeService()
    release()

    await svc.getMerchantStatus("sandbox", { refresh: true })
    // Onboarding saves a second time to add the seller's email.
    await svc.saveSellerCredentials({
      clientId: "client-9",
      clientSecret: "secret-9",
      sellerEmail: "seller@example.com",
    })
    await svc.getMerchantStatus("sandbox")

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("reads the status again for a different account", async () => {
    const svc = makeService()
    release()

    await svc.getMerchantStatus("sandbox", { refresh: true })
    await svc.saveSellerCredentials({
      clientId: "another-client",
      clientSecret: "another-secret",
    })
    await svc.getMerchantStatus("sandbox")

    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
